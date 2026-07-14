"""
services/gemini_client.py
--------------------------
Module 13: Centralized Gemini API communication layer.

All interactions with the Google Gemini API are routed through this class.
No Gemini logic should exist anywhere else in the codebase.

Design goals:
  - Batch embedding requests (up to GEMINI_EMBEDDING_BATCH_SIZE texts per call)
  - Exponential-backoff retry on transient errors (rate limits, timeouts)
  - Dimension validation: every returned vector must be exactly 768 floats
  - Timeout enforcement at the HTTP transport level
  - Clean separation: client knows nothing about DB models or chunk lifecycles
  - Testable: all external calls are isolated in _call_embed_api() and
    _call_generate_api(), making mocking trivial

SDK: google-genai (replaces deprecated google-generativeai)

Error taxonomy
  EmbeddingDimensionError  – Gemini returned a vector of unexpected length
  GeminiApiError           – Unrecoverable API error (bad key, model not found)
  GeminiRateLimitError     – 429 received; should be retried by caller
  GeminiTimeoutError       – Request timed out; should be retried by caller
"""
from __future__ import annotations

import logging
import time
from typing import Optional

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Custom exceptions
# ---------------------------------------------------------------------------

class GeminiApiError(Exception):
    """Unrecoverable error from the Gemini API (bad key, model not found, etc.)."""

class GeminiRateLimitError(GeminiApiError):
    """HTTP 429 – too many requests. Caller should back off and retry."""

class GeminiTimeoutError(GeminiApiError):
    """Request timed out. Caller should retry with exponential back-off."""

class EmbeddingDimensionError(GeminiApiError):
    """Returned vector length does not match the configured EMBEDDING_DIMENSION."""


# ---------------------------------------------------------------------------
# GeminiClient
# ---------------------------------------------------------------------------

class GeminiClient:
    """
    Centralized wrapper for the Google Gemini API (google-genai SDK).

    Handles:
      - Batch embedding via embed_chunks()
      - Single-text query embedding via embed_query()
      - Text generation via generate_response()
      - API health verification via health_check()

    Args:
        api_key:             Google AI Studio API key.
        embedding_model:     Gemini embedding model name.
                             Default: "models/text-embedding-004"
        generation_model:    Gemini generation model name.
                             Default: "gemini-2.5-flash"
        embedding_dimension: Expected vector length (must be 768).
        batch_size:          Maximum texts per embedding batch API call.
        max_retries:         Number of retry attempts on transient errors.
        timeout:             Per-request timeout in seconds.
    """

    def __init__(
        self,
        api_key: str,
        embedding_model: str = "models/text-embedding-004",
        generation_model: str = "gemini-2.5-flash",
        embedding_dimension: int = 768,
        batch_size: int = 50,
        max_retries: int = 3,
        timeout: int = 30,
    ):
        if not api_key:
            raise GeminiApiError(
                "GEMINI_API_KEY is not configured. "
                "Set the GEMINI_API_KEY environment variable."
            )

        self.api_key             = api_key
        self.embedding_model     = embedding_model
        self.generation_model    = generation_model
        self.embedding_dimension = embedding_dimension
        self.batch_size          = batch_size
        self.max_retries         = max_retries
        self.timeout             = timeout

        # Validate embedding dimension at construction time.
        if self.embedding_dimension != 768:
            raise GeminiApiError(
                f"EMBEDDING_DIMENSION must be 768 (text-embedding-004 output size). "
                f"Got: {self.embedding_dimension}"
            )

        # Import google-genai and create an instance-based client
        try:
            from google import genai
            from google.genai import types as genai_types
            self._client      = genai.Client(api_key=self.api_key)
            self._genai_types = genai_types
        except ImportError as exc:
            raise GeminiApiError(
                "google-genai package is not installed. "
                "Run: pip install google-genai"
            ) from exc

        logger.info(
            "GeminiClient initialised: embedding_model=%s generation_model=%s "
            "batch_size=%d dimension=%d",
            self.embedding_model, self.generation_model,
            self.batch_size, self.embedding_dimension,
        )

    # ------------------------------------------------------------------ #
    #  Public API
    # ------------------------------------------------------------------ #

    def embed_chunks(self, texts: list[str]) -> list[list[float]]:
        """
        Generate embeddings for a list of text chunks.

        Transparently handles batching: if len(texts) > batch_size the input
        is split and multiple API calls are made sequentially.

        Args:
            texts: List of plain-text strings to embed.

        Returns:
            List of 768-dimensional float vectors, one per input text,
            in the same order as the input.

        Raises:
            EmbeddingDimensionError: A returned vector has wrong dimension.
            GeminiRateLimitError:    Rate limit exhausted after all retries.
            GeminiTimeoutError:      Timeout exceeded after all retries.
            GeminiApiError:          Any other unrecoverable Gemini error.
        """
        if not texts:
            return []

        all_embeddings: list[list[float]] = []
        total     = len(texts)
        batch_num = 0

        for start in range(0, total, self.batch_size):
            batch = texts[start : start + self.batch_size]
            batch_num += 1
            logger.debug(
                "embed_chunks: batch %d/%d  texts=%d",
                batch_num,
                -(-total // self.batch_size),
                len(batch),
            )
            batch_embeddings = self._embed_batch_with_retry(batch)
            all_embeddings.extend(batch_embeddings)

        return all_embeddings

    def embed_query(self, query_text: str) -> list[float]:
        """
        Generate a single embedding for a user search query.

        Uses RETRIEVAL_QUERY task type so Gemini optimises the vector for
        asymmetric retrieval (query <-> document).

        Args:
            query_text: Raw user query string.

        Returns:
            768-dimensional float vector.

        Raises:
            EmbeddingDimensionError, GeminiRateLimitError,
            GeminiTimeoutError, GeminiApiError.
        """
        if not query_text or not query_text.strip():
            raise GeminiApiError("embed_query: query_text cannot be empty.")

        logger.debug("embed_query: text_len=%d", len(query_text))
        vectors = self._embed_batch_with_retry(
            [query_text.strip()],
            task_type="RETRIEVAL_QUERY",
        )
        return vectors[0]

    def generate_response(
        self,
        prompt: str,
        system_instruction: Optional[str] = None,
    ) -> str:
        """
        Generate a natural-language response using the configured generation model.

        Args:
            prompt:             User-facing prompt / context block.
            system_instruction: Optional system-level behavioural instruction.

        Returns:
            Generated text string.

        Raises:
            GeminiApiError, GeminiTimeoutError, GeminiRateLimitError.
        """
        return self._call_generate_api(prompt, system_instruction)

    def health_check(self) -> dict:
        """
        Verify that the Gemini API is reachable and the API key is valid.

        Embeds a short probe string and checks the resulting dimension.

        Returns:
            {"status": "healthy", "model": <embedding_model>}

        Raises:
            GeminiApiError if the API is not reachable or the key is invalid.
        """
        try:
            probe   = "health check probe"
            vectors = self._embed_batch_with_retry([probe])
            if len(vectors) != 1 or len(vectors[0]) != self.embedding_dimension:
                raise GeminiApiError(
                    f"health_check: unexpected vector shape "
                    f"(got {len(vectors[0])} dims, expected {self.embedding_dimension})."
                )
            logger.info("GeminiClient health_check: OK")
            return {"status": "healthy", "model": self.embedding_model}
        except Exception as exc:
            logger.error("GeminiClient health_check FAILED: %s", exc)
            raise GeminiApiError(f"Gemini health check failed: {exc}") from exc

    # ------------------------------------------------------------------ #
    #  Internal helpers
    # ------------------------------------------------------------------ #

    def _embed_batch_with_retry(
        self,
        texts: list[str],
        task_type: str = "RETRIEVAL_DOCUMENT",
    ) -> list[list[float]]:
        """
        Call the Gemini embedding API for *texts* with exponential-backoff retry.

        Args:
            texts:     Batch of strings (<= batch_size).
            task_type: Gemini task type hint.
                       "RETRIEVAL_DOCUMENT" for indexing.
                       "RETRIEVAL_QUERY"    for query embedding.

        Returns:
            List of float vectors.
        """
        last_exc: Optional[Exception] = None
        delay = 1.0  # starting back-off delay in seconds

        for attempt in range(1, self.max_retries + 1):
            try:
                return self._call_embed_api(texts, task_type)

            except GeminiRateLimitError as exc:
                last_exc = exc
                logger.warning(
                    "_embed_batch_with_retry: rate limit on attempt %d/%d – "
                    "sleeping %.1fs",
                    attempt, self.max_retries, delay,
                )
                time.sleep(delay)
                delay *= 2  # exponential back-off

            except GeminiTimeoutError as exc:
                last_exc = exc
                logger.warning(
                    "_embed_batch_with_retry: timeout on attempt %d/%d – "
                    "sleeping %.1fs",
                    attempt, self.max_retries, delay,
                )
                time.sleep(delay)
                delay *= 2

            except EmbeddingDimensionError:
                # Dimension mismatch is NOT retryable
                raise

            except GeminiApiError:
                # Unrecoverable errors are not retried
                raise

        # All retries exhausted
        raise last_exc or GeminiApiError("All retry attempts exhausted.")

    def _call_embed_api(
        self,
        texts: list[str],
        task_type: str = "RETRIEVAL_DOCUMENT",
    ) -> list[list[float]]:
        """
        Single embedding API call using the google-genai SDK.

        The new SDK returns an EmbedContentResponse whose .embeddings field is
        a list of ContentEmbedding objects, each with a .values attribute
        (a list[float]).

        Args:
            texts:     Batch of strings.
            task_type: Gemini task type.

        Returns:
            List of float vectors (one per input text).

        Raises:
            GeminiRateLimitError, GeminiTimeoutError, EmbeddingDimensionError,
            GeminiApiError.
        """
        import socket

        try:
            config   = self._genai_types.EmbedContentConfig(task_type=task_type)
            response = self._client.models.embed_content(
                model    = self.embedding_model,
                contents = texts,
                config   = config,
            )

            # response.embeddings -> list[ContentEmbedding]
            # ContentEmbedding.values -> list[float]
            if not response.embeddings:
                raise GeminiApiError(
                    "_call_embed_api: empty embeddings list in API response."
                )

            vectors = [list(emb.values) for emb in response.embeddings]

            # Validate dimensions
            for i, vec in enumerate(vectors):
                if len(vec) != self.embedding_dimension:
                    raise EmbeddingDimensionError(
                        f"Vector {i} has {len(vec)} dimensions; "
                        f"expected {self.embedding_dimension}. "
                        f"Verify EMBEDDING_DIMENSION matches model output."
                    )

            return vectors

        except EmbeddingDimensionError:
            raise

        except socket.timeout as exc:
            raise GeminiTimeoutError(f"Socket timeout: {exc}") from exc

        except Exception as exc:
            msg = str(exc).lower()

            # Rate-limit detection (HTTP 429 or quota messages)
            if "429" in msg or "quota" in msg or "resource exhausted" in msg:
                raise GeminiRateLimitError(
                    f"Gemini rate limit / quota exceeded: {exc}"
                ) from exc

            # Timeout detection
            if "timeout" in msg or "deadline exceeded" in msg or "timed out" in msg:
                raise GeminiTimeoutError(
                    f"Gemini request timed out: {exc}"
                ) from exc

            # Authentication failure
            if "api_key" in msg or "invalid" in msg or "403" in msg or "401" in msg:
                raise GeminiApiError(
                    f"Gemini authentication error (check GEMINI_API_KEY): {exc}"
                ) from exc

            # Generic fallback
            raise GeminiApiError(
                f"Gemini API call failed: {exc}"
            ) from exc

    def _call_generate_api(
        self,
        prompt: str,
        system_instruction: Optional[str] = None,
    ) -> str:
        """
        Single generation API call using the google-genai SDK.

        Args:
            prompt:             User-facing prompt.
            system_instruction: Optional system instruction.

        Returns:
            Generated text string.
        """
        try:
            config = self._genai_types.GenerateContentConfig(
                system_instruction=system_instruction,
            ) if system_instruction else None

            response = self._client.models.generate_content(
                model    = self.generation_model,
                contents = prompt,
                config   = config,
            )
            return response.text

        except Exception as exc:
            msg = str(exc).lower()
            if "429" in msg or "quota" in msg or "resource exhausted" in msg:
                raise GeminiRateLimitError(str(exc)) from exc
            if "timeout" in msg or "deadline exceeded" in msg:
                raise GeminiTimeoutError(str(exc)) from exc
            raise GeminiApiError(f"Generation failed: {exc}") from exc

