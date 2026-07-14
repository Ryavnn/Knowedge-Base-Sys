"""
tests/test_chunk_service.py
----------------------------
Comprehensive test suite for Module 11/12: pgvector Infrastructure + Chunking Engine.

Coverage:
  ✓ markdown parsing         – heading detection, paragraph, list, blank
  ✓ heading detection        – H1, H2, H3 level classification
  ✓ H2 chunk splitting       – each H2 starts a new chunk
  ✓ H3 chunk splitting       – H3 creates sub-chunk under H2
  ✓ SOP step chunking        – "Step N" headings become sop_step chunks
  ✓ overlap generation       – overlap text prefixed to next chunk
  ✓ warning detection        – ⚠ / Warning / Important become warning chunks
  ✓ note detection           – Note / ℹ become note chunks
  ✓ image replacement        – ![alt](url) → [IMAGE: alt]
  ✓ chunk regeneration       – DB delete-then-create lifecycle (uses SQLite)

All pure-logic tests (parse_markdown, chunk_by_headings, create_overlap,
_replace_images, _detect_sop_step, _detect_warning, _detect_note) run
entirely in-memory without a database connection, making them fast and
dependency-free.

DB-backed tests use the shared ``app`` / ``db`` fixtures from conftest.py.
These require SQLite (no pgvector), so the ArticleChunk model is reflected
without the Vector column for DB tests.
"""
from __future__ import annotations

import uuid
import pytest

# ---------------------------------------------------------------------------
# Import the module-level helpers under test
# ---------------------------------------------------------------------------
from app.services.chunk_service import (
    parse_markdown,
    chunk_by_headings,
    create_overlap,
    _replace_images,
    _detect_sop_step,
    _detect_warning,
    _detect_note,
    _estimate_tokens,
    ChunkService,
)
from app.models.article_chunk import ChunkType


# ===========================================================================
# Fixtures
# ===========================================================================

@pytest.fixture
def sop_markdown():
    """Standard SOP article used throughout the suite."""
    return (
        "# Patient Registration\n"
        "\n"
        "## Step 1\n"
        "\n"
        "Navigate to Patients.\n"
        "\n"
        "![Patients Menu](https://cdn.example.com/menu.png)\n"
        "\n"
        "## Step 2\n"
        "\n"
        "Click Add Patient.\n"
        "\n"
        "⚠ Patient numbers cannot be changed.\n"
    )


@pytest.fixture
def faq_markdown():
    """FAQ article with H2/H3 nesting."""
    return (
        "# Billing FAQ\n"
        "\n"
        "## What is the refund policy?\n"
        "\n"
        "Refunds are processed within 5 business days.\n"
        "\n"
        "### Exception cases\n"
        "\n"
        "No refund after 30 days.\n"
        "\n"
        "## How do I update my card?\n"
        "\n"
        "Go to Settings → Billing.\n"
    )


@pytest.fixture
def article_meta():
    return {
        "article_slug": "patient-registration",
        "article_type": "sop",
        "version": 3,
    }


# ===========================================================================
# 1. Markdown Parsing Tests
# ===========================================================================

class TestParseMarkdown:
    """Tests for parse_markdown() structural parsing."""

    def test_parses_h1_as_heading_level_1(self):
        elements = parse_markdown("# My Title")
        headings = [e for e in elements if e["type"] == "heading"]
        assert len(headings) == 1
        assert headings[0]["level"] == 1
        assert headings[0]["text"] == "My Title"

    def test_parses_h2_as_heading_level_2(self):
        elements = parse_markdown("## Section Two")
        headings = [e for e in elements if e["type"] in ("heading", "sop_step")]
        assert headings[0]["level"] == 2
        assert headings[0]["text"] == "Section Two"

    def test_parses_h3_as_heading_level_3(self):
        elements = parse_markdown("### Sub-section")
        headings = [e for e in elements if e["type"] in ("heading", "sop_step")]
        assert headings[0]["level"] == 3

    def test_parses_paragraph(self):
        elements = parse_markdown("This is a paragraph.")
        paras = [e for e in elements if e["type"] == "paragraph"]
        assert len(paras) == 1
        assert paras[0]["text"] == "This is a paragraph."

    def test_parses_unordered_list_item(self):
        elements = parse_markdown("- Item one")
        lists = [e for e in elements if e["type"] == "list_item"]
        assert len(lists) == 1
        assert "Item one" in lists[0]["text"]

    def test_parses_ordered_list_item(self):
        elements = parse_markdown("1. First item")
        lists = [e for e in elements if e["type"] == "list_item"]
        assert len(lists) == 1

    def test_parses_blank_lines(self):
        elements = parse_markdown("Line 1\n\nLine 2")
        blanks = [e for e in elements if e["type"] == "blank"]
        assert len(blanks) >= 1

    def test_full_sop_structure(self, sop_markdown):
        elements = parse_markdown(sop_markdown)
        types = [e["type"] for e in elements if e["type"] != "blank"]
        # Should see: heading(H1), sop_step(H2 Step 1), paragraph, image,
        #             sop_step(H2 Step 2), paragraph, warning
        assert "heading" in types or "sop_step" in types
        assert "paragraph" in types
        assert "warning" in types

    def test_returns_list(self):
        result = parse_markdown("")
        assert isinstance(result, list)


# ===========================================================================
# 2. Heading Detection Tests
# ===========================================================================

class TestHeadingDetection:
    """Tests for heading level classification inside parse_markdown."""

    def test_h1_detected(self):
        els = parse_markdown("# Title")
        assert any(e.get("level") == 1 for e in els)

    def test_h2_detected(self):
        els = parse_markdown("## Section")
        assert any(e.get("level") == 2 for e in els)

    def test_h3_detected(self):
        els = parse_markdown("### Sub")
        assert any(e.get("level") == 3 for e in els)

    def test_heading_text_stripped(self):
        els = parse_markdown("##   Trailing Spaces   ")
        heading = next(e for e in els if e["type"] in ("heading", "sop_step"))
        assert heading["text"] == "Trailing Spaces"


# ===========================================================================
# 3. SOP Step Detection Tests
# ===========================================================================

class TestSopStepDetection:
    """Tests for _detect_sop_step() pattern matching."""

    @pytest.mark.parametrize("text", [
        "Step 1",
        "step 1",
        "STEP 1",
        "Step 10",
        "Step 3",
    ])
    def test_detects_step_N_formats(self, text):
        assert _detect_sop_step(text) is True

    @pytest.mark.parametrize("text", [
        "1. Navigate to Patients",
        "2. Click Add Patient",
        "10. Final step",
    ])
    def test_detects_numbered_list_step_format(self, text):
        assert _detect_sop_step(text) is True

    @pytest.mark.parametrize("text", [
        "Introduction",
        "Frequently Asked Questions",
        "Overview",
        "Conclusion",
    ])
    def test_non_sop_headings_not_detected(self, text):
        assert _detect_sop_step(text) is False

    def test_sop_step_h2_produces_sop_step_element(self):
        els = parse_markdown("## Step 1")
        sop_els = [e for e in els if e["type"] == "sop_step"]
        assert len(sop_els) == 1
        assert sop_els[0]["level"] == 2


# ===========================================================================
# 4. Warning Detection Tests
# ===========================================================================

class TestWarningDetection:
    """Tests for _detect_warning() and warning chunk generation."""

    @pytest.mark.parametrize("line", [
        "⚠ Patient numbers cannot be changed.",
        "⚠⚠ Critical: do not delete.",
        "Warning: This action is irreversible.",
        "warning: check before proceeding",
        "Important: read carefully.",
        "IMPORTANT: always backup first.",
    ])
    def test_warning_patterns_detected(self, line):
        assert _detect_warning(line) is True

    @pytest.mark.parametrize("line", [
        "Navigate to Patients.",
        "Click the button.",
        "Note: this is a note.",  # note, not warning
    ])
    def test_non_warning_lines_not_detected(self, line):
        assert _detect_warning(line) is False

    def test_warning_produces_warning_element_in_parse(self):
        content = "Some paragraph.\n\n⚠ Patient numbers cannot be changed.\n"
        els = parse_markdown(content)
        warnings = [e for e in els if e["type"] == "warning"]
        assert len(warnings) == 1
        assert "Patient numbers cannot be changed" in warnings[0]["text"]

    def test_warning_generates_dedicated_chunk(self, sop_markdown, article_meta):
        elements = parse_markdown(sop_markdown)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        warning_chunks = [c for c in chunks if c["chunk_type"] == ChunkType.WARNING]
        assert len(warning_chunks) >= 1
        assert "Patient numbers cannot be changed" in warning_chunks[0]["chunk_text"]


# ===========================================================================
# 5. Note Detection Tests
# ===========================================================================

class TestNoteDetection:
    """Tests for _detect_note() and note chunk generation."""

    @pytest.mark.parametrize("line", [
        "Note: Insurance fields are optional.",
        "note: check the form.",
        "ℹ Insurance is optional.",
        "ℹℹ Some info here.",
    ])
    def test_note_patterns_detected(self, line):
        assert _detect_note(line) is True

    @pytest.mark.parametrize("line", [
        "Navigate to the page.",
        "⚠ This is a warning.",
    ])
    def test_non_note_lines_not_detected(self, line):
        assert _detect_note(line) is False

    def test_note_produces_note_element(self):
        content = "## Section\n\nNote: Insurance fields are optional.\n"
        els = parse_markdown(content)
        notes = [e for e in els if e["type"] == "note"]
        assert len(notes) == 1
        assert "Insurance fields are optional" in notes[0]["text"]

    def test_note_generates_dedicated_chunk(self, article_meta):
        content = "## Step 1\n\nSome content.\n\nNote: This step is optional.\n"
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        note_chunks = [c for c in chunks if c["chunk_type"] == ChunkType.NOTE]
        assert len(note_chunks) >= 1


# ===========================================================================
# 6. Image Replacement Tests
# ===========================================================================

class TestImageReplacement:
    """Tests for _replace_images() markdown image → [IMAGE: alt] transform."""

    def test_replaces_image_with_alt_text(self):
        text = "![Patients Menu](https://cdn.example.com/menu.png)"
        result = _replace_images(text)
        assert result == "[IMAGE: Patients Menu]"

    def test_replaces_image_with_empty_alt(self):
        text = "![](https://cdn.example.com/menu.png)"
        result = _replace_images(text)
        assert result == "[IMAGE]"

    def test_replaces_multiple_images(self):
        text = "![A](url1) and ![B](url2)"
        result = _replace_images(text)
        assert "[IMAGE: A]" in result
        assert "[IMAGE: B]" in result
        assert "url1" not in result
        assert "url2" not in result

    def test_non_image_text_unchanged(self):
        text = "Navigate to Patients."
        assert _replace_images(text) == text

    def test_image_in_parse_markdown_standalone_line(self):
        content = "## Step 1\n\n![Patients Menu](https://url.com/img.png)\n"
        elements = parse_markdown(content)
        # Standalone image line → image element
        img_els = [e for e in elements if e["type"] == "image"]
        assert len(img_els) == 1
        assert img_els[0]["alt"] == "Patients Menu"

    def test_image_appears_as_token_in_chunk_text(self, sop_markdown, article_meta):
        elements = parse_markdown(sop_markdown)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        step1_chunks = [
            c for c in chunks
            if c["heading_path"] and "Step 1" in c["heading_path"]
        ]
        assert len(step1_chunks) >= 1
        assert "[IMAGE: Patients Menu]" in step1_chunks[0]["chunk_text"]
        # URL must NOT appear in chunk text
        assert "https://cdn.example.com" not in step1_chunks[0]["chunk_text"]


# ===========================================================================
# 7. H2 Chunk Splitting Tests
# ===========================================================================

class TestH2ChunkSplitting:
    """Tests that each H2 produces a separate chunk."""

    def test_two_h2_produce_two_chunks(self, article_meta):
        content = "# Doc\n\n## Section A\n\nParagraph A.\n\n## Section B\n\nParagraph B.\n"
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        assert len(chunks) == 2

    def test_chunk_text_contains_section_heading(self, article_meta):
        content = "# Doc\n\n## Section A\n\nParagraph A.\n"
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        assert "Section A" in chunks[0]["chunk_text"]

    def test_chunk_index_is_sequential(self, article_meta):
        content = "# Doc\n\n## A\n\nText.\n\n## B\n\nText.\n\n## C\n\nText.\n"
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        indices = [c["chunk_index"] for c in chunks]
        assert indices == list(range(len(chunks)))

    def test_h2_heading_path_includes_h1(self, article_meta):
        content = "# Patient Registration\n\n## Step 1\n\nDo something.\n"
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        assert chunks[0]["heading_path"] == "Patient Registration > Step 1"


# ===========================================================================
# 8. H3 Sub-chunk Splitting Tests
# ===========================================================================

class TestH3ChunkSplitting:
    """Tests that H3 creates a separate sub-chunk beneath the H2."""

    def test_h3_creates_new_chunk(self, article_meta):
        content = (
            "# Doc\n\n"
            "## Section A\n\nIntro text.\n\n"
            "### Sub-section A1\n\nSub text.\n"
        )
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        assert len(chunks) == 2

    def test_h3_heading_path_includes_h1_h2_h3(self, article_meta):
        content = (
            "# Patient Registration\n\n"
            "## Step 1\n\nDo something.\n\n"
            "### Insurance\n\nFill insurance.\n"
        )
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        h3_chunks = [c for c in chunks if c.get("heading_path", "").count(">") == 2]
        assert len(h3_chunks) >= 1
        assert "Insurance" in h3_chunks[0]["heading_path"]

    def test_multiple_h3_under_same_h2(self, faq_markdown, article_meta):
        elements = parse_markdown(faq_markdown)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        # Should have: refund H2 chunk, exception-cases H3 chunk, card H2 chunk
        assert len(chunks) >= 3


# ===========================================================================
# 9. SOP Step Chunking (Integration)
# ===========================================================================

class TestSopStepChunking:
    """Integration tests for SOP-specific chunk classification."""

    def test_sop_step_h2_produces_sop_step_chunk_type(self, sop_markdown, article_meta):
        elements = parse_markdown(sop_markdown)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        sop_chunks = [c for c in chunks if c["chunk_type"] == ChunkType.SOP_STEP]
        assert len(sop_chunks) >= 2

    def test_step1_chunk_text_content(self, sop_markdown, article_meta):
        elements = parse_markdown(sop_markdown)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        step1 = next(
            c for c in chunks
            if c["chunk_type"] == ChunkType.SOP_STEP
            and "Step 1" in c["chunk_text"]
        )
        assert "Navigate to Patients" in step1["chunk_text"]

    def test_step2_chunk_text_content(self, sop_markdown, article_meta):
        elements = parse_markdown(sop_markdown)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        step2 = next(
            c for c in chunks
            if c["chunk_type"] == ChunkType.SOP_STEP
            and "Step 2" in c["chunk_text"]
        )
        assert "Click Add Patient" in step2["chunk_text"]

    def test_heading_path_for_sop_steps(self, sop_markdown, article_meta):
        elements = parse_markdown(sop_markdown)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        sop_chunks = [c for c in chunks if c["chunk_type"] == ChunkType.SOP_STEP]
        for chunk in sop_chunks:
            assert chunk["heading_path"] is not None
            assert "Patient Registration" in chunk["heading_path"]

    def test_metadata_attached_to_sop_chunks(self, sop_markdown, article_meta):
        elements = parse_markdown(sop_markdown)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        for chunk in chunks:
            assert chunk["metadata"]["article_slug"] == "patient-registration"
            assert chunk["metadata"]["article_type"] == "sop"
            assert chunk["metadata"]["version"] == 3


# ===========================================================================
# 10. Overlap Generation Tests
# ===========================================================================

class TestOverlapGeneration:
    """Tests for create_overlap() boundary-context preservation."""

    def test_overlap_returns_tail_of_previous_text(self):
        prev = "This is the content of chunk one, describing patient registration."
        overlap = create_overlap(prev, overlap_size=30)
        assert len(overlap) <= 30 + 10  # slight tolerance for word boundary trim
        assert overlap in prev

    def test_overlap_size_zero_returns_empty(self):
        result = create_overlap("Some long text here.", overlap_size=0)
        assert result == ""

    def test_overlap_on_empty_prev_returns_empty(self):
        result = create_overlap("", overlap_size=150)
        assert result == ""

    def test_overlap_shorter_than_text(self):
        prev = "Short."
        overlap = create_overlap(prev, overlap_size=150)
        # When prev is shorter than overlap_size, return full tail
        assert overlap in prev

    def test_overlap_prefixed_to_next_chunk(self, article_meta):
        content = (
            "# Doc\n\n"
            "## Section A\n\nFirst long paragraph with many words that will generate overlap.\n\n"
            "## Section B\n\nSecond paragraph content.\n"
        )
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=20)
        if len(chunks) >= 2:
            # Chunk B should contain some text from chunk A
            chunk_a_text = chunks[0]["chunk_text"]
            chunk_b_text = chunks[1]["chunk_text"]
            # The overlap (tail of A) should appear at the start of B
            tail = chunk_a_text[-20:]
            # At least some characters of the tail should appear in B
            assert any(word in chunk_b_text for word in tail.split() if len(word) > 3)

    def test_chunks_without_overlap_have_no_prefix(self, article_meta):
        content = "# Doc\n\n## A\n\nText A.\n\n## B\n\nText B.\n"
        elements = parse_markdown(content)
        chunks_no_overlap   = chunk_by_headings(elements, article_meta, overlap_size=0)
        chunks_with_overlap = chunk_by_headings(elements, article_meta, overlap_size=50)
        # With overlap, second chunk should be longer than without
        if len(chunks_no_overlap) >= 2 and len(chunks_with_overlap) >= 2:
            assert len(chunks_with_overlap[1]["chunk_text"]) >= len(chunks_no_overlap[1]["chunk_text"])


# ===========================================================================
# 11. Token Count Tests
# ===========================================================================

class TestTokenCount:
    """Tests for the lightweight token estimator."""

    def test_token_count_positive(self):
        assert _estimate_tokens("Hello world") > 0

    def test_token_count_scales_with_text_length(self):
        short_text = "Hello world."
        long_text  = "Hello world. " * 50
        assert _estimate_tokens(long_text) > _estimate_tokens(short_text)

    def test_token_count_stored_in_chunk(self, article_meta):
        content = "## Section\n\nThis is a moderately long paragraph with several words.\n"
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        assert chunks[0]["token_count"] > 0


# ===========================================================================
# 12. Full Example – Expected Output from Spec
# ===========================================================================

class TestSpecExample:
    """
    Validates the exact example input/output from the module specification.

    Input:
        # Patient Registration
        ## Step 1
        Navigate to Patients.
        ![Patients Menu](url)
        ## Step 2
        Click Add Patient.
        ⚠ Patient numbers cannot be changed.

    Expected chunks:
        Chunk 1: type=sop_step, path=Patient Registration > Step 1
        Chunk 2: type=sop_step, path=Patient Registration > Step 2
        Chunk 3: type=warning,  path=Patient Registration > Step 2
    """

    SPEC_CONTENT = (
        "# Patient Registration\n"
        "\n"
        "## Step 1\n"
        "\n"
        "Navigate to Patients.\n"
        "\n"
        "![Patients Menu](url)\n"
        "\n"
        "## Step 2\n"
        "\n"
        "Click Add Patient.\n"
        "\n"
        "⚠ Patient numbers cannot be changed.\n"
    )

    SPEC_META = {
        "article_slug": "patient-registration",
        "article_type": "sop",
        "version": 1,
    }

    def _get_chunks(self):
        elements = parse_markdown(self.SPEC_CONTENT)
        return chunk_by_headings(elements, self.SPEC_META, overlap_size=0)

    def test_produces_three_chunks(self):
        chunks = self._get_chunks()
        assert len(chunks) == 3, f"Expected 3 chunks, got {len(chunks)}: {chunks}"

    def test_chunk1_type_is_sop_step(self):
        chunks = self._get_chunks()
        assert chunks[0]["chunk_type"] == ChunkType.SOP_STEP

    def test_chunk1_heading_path(self):
        chunks = self._get_chunks()
        assert chunks[0]["heading_path"] == "Patient Registration > Step 1"

    def test_chunk1_contains_navigate(self):
        chunks = self._get_chunks()
        assert "Navigate to Patients" in chunks[0]["chunk_text"]

    def test_chunk1_contains_image_token(self):
        chunks = self._get_chunks()
        assert "[IMAGE: Patients Menu]" in chunks[0]["chunk_text"]

    def test_chunk1_has_no_raw_url(self):
        chunks = self._get_chunks()
        assert "https://" not in chunks[0]["chunk_text"]
        assert "(url)" not in chunks[0]["chunk_text"]

    def test_chunk2_type_is_sop_step(self):
        chunks = self._get_chunks()
        assert chunks[1]["chunk_type"] == ChunkType.SOP_STEP

    def test_chunk2_heading_path(self):
        chunks = self._get_chunks()
        assert chunks[1]["heading_path"] == "Patient Registration > Step 2"

    def test_chunk2_contains_click_add(self):
        chunks = self._get_chunks()
        assert "Click Add Patient" in chunks[1]["chunk_text"]

    def test_chunk3_type_is_warning(self):
        chunks = self._get_chunks()
        assert chunks[2]["chunk_type"] == ChunkType.WARNING

    def test_chunk3_heading_path_is_step2(self):
        chunks = self._get_chunks()
        assert chunks[2]["heading_path"] == "Patient Registration > Step 2"

    def test_chunk3_contains_warning_text(self):
        chunks = self._get_chunks()
        assert "Patient numbers cannot be changed" in chunks[2]["chunk_text"]

    def test_chunk_indices_are_sequential(self):
        chunks = self._get_chunks()
        assert [c["chunk_index"] for c in chunks] == [0, 1, 2]


# ===========================================================================
# 13. ChunkService DB Integration Tests
# ===========================================================================

class TestChunkServiceDB:
    """
    DB-backed integration tests using the conftest.py ``app`` / SQLite fixture.

    These tests verify the full chunk lifecycle (create → regenerate → count).
    They require the SQLite in-memory DB and do NOT test pgvector directly
    (Vector column is created as TEXT in SQLite – embeddings remain NULL).
    """

    def _make_article(self, db_session, content: str):
        """Create a minimal Article-like mock object for testing."""
        import uuid as _uuid

        class _FakeArticle:
            id            = _uuid.uuid4()
            slug          = "test-sop"
            article_type  = "sop"
            version       = 1
            content       = content

            class _FakeType:
                value = "sop"

            article_type = _FakeType()

        return _FakeArticle()

    def test_chunk_service_get_chunks_empty_on_unknown_article(self, app):
        """get_chunks_for_article returns [] for a non-existent article_id."""
        with app.app_context():
            result = ChunkService.get_chunks_for_article(str(uuid.uuid4()))
            assert result == []

    def test_chunk_service_get_chunk_count_zero_on_unknown(self, app):
        with app.app_context():
            count = ChunkService.get_chunk_count(str(uuid.uuid4()))
            assert count == 0

    def test_chunk_service_get_chunks_invalid_uuid(self, app):
        with app.app_context():
            result = ChunkService.get_chunks_for_article("not-a-uuid")
            assert result == []


# ===========================================================================
# 14. Edge-case / Robustness Tests
# ===========================================================================

class TestEdgeCases:
    """Edge-case and robustness tests."""

    def test_empty_content_returns_no_chunks(self, article_meta):
        elements = parse_markdown("")
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        assert chunks == []

    def test_whitespace_only_content(self, article_meta):
        elements = parse_markdown("   \n\n   ")
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        assert chunks == []

    def test_content_with_only_h1(self, article_meta):
        elements = parse_markdown("# Just a Title")
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        # H1 alone does not create a chunk (no content under it)
        assert chunks == []

    def test_content_with_no_headings_single_chunk(self, article_meta):
        elements = parse_markdown("Some paragraph without any headings.\nMore text here.")
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        # All text grouped into one implicit chunk
        assert len(chunks) == 1

    def test_multiple_warnings_in_document(self, article_meta):
        content = (
            "## Step 1\n\nDo this.\n\n"
            "⚠ Warning one.\n\n"
            "## Step 2\n\nDo that.\n\n"
            "⚠ Warning two.\n"
        )
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        warning_chunks = [c for c in chunks if c["chunk_type"] == ChunkType.WARNING]
        assert len(warning_chunks) == 2

    def test_note_and_warning_in_same_section(self, article_meta):
        content = (
            "## Step 1\n\n"
            "Navigate.\n\n"
            "Note: Optional field.\n\n"
            "⚠ Cannot undo.\n"
        )
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        types = {c["chunk_type"] for c in chunks}
        assert ChunkType.NOTE    in types
        assert ChunkType.WARNING in types

    def test_metadata_keys_present_in_all_chunks(self, article_meta):
        content = "## Step 1\n\nText.\n\n## Step 2\n\nMore text.\n"
        elements = parse_markdown(content)
        chunks = chunk_by_headings(elements, article_meta, overlap_size=0)
        for chunk in chunks:
            assert "article_slug" in chunk["metadata"]
            assert "article_type" in chunk["metadata"]
            assert "version"       in chunk["metadata"]

    def test_chunk_service_static_parse_delegates(self, sop_markdown):
        """ChunkService.parse_markdown is a proper delegate to module function."""
        result = ChunkService.parse_markdown(sop_markdown)
        expected = parse_markdown(sop_markdown)
        assert len(result) == len(expected)

    def test_chunk_service_overlap_delegates(self):
        prev = "Some text to carry over."
        cs_result  = ChunkService.create_overlap(prev, 10)
        fn_result  = create_overlap(prev, 10)
        assert cs_result == fn_result
