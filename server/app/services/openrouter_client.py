"""
services/openrouter_client.py
------------------------------
Module 13: Centralized OpenRouter API communication layer.

Replaces the Gemini-based embedding client with OpenRouter's REST API
(OpenAI-compatible format).  Uses the free nvidia/nemotron-3-embed-1b
embedding model by default.

Public API (mirrors GeminiClient interface)
-------------------------------------------
embed_chunks(texts)  → list[list[float]]   # batch document embeddings
embed_query(query)   → list[float]         # single query embedding
health_check()       → dict                # API connectivity probe

Error taxonomy (reuses existing exceptions from gemini_client.py)
-----------------------------------------------------------------
EmbeddingDimensionError  – returned vector has unexpected length
GeminiApiError           – unrecoverable API error (bad key, model not found)
GeminiRateLimitError     – HTTP 429; should be retried by caller
GeminiTimeoutError       – request timed out; should be retried by caller

Note: Exception class names are kept as "Gemini*" to avoid breaking
existing imports throughout the codebase.
"""
from __future__ import annotations

import json
import logging
import time
from typing import Optional

import requests

logger = logging.getLogger(__name__)

# Re-use existing exception classes so the rest of the codebase
# (embedding_service, retry_failed_embeddings, article_service)
# does not need import changes.
from app.services.gemini_client import (
    GeminiApiError,
    GeminiRateLimitError,
    GeminiTimeoutError,
    EmbeddingDimensionError,
)


class OpenRouterClient:
    """
    Centralized wrapper for the OpenRouter Embeddings API.

    Handles:
      - Batch embedding via embed_chunks()
      - Single-text query embedding via embed_query()
      - API health verification via health_check()

    Args:
        api_key:             OpenRouter API key.
        embedding_model:     OpenRouter-compatible model identifier.
                             Default: "nvidia/nemotron-3-embed-1b:free"
        embedding_dimension: Expected vector length (2048 for nemotron-3-embed-1b).
        batch_size:          Maximum texts per embedding batch API call.
        max_retries:         Number of retry attempts on transient errors.
        timeout:             Per-request timeout in seconds.
    """

    OPENROUTER_EMBEDDINGS_URL = "https://openrouter.ai/api/v1/embeddings"

    def __init__(
        self,
        api_key: str,
        embedding_model: str = "nvidia/nemotron-3-embed-1b:free",
        generation_model: str = "google/gemma-4-26b-a4b-it:free",
        embedding_dimension: int = 2048,
        batch_size: int = 50,
        max_retries: int = 3,
        timeout: int = 30,
    ):
        if not api_key:
            raise GeminiApiError(
                "OPENROUTER_API_KEY is not configured. "
                "Set the OPENROUTER_API_KEY environment variable."
            )

        self.api_key             = api_key
        self.embedding_model     = embedding_model
        self.generation_model    = generation_model
        self.embedding_dimension = embedding_dimension
        self.batch_size          = batch_size
        self.max_retries         = max_retries
        self.timeout             = timeout

        logger.info(
            "OpenRouterClient initialised: embedding_model=%s "
            "generation_model=%s batch_size=%d dimension=%d",
            self.embedding_model,
            self.generation_model,
            self.batch_size,
            self.embedding_dimension,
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
            List of float vectors, one per input text, in the same order.

        Raises:
            EmbeddingDimensionError: A returned vector has wrong dimension.
            GeminiRateLimitError:    Rate limit exhausted after all retries.
            GeminiTimeoutError:      Timeout exceeded after all retries.
            GeminiApiError:          Any other unrecoverable API error.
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

        Args:
            query_text: Raw user query string.

        Returns:
            Float vector of dimension self.embedding_dimension.

        Raises:
            EmbeddingDimensionError, GeminiRateLimitError,
            GeminiTimeoutError, GeminiApiError.
        """
        if not query_text or not query_text.strip():
            raise GeminiApiError("embed_query: query_text cannot be empty.")

        logger.debug("embed_query: text_len=%d", len(query_text))
        vectors = self._embed_batch_with_retry([query_text.strip()])
        return vectors[0]

    def generate_response(
        self,
        prompt: str,
        system_instruction: Optional[str] = None,
    ) -> str:
        """
        Generate a natural-language response using the configured OpenRouter model.

        Args:
            prompt:             User-facing prompt / context block.
            system_instruction: Optional system-level behavioural instruction.

        Returns:
            Generated text string.

        Raises:
            GeminiApiError, GeminiTimeoutError, GeminiRateLimitError.
        """
        last_exc: Optional[Exception] = None
        delay = 1.0

        for attempt in range(1, self.max_retries + 1):
            try:
                return self._call_generate_api(prompt, system_instruction)
            except GeminiRateLimitError as exc:
                last_exc = exc
                logger.warning(
                    "generate_response: rate limit on attempt %d/%d – sleeping %.1fs",
                    attempt, self.max_retries, delay,
                )
                time.sleep(delay)
                delay *= 2
            except GeminiTimeoutError as exc:
                last_exc = exc
                logger.warning(
                    "generate_response: timeout on attempt %d/%d – sleeping %.1fs",
                    attempt, self.max_retries, delay,
                )
                time.sleep(delay)
                delay *= 2
            except GeminiApiError:
                raise

        raise last_exc or GeminiApiError("All retry attempts exhausted.")

    def health_check(self) -> dict:
        """
        Verify that the OpenRouter API is reachable and the API key is valid.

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
            logger.info("OpenRouterClient health_check: OK")
            return {"status": "healthy", "model": self.embedding_model}
        except Exception as exc:
            logger.error("OpenRouterClient health_check FAILED: %s", exc)
            raise GeminiApiError(f"OpenRouter health check failed: {exc}") from exc

    # ------------------------------------------------------------------ #
    #  Internal helpers
    # ------------------------------------------------------------------ #

    def _embed_batch_with_retry(self, texts: list[str]) -> list[list[float]]:
        """
        Call the OpenRouter embedding API for *texts* with exponential-backoff retry.

        Args:
            texts: Batch of strings (<= batch_size).

        Returns:
            List of float vectors.
        """
        last_exc: Optional[Exception] = None
        delay = 1.0  # starting back-off delay in seconds

        for attempt in range(1, self.max_retries + 1):
            try:
                return self._call_embed_api(texts)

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

    def _call_embed_api(self, texts: list[str]) -> list[list[float]]:
        """
        Single embedding API call to the OpenRouter REST endpoint.

        The OpenRouter embeddings API follows the OpenAI format:
          POST /api/v1/embeddings
          Body: {"model": "...", "input": [...], "encoding_format": "float"}
          Response: {"data": [{"embedding": [...], "index": 0}, ...]}

        Args:
            texts: Batch of strings.

        Returns:
            List of float vectors (one per input text).

        Raises:
            GeminiRateLimitError, GeminiTimeoutError, EmbeddingDimensionError,
            GeminiApiError.
        """
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

        payload = {
            "model": self.embedding_model,
            "input": texts if len(texts) > 1 else texts[0],
            "encoding_format": "float",
        }

        try:
            response = requests.post(
                self.OPENROUTER_EMBEDDINGS_URL,
                headers=headers,
                data=json.dumps(payload),
                timeout=self.timeout,
            )
        except requests.exceptions.Timeout as exc:
            raise GeminiTimeoutError(f"OpenRouter request timed out: {exc}") from exc
        except requests.exceptions.ConnectionError as exc:
            raise GeminiApiError(f"OpenRouter connection error: {exc}") from exc

        # Handle HTTP error codes
        if response.status_code == 429:
            raise GeminiRateLimitError(
                f"OpenRouter rate limit (HTTP 429): {response.text}"
            )
        if response.status_code in (401, 403):
            raise GeminiApiError(
                f"OpenRouter authentication error (HTTP {response.status_code}): "
                f"{response.text}. Check OPENROUTER_API_KEY."
            )
        if response.status_code >= 500:
            raise GeminiTimeoutError(
                f"OpenRouter server error (HTTP {response.status_code}): {response.text}"
            )
        if response.status_code != 200:
            raise GeminiApiError(
                f"OpenRouter API error (HTTP {response.status_code}): {response.text}"
            )

        # Parse response
        try:
            data = response.json()
        except ValueError as exc:
            raise GeminiApiError(
                f"OpenRouter returned invalid JSON: {response.text[:200]}"
            ) from exc

        if "data" not in data or not data["data"]:
            raise GeminiApiError(
                f"OpenRouter response missing 'data' field: {json.dumps(data)[:200]}"
            )

        # Sort by index to preserve input order
        items = sorted(data["data"], key=lambda x: x.get("index", 0))
        vectors = [item["embedding"] for item in items]

        # Validate dimensions
        for i, vec in enumerate(vectors):
            if len(vec) != self.embedding_dimension:
                raise EmbeddingDimensionError(
                    f"Vector {i} has {len(vec)} dimensions; "
                    f"expected {self.embedding_dimension}. "
                    f"Verify EMBEDDING_DIMENSION matches model output."
                )

        return vectors

    def _call_generate_api(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        """
        Single generation API call to the OpenRouter chat completions REST endpoint.
        """
        url = "https://openrouter.ai/api/v1/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        
        messages = []
        if system_instruction:
            messages.append({"role": "system", "content": system_instruction})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": self.generation_model,
            "messages": messages,
        }

        try:
            response = requests.post(
                url,
                headers=headers,
                data=json.dumps(payload),
                timeout=self.timeout,
            )
        except requests.exceptions.Timeout as exc:
            raise GeminiTimeoutError(f"OpenRouter generate timeout: {exc}") from exc
        except requests.exceptions.ConnectionError as exc:
            raise GeminiApiError(f"OpenRouter generate connection error: {exc}") from exc

        if response.status_code == 429:
            raise GeminiRateLimitError(f"OpenRouter generation rate limit: {response.text}")
        if response.status_code in (401, 403):
            raise GeminiApiError(f"OpenRouter auth error: {response.text}")
        if response.status_code >= 500:
            raise GeminiTimeoutError(f"OpenRouter server error: {response.text}")
        if response.status_code != 200:
            raise GeminiApiError(f"OpenRouter generation error: {response.text}")

        try:
            data = response.json()
        except ValueError as exc:
            raise GeminiApiError(f"Invalid JSON from OpenRouter generation: {response.text[:200]}") from exc

        if "choices" not in data or not data["choices"]:
            raise GeminiApiError(f"No choices in OpenRouter generation response: {json.dumps(data)[:200]}")

        return data["choices"][0]["message"].get("content", "")
