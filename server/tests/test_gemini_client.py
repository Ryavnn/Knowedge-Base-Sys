"""
tests/test_gemini_client.py
----------------------------
Tests for GeminiClient (Module 13).

All tests mock the google-generativeai SDK so no real API calls are made.
The mock is injected via monkeypatching GeminiClient._call_embed_api and
GeminiClient._call_generate_api so the retry/validation logic is exercised
with controlled inputs.

Coverage:
  ✓ embed_chunks   – single text, batch, dimension validation, retry on rate-limit
  ✓ embed_query    – RETRIEVAL_QUERY task, empty input guard
  ✓ health_check   – healthy path, failure path
  ✓ retries        – exponential back-off on GeminiRateLimitError / GeminiTimeoutError
  ✓ error types    – GeminiApiError, EmbeddingDimensionError propagation
  ✓ constructor    – missing API key, wrong dimension
"""
from __future__ import annotations

import pytest
from unittest.mock import MagicMock, patch, call

from app.services.gemini_client import (
    GeminiClient,
    GeminiApiError,
    GeminiRateLimitError,
    GeminiTimeoutError,
    EmbeddingDimensionError,
)

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

FAKE_KEY    = "AIza-test-key-12345"
EMBED_MODEL = "models/text-embedding-004"
GEN_MODEL   = "gemini-2.5-flash"
DIM         = 768
FAKE_VEC    = [0.1] * DIM


def _make_client(**kwargs) -> GeminiClient:
    """Build a GeminiClient with google-genai SDK mocked out."""
    with patch("app.services.gemini_client.GeminiClient.__init__", autospec=True) as mock_init:
        # Bypass __init__ completely; we will set attributes manually.
        mock_init.return_value = None

    client = GeminiClient.__new__(GeminiClient)
    client.api_key             = FAKE_KEY
    client.embedding_model     = EMBED_MODEL
    client.generation_model    = GEN_MODEL
    client.embedding_dimension = DIM
    client.batch_size          = kwargs.get("batch_size", 50)
    client.max_retries         = kwargs.get("max_retries", 3)
    client.timeout             = kwargs.get("timeout", 30)
    # New SDK: instance-based client and types module
    client._client      = MagicMock()
    client._genai_types = MagicMock()
    return client


# ---------------------------------------------------------------------------
# 1. Constructor tests
# ---------------------------------------------------------------------------

class TestGeminiClientConstructor:
    def test_raises_on_missing_api_key(self):
        with patch("google.generativeai.configure"):
            with pytest.raises(GeminiApiError, match="GEMINI_API_KEY"):
                GeminiClient(api_key="")

    def test_raises_on_wrong_dimension(self):
        with patch("google.generativeai.configure"):
            with pytest.raises(GeminiApiError, match="EMBEDDING_DIMENSION"):
                GeminiClient(
                    api_key=FAKE_KEY,
                    embedding_dimension=512,   # wrong
                )

    def test_accepts_correct_dimension(self):
        with patch("google.generativeai.configure"):
            with patch("google.generativeai.embed_content"):
                client = GeminiClient(api_key=FAKE_KEY, embedding_dimension=768)
                assert client.embedding_dimension == 768


# ---------------------------------------------------------------------------
# 2. embed_chunks() tests
# ---------------------------------------------------------------------------

class TestEmbedChunks:
    def test_returns_empty_list_for_empty_input(self):
        client = _make_client()
        result = client.embed_chunks([])
        assert result == []

    def test_single_text_returns_one_vector(self):
        client = _make_client()
        client._call_embed_api = MagicMock(return_value=[FAKE_VEC])
        result = client.embed_chunks(["Hello world"])
        assert len(result) == 1
        assert len(result[0]) == DIM

    def test_batch_of_three_returns_three_vectors(self):
        client = _make_client()
        client._call_embed_api = MagicMock(
            return_value=[FAKE_VEC, FAKE_VEC, FAKE_VEC]
        )
        result = client.embed_chunks(["a", "b", "c"])
        assert len(result) == 3

    def test_batching_splits_large_input(self):
        """If batch_size=2 and 5 texts, _call_embed_api should be called 3 times."""
        client = _make_client(batch_size=2)
        client._call_embed_api = MagicMock(
            side_effect=[
                [FAKE_VEC, FAKE_VEC],
                [FAKE_VEC, FAKE_VEC],
                [FAKE_VEC],
            ]
        )
        result = client.embed_chunks(["a", "b", "c", "d", "e"])
        assert len(result) == 5
        assert client._call_embed_api.call_count == 3

    def test_dimension_error_propagates(self):
        client = _make_client()
        client._call_embed_api = MagicMock(
            side_effect=EmbeddingDimensionError("dim mismatch")
        )
        with pytest.raises(EmbeddingDimensionError):
            client.embed_chunks(["text"])

    def test_rate_limit_error_propagates_after_retries(self):
        client = _make_client(max_retries=2)
        client._call_embed_api = MagicMock(
            side_effect=GeminiRateLimitError("429 quota")
        )
        with patch("time.sleep"):  # suppress actual sleep
            with pytest.raises(GeminiRateLimitError):
                client.embed_chunks(["text"])
        assert client._call_embed_api.call_count == 2

    def test_timeout_error_retried(self):
        client = _make_client(max_retries=2)
        client._call_embed_api = MagicMock(
            side_effect=[GeminiTimeoutError("timed out"), [FAKE_VEC]]
        )
        with patch("time.sleep"):
            result = client.embed_chunks(["text"])
        assert len(result) == 1

    def test_unrecoverable_api_error_not_retried(self):
        client = _make_client(max_retries=3)
        client._call_embed_api = MagicMock(
            side_effect=GeminiApiError("invalid key")
        )
        with pytest.raises(GeminiApiError):
            client.embed_chunks(["text"])
        # Should NOT retry unrecoverable errors
        assert client._call_embed_api.call_count == 1


# ---------------------------------------------------------------------------
# 3. embed_query() tests
# ---------------------------------------------------------------------------

class TestEmbedQuery:
    def test_returns_single_vector(self):
        client = _make_client()
        client._call_embed_api = MagicMock(return_value=[FAKE_VEC])
        result = client.embed_query("How do I register a patient?")
        assert len(result) == DIM

    def test_uses_retrieval_query_task_type(self):
        client = _make_client()
        client._call_embed_api = MagicMock(return_value=[FAKE_VEC])
        client.embed_query("search query")
        client._call_embed_api.assert_called_once()
        _, kwargs = client._call_embed_api.call_args
        # task_type should be RETRIEVAL_QUERY
        assert "RETRIEVAL_QUERY" in (kwargs.get("task_type", "") or client._call_embed_api.call_args[0][1] if len(client._call_embed_api.call_args[0]) > 1 else "")

    def test_raises_on_empty_query(self):
        client = _make_client()
        with pytest.raises(GeminiApiError, match="empty"):
            client.embed_query("")

    def test_raises_on_whitespace_query(self):
        client = _make_client()
        with pytest.raises(GeminiApiError, match="empty"):
            client.embed_query("   ")


# ---------------------------------------------------------------------------
# 4. health_check() tests
# ---------------------------------------------------------------------------

class TestHealthCheck:
    def test_returns_healthy_when_api_works(self):
        client = _make_client()
        client._call_embed_api = MagicMock(return_value=[FAKE_VEC])
        result = client.health_check()
        assert result["status"] == "healthy"
        assert result["model"] == EMBED_MODEL

    def test_raises_on_api_failure(self):
        client = _make_client()
        client._call_embed_api = MagicMock(
            side_effect=GeminiApiError("service unavailable")
        )
        with pytest.raises(GeminiApiError):
            client.health_check()

    def test_raises_on_wrong_response_dimension(self):
        """If health probe returns wrong-dim vector, raise GeminiApiError."""
        client = _make_client()
        client._call_embed_api = MagicMock(return_value=[[0.1] * 512])
        with pytest.raises(GeminiApiError):
            client.health_check()


# ---------------------------------------------------------------------------
# 5. _call_embed_api() internal normalisation tests
# ---------------------------------------------------------------------------

class TestCallEmbedApi:
    """
    Tests for the API response normalisation logic inside _call_embed_api.
    Uses a fake client mock that returns controlled google-genai SDK responses.
    """

    def _make_fake_response(self, vectors: list) -> MagicMock:
        """Build a mock EmbedContentResponse with .embeddings[i].values shape."""
        response = MagicMock()
        response.embeddings = [MagicMock(values=vec) for vec in vectors]
        return response

    def _make_real_client_with_mock_genai(self) -> GeminiClient:
        return _make_client()

    def test_normalises_single_text_flat_list_response(self):
        """Single text → response.embeddings has 1 entry → returns [[...]]."""
        client = self._make_real_client_with_mock_genai()
        mock_response = self._make_fake_response([FAKE_VEC])
        client._client.models.embed_content = MagicMock(return_value=mock_response)
        result = client._call_embed_api(["single text"])
        assert len(result) == 1
        assert len(result[0]) == DIM

    def test_normalises_multi_text_nested_response(self):
        """Multiple texts → response.embeddings has N entries → returns [[...], [...]]."""
        client = self._make_real_client_with_mock_genai()
        mock_response = self._make_fake_response([FAKE_VEC, FAKE_VEC])
        client._client.models.embed_content = MagicMock(return_value=mock_response)
        result = client._call_embed_api(["a", "b"])
        assert len(result) == 2

    def test_raises_dimension_error_on_wrong_dim(self):
        client = self._make_real_client_with_mock_genai()
        bad = [0.1] * 512
        mock_response = self._make_fake_response([bad])
        client._client.models.embed_content = MagicMock(return_value=mock_response)
        with pytest.raises(EmbeddingDimensionError):
            client._call_embed_api(["text"])

    def test_raises_rate_limit_error_on_429(self):
        client = self._make_real_client_with_mock_genai()
        client._client.models.embed_content = MagicMock(
            side_effect=Exception("429 resource exhausted")
        )
        with pytest.raises(GeminiRateLimitError):
            client._call_embed_api(["text"])

    def test_raises_timeout_error_on_deadline_exceeded(self):
        client = self._make_real_client_with_mock_genai()
        client._client.models.embed_content = MagicMock(
            side_effect=Exception("deadline exceeded")
        )
        with pytest.raises(GeminiTimeoutError):
            client._call_embed_api(["text"])

    def test_raises_gemini_api_error_on_invalid_key(self):
        client = self._make_real_client_with_mock_genai()
        client._client.models.embed_content = MagicMock(
            side_effect=Exception("403 invalid api_key")
        )
        with pytest.raises(GeminiApiError):
            client._call_embed_api(["text"])

    def test_raises_gemini_api_error_on_missing_embedding_key(self):
        """Empty embeddings list → GeminiApiError about empty embeddings list."""
        client = self._make_real_client_with_mock_genai()
        empty_response = MagicMock()
        empty_response.embeddings = []  # empty list triggers the guard
        client._client.models.embed_content = MagicMock(return_value=empty_response)
        with pytest.raises(GeminiApiError, match="empty embeddings list"):
            client._call_embed_api(["text"])


# ---------------------------------------------------------------------------
# 6. Retry logic tests
# ---------------------------------------------------------------------------

class TestRetryLogic:
    def test_retries_rate_limit_twice_then_succeeds(self):
        client = _make_client(max_retries=3)
        client._call_embed_api = MagicMock(
            side_effect=[
                GeminiRateLimitError("429"),
                GeminiRateLimitError("429"),
                [FAKE_VEC],
            ]
        )
        with patch("time.sleep"):
            result = client._embed_batch_with_retry(["text"])
        assert len(result) == 1
        assert client._call_embed_api.call_count == 3

    def test_exponential_backoff_delays_increase(self):
        """Verify sleep is called with increasing delays."""
        client = _make_client(max_retries=3)
        client._call_embed_api = MagicMock(
            side_effect=GeminiRateLimitError("429")
        )
        sleep_calls = []
        with patch("time.sleep", side_effect=lambda t: sleep_calls.append(t)):
            with pytest.raises(GeminiRateLimitError):
                client._embed_batch_with_retry(["text"])

        # Delays should increase monotonically (exponential back-off)
        assert len(sleep_calls) >= 2
        assert sleep_calls[1] > sleep_calls[0]

    def test_dimension_error_not_retried(self):
        """EmbeddingDimensionError must propagate immediately, no retries."""
        client = _make_client(max_retries=3)
        client._call_embed_api = MagicMock(
            side_effect=EmbeddingDimensionError("dim mismatch")
        )
        with pytest.raises(EmbeddingDimensionError):
            client._embed_batch_with_retry(["text"])
        assert client._call_embed_api.call_count == 1
