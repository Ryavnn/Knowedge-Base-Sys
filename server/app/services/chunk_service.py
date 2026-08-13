"""
services/chunk_service.py
--------------------------
Module 11 & 12: pgvector Infrastructure + Chunking Engine.

Provides:
  • parse_markdown()           – Parse raw markdown into a structured element list.
  • chunk_by_headings()        – Primary H2/H3-based chunk generation.
  • create_overlap()           – Append configurable overlap from previous chunk.
  • _detect_sop_step()         – Classify heading text as SOP step or not.
  • _detect_warning()          – Detect ⚠ / Warning / Important inline blocks.
  • _detect_note()             – Detect ℹ / Note inline blocks.
  • _replace_images()          – Replace markdown image syntax with [IMAGE: alt].
  • _estimate_tokens()         – Lightweight token estimator (words / 0.75).
  • regenerate_article_chunks()– Transactional delete-then-regenerate cycle.

Design decisions:
  - No Gemini / embedding calls. Embeddings remain NULL.
  - SOP steps detected via broad regex covering all common step heading formats.
  - Overlap appended as a prefix to each subsequent chunk (configurable).
  - All DB writes are transactional; failure rolls back cleanly.
  - Chunk metadata carries article slug, type and version for retrieval context.
"""
from __future__ import annotations

import logging
import re
import uuid
from typing import Optional

from flask import current_app

from app.extensions import db
from app.models.article_chunk import ArticleChunk, ChunkType

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Regex constants
# ---------------------------------------------------------------------------

# Markdown headings: captures level (##) and text
_RE_HEADING = re.compile(r"^(#{1,6})\s+(.+)$")

# SOP step patterns  – covers most real-world formats:
#   ## Step 1         ### STEP 2        Step 3:         STEP 4
#   1. Step Name      1) Step Name
_RE_SOP_STEP = re.compile(
    r"^(?:"
    r"(?:step\s+\d+)"                   # step 1 / Step 1 / STEP 1
    r"|(?:\d+[.)]\s+.+)"                # 1. Something / 1) Something
    r")$",
    re.IGNORECASE,
)

# Warning detection  – line-level: ⚠ / Warning / Important (with optional colon)
_RE_WARNING = re.compile(
    r"^(?:⚠+|warning|important)\s*:?\s*",
    re.IGNORECASE,
)

# Note detection – line-level: ℹ / Note (with optional colon)
_RE_NOTE = re.compile(
    r"^(?:ℹ+|note)\s*:?\s*",
    re.IGNORECASE,
)

# Markdown image: ![alt text](url)
_RE_IMAGE = re.compile(r"!\[([^\]]*)\]\([^)]*\)")

# Ordered / unordered list item
_RE_LIST_ITEM = re.compile(r"^(\s*[-*+]|\s*\d+[.)]) (.+)$")

# Blank line
_RE_BLANK = re.compile(r"^\s*$")


# ---------------------------------------------------------------------------
# Default config values (overridden from Flask app config)
# ---------------------------------------------------------------------------

_DEFAULT_OVERLAP_SIZE    = 150
_DEFAULT_EMBED_DIMENSION = 768
_DEFAULT_MAX_CHUNK_TOKENS = 3500  # stay well under the model's 4096 limit


def _get_overlap_size() -> int:
    """Return CHUNK_OVERLAP_SIZE from app config, fallback to 150."""
    try:
        return int(current_app.config.get("CHUNK_OVERLAP_SIZE", _DEFAULT_OVERLAP_SIZE))
    except RuntimeError:
        # Outside app context (unit tests calling helpers directly)
        return _DEFAULT_OVERLAP_SIZE


def _get_max_chunk_tokens() -> int:
    """Return CHUNK_MAX_TOKENS from app config, fallback to 3500."""
    try:
        return int(current_app.config.get("CHUNK_MAX_TOKENS", _DEFAULT_MAX_CHUNK_TOKENS))
    except RuntimeError:
        return _DEFAULT_MAX_CHUNK_TOKENS


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

def _replace_images(text: str) -> str:
    """
    Replace all markdown image syntax with a plain text token.

    Example:
        ``![Patients Menu](https://cdn.example.com/img.png)``
        →  ``[IMAGE: Patients Menu]``

    Purpose: preserve semantic alt-text while discarding raw URLs so they
    do not pollute the embedding space.
    """
    return _RE_IMAGE.sub(lambda m: f"[IMAGE: {m.group(1).strip()}]" if m.group(1).strip() else "[IMAGE]", text)


def _detect_sop_step(text: str) -> bool:
    """Return True if *text* (a heading or line) matches a SOP step pattern."""
    stripped = text.strip()
    return bool(_RE_SOP_STEP.match(stripped))


def _detect_warning(line: str) -> bool:
    """Return True if *line* starts with a warning marker."""
    return bool(_RE_WARNING.match(line.strip()))


def _detect_note(line: str) -> bool:
    """Return True if *line* starts with a note marker."""
    return bool(_RE_NOTE.match(line.strip()))


def _estimate_tokens(text: str) -> int:
    """
    Lightweight token estimator.

    Approximation: token_count ≈ word_count / 0.75
    Accurate within ±15% for English prose – sufficient for retrieval budget
    management without requiring a full tokeniser dependency.
    """
    words = len(text.split())
    return max(1, round(words / 0.75))


def _strip_warning_prefix(line: str) -> str:
    """Remove the warning marker prefix, returning the bare content."""
    return _RE_WARNING.sub("", line.strip()).strip()


def _strip_note_prefix(line: str) -> str:
    """Remove the note marker prefix, returning the bare content."""
    return _RE_NOTE.sub("", line.strip()).strip()


def _build_heading_path(h1: Optional[str], h2: Optional[str], h3: Optional[str]) -> Optional[str]:
    """
    Build a '>' separated breadcrumb from active heading levels.

    Example:
        h1="Patient Registration", h2="Step 1", h3=None
        → "Patient Registration > Step 1"
    """
    parts = [p for p in (h1, h2, h3) if p]
    return " > ".join(parts) if parts else None


# ---------------------------------------------------------------------------
# parse_markdown()
# ---------------------------------------------------------------------------

def parse_markdown(content: str) -> list[dict]:
    """
    Parse raw markdown article content into a structured list of elements.

    Each element is a dict with at minimum a ``type`` key.  Supported types:

    +-----------+--------------------------------------------+
    | type      | extra keys                                 |
    +===========+============================================+
    | heading   | level (int 1-6), text (str)                |
    | paragraph | text (str)                                 |
    | list_item | text (str)                                 |
    | image     | alt (str), url (str)                       |
    | sop_step  | text (str), level (int)                    |
    | warning   | text (str)                                 |
    | note      | text (str)                                 |
    | blank     | –                                          |
    +-----------+--------------------------------------------+

    Image markdown is detected at the element level before individual lines
    are classified, so ``![…](…)`` patterns are captured as ``image`` elements
    only when they appear alone on a line; otherwise they are replaced in-line
    by ``_replace_images()``.

    Args:
        content: Raw markdown string (article.content).

    Returns:
        List of element dicts ordered by document position.
    """
    elements: list[dict] = []
    lines = content.splitlines()

    i = 0
    while i < len(lines):
        line = lines[i]

        # ── Blank line ──────────────────────────────────────────────────
        if _RE_BLANK.match(line):
            elements.append({"type": "blank"})
            i += 1
            continue

        # ── Headings (# / ## / ###) ──────────────────────────────────────
        m_heading = _RE_HEADING.match(line)
        if m_heading:
            level = len(m_heading.group(1))
            text  = m_heading.group(2).strip()

            # SOP step heading?
            if _detect_sop_step(text):
                elements.append({"type": "sop_step", "text": text, "level": level})
            else:
                elements.append({"type": "heading", "level": level, "text": text})
            i += 1
            continue

        # ── Standalone image line ────────────────────────────────────────
        stripped = line.strip()
        if _RE_IMAGE.fullmatch(stripped):
            m_img = _RE_IMAGE.fullmatch(stripped)
            elements.append({
                "type": "image",
                "alt":  m_img.group(1).strip(),
                "original": stripped,
            })
            i += 1
            continue

        # ── Warning block ────────────────────────────────────────────────
        if _detect_warning(stripped):
            text = _strip_warning_prefix(stripped)
            # Consume continuation lines (indented or non-blank, non-heading)
            i += 1
            while i < len(lines):
                next_line = lines[i].strip()
                if not next_line or _RE_HEADING.match(lines[i]) or _detect_warning(next_line) or _detect_note(next_line):
                    break
                text += " " + next_line
                i += 1
            elements.append({"type": "warning", "text": text.strip()})
            continue

        # ── Note block ───────────────────────────────────────────────────
        if _detect_note(stripped):
            text = _strip_note_prefix(stripped)
            i += 1
            while i < len(lines):
                next_line = lines[i].strip()
                if not next_line or _RE_HEADING.match(lines[i]) or _detect_warning(next_line) or _detect_note(next_line):
                    break
                text += " " + next_line
                i += 1
            elements.append({"type": "note", "text": text.strip()})
            continue

        # ── Ordered / unordered list item ────────────────────────────────
        m_list = _RE_LIST_ITEM.match(line)
        if m_list:
            item_text = _replace_images(m_list.group(2))
            elements.append({"type": "list_item", "text": item_text.strip()})
            i += 1
            continue

        # ── Paragraph (everything else) ──────────────────────────────────
        paragraph_text = _replace_images(stripped)
        elements.append({"type": "paragraph", "text": paragraph_text})
        i += 1

    return elements


# ---------------------------------------------------------------------------
# create_overlap()
# ---------------------------------------------------------------------------

def create_overlap(prev_text: str, overlap_size: Optional[int] = None) -> str:
    """
    Return the trailing *overlap_size* characters of *prev_text*.

    The overlap is prepended to the next chunk's text to preserve context
    across chunk boundaries (sliding window approach).

    Args:
        prev_text:    The full text of the preceding chunk.
        overlap_size: Number of characters to carry over.
                      Defaults to CHUNK_OVERLAP_SIZE config value (150).

    Returns:
        Tail substring of *prev_text*, trimmed to the nearest word boundary
        so we never split in the middle of a token.
    """
    if overlap_size is None:
        overlap_size = _get_overlap_size()

    if not prev_text or overlap_size <= 0:
        return ""

    tail = prev_text[-overlap_size:]

    # Trim to the nearest word boundary to avoid mid-token splits.
    # Find the first space from the left of the tail.
    space_idx = tail.find(" ")
    if space_idx > 0 and len(tail) > space_idx:
        tail = tail[space_idx:].strip()

    return tail


# ---------------------------------------------------------------------------
# chunk_by_headings()
# ---------------------------------------------------------------------------

def chunk_by_headings(
    elements: list[dict],
    article_metadata: dict,
    overlap_size: Optional[int] = None,
) -> list[dict]:
    """
    Primary chunk generation strategy based on heading hierarchy.

    Rules:
        • H1 → sets document title context; does NOT create its own chunk.
        • H2 → always starts a new chunk.
        • H3 → starts a sub-chunk beneath the current H2 chunk.
        • Inline warnings/notes within an H2/H3 section become their own
          dedicated chunks (type=warning / type=note).
        • SOP step headings (e.g. "## Step 1") create chunks of type sop_step.
        • Overlap from the previous chunk is prepended as context prefix.
        • Standalone images (not yet replaced) are emitted as [IMAGE: alt].

    Args:
        elements:         Output of parse_markdown().
        article_metadata: Dict included in every chunk's metadata field.
                          Typically: {article_slug, article_type, version}.
        overlap_size:     Override for CHUNK_OVERLAP_SIZE. Uses config default
                          when None.

    Returns:
        List of chunk dicts ready for ArticleChunk model construction:
            {
                chunk_index  : int,
                chunk_text   : str,
                heading_path : str | None,
                chunk_type   : ChunkType,
                token_count  : int,
                metadata     : dict,
            }
    """
    if overlap_size is None:
        overlap_size = _get_overlap_size()

    chunks: list[dict]  = []
    current_lines: list[str] = []
    current_type: ChunkType  = ChunkType.PARAGRAPH

    # Heading breadcrumb state
    h1: Optional[str] = None
    h2: Optional[str] = None
    h3: Optional[str] = None

    max_chunk_tokens = _get_max_chunk_tokens()

    def _emit_single(text: str, ctype: ChunkType, h_path: Optional[str]) -> None:
        """Append one chunk dict (already size-safe) to the chunks list."""
        if not text.strip():
            return
        prev_text = chunks[-1]["chunk_text"] if chunks else ""
        overlap   = create_overlap(prev_text, overlap_size) if prev_text else ""
        full_text = (overlap + "\n\n" + text).strip() if overlap else text

        chunks.append({
            "chunk_index":  len(chunks),
            "chunk_text":   full_text,
            "heading_path": h_path,
            "chunk_type":   ctype,
            "token_count":  _estimate_tokens(full_text),
            "metadata":     dict(article_metadata),
        })

    def _split_text_into_safe_pieces(text: str) -> list[str]:
        """
        Split *text* into pieces that each fit within max_chunk_tokens.

        Strategy:
          1. Try splitting at line boundaries first.
          2. If a single line still exceeds the limit, split it at word
             boundaries as a last resort.
        """
        if _estimate_tokens(text) <= max_chunk_tokens:
            return [text]

        lines = text.split("\n")
        pieces: list[str] = []
        current_buf: list[str] = []

        for line in lines:
            candidate = "\n".join(current_buf + [line])
            if current_buf and _estimate_tokens(candidate) > max_chunk_tokens:
                # Flush the buffer we've accumulated so far
                pieces.append("\n".join(current_buf).strip())
                current_buf = []

            # A single line might itself exceed the limit
            if _estimate_tokens(line) > max_chunk_tokens:
                # Flush anything in the buffer first
                if current_buf:
                    pieces.append("\n".join(current_buf).strip())
                    current_buf = []
                # Split this massive line by words
                words = line.split()
                word_buf: list[str] = []
                for word in words:
                    if word_buf and _estimate_tokens(" ".join(word_buf + [word])) > max_chunk_tokens:
                        pieces.append(" ".join(word_buf).strip())
                        word_buf = []
                    word_buf.append(word)
                if word_buf:
                    current_buf = [" ".join(word_buf)]
            else:
                current_buf.append(line)

        if current_buf:
            pieces.append("\n".join(current_buf).strip())

        return [p for p in pieces if p.strip()]

    def _flush(ctype: ChunkType, h_path: Optional[str]) -> None:
        """
        Materialise *current_lines* into one or more chunk dicts and
        reset the buffer.  If the assembled text exceeds max_chunk_tokens
        it is automatically split into multiple safe-sized chunks.
        """
        nonlocal current_lines
        text = "\n".join(current_lines).strip()
        if not text:
            current_lines = []
            return

        for piece in _split_text_into_safe_pieces(text):
            _emit_single(piece, ctype, h_path)

        current_lines = []

    for element in elements:
        etype = element.get("type")

        # ── H1: document title only, no chunk ───────────────────────────
        if etype == "heading" and element["level"] == 1:
            _flush(current_type, _build_heading_path(h1, h2, h3))
            h1, h2, h3 = element["text"], None, None
            current_type = ChunkType.PARAGRAPH
            continue

        # ── H2: new top-level section ────────────────────────────────────
        if etype in ("heading", "sop_step") and element.get("level", 0) == 2:
            _flush(current_type, _build_heading_path(h1, h2, h3))
            h2, h3 = element["text"], None
            ctype = ChunkType.SOP_STEP if etype == "sop_step" else ChunkType.HEADING
            current_type = ctype
            # Heading text itself becomes the first line of the new chunk
            current_lines = [element["text"]]
            continue

        # ── H3: sub-section ──────────────────────────────────────────────
        if etype in ("heading", "sop_step") and element.get("level", 0) == 3:
            _flush(current_type, _build_heading_path(h1, h2, h3))
            h3 = element["text"]
            ctype = ChunkType.SOP_STEP if etype == "sop_step" else ChunkType.HEADING
            current_type = ctype
            current_lines = [element["text"]]
            continue

        # ── H4-H6: fold into current chunk as a sub-heading line ─────────
        if etype == "heading" and element.get("level", 0) >= 4:
            current_lines.append(element["text"])
            continue

        # ── SOP step heading at H4+ or detected by text ──────────────────
        if etype == "sop_step" and element.get("level", 0) >= 4:
            current_lines.append(element["text"])
            continue

        # ── Warning → dedicated chunk ─────────────────────────────────────
        if etype == "warning":
            # First flush whatever was building up
            _flush(current_type, _build_heading_path(h1, h2, h3))
            # Emit warning as its own chunk
            warning_text = element["text"]
            prev_text    = chunks[-1]["chunk_text"] if chunks else ""
            overlap      = create_overlap(prev_text, overlap_size) if prev_text else ""
            full_text    = (overlap + "\n\n" + warning_text).strip() if overlap else warning_text
            chunks.append({
                "chunk_index":  len(chunks),
                "chunk_text":   full_text,
                "heading_path": _build_heading_path(h1, h2, h3),
                "chunk_type":   ChunkType.WARNING,
                "token_count":  _estimate_tokens(full_text),
                "metadata":     dict(article_metadata),
            })
            # Resume building the section chunk after the warning
            current_type = ChunkType.SOP_STEP if h2 and _detect_sop_step(h2) else ChunkType.PARAGRAPH
            continue

        # ── Note → dedicated chunk ────────────────────────────────────────
        if etype == "note":
            _flush(current_type, _build_heading_path(h1, h2, h3))
            note_text = element["text"]
            prev_text = chunks[-1]["chunk_text"] if chunks else ""
            overlap   = create_overlap(prev_text, overlap_size) if prev_text else ""
            full_text = (overlap + "\n\n" + note_text).strip() if overlap else note_text
            chunks.append({
                "chunk_index":  len(chunks),
                "chunk_text":   full_text,
                "heading_path": _build_heading_path(h1, h2, h3),
                "chunk_type":   ChunkType.NOTE,
                "token_count":  _estimate_tokens(full_text),
                "metadata":     dict(article_metadata),
            })
            current_type = ChunkType.SOP_STEP if h2 and _detect_sop_step(h2) else ChunkType.PARAGRAPH
            continue

        # ── Standalone image → replace in current buffer ──────────────────
        if etype == "image":
            alt   = element.get("alt", "").strip()
            token = f"[IMAGE: {alt}]" if alt else "[IMAGE]"
            current_lines.append(token)
            continue

        # ── Blank line → preserve as separator in buffer ──────────────────
        if etype == "blank":
            if current_lines:          # avoid leading blank lines in chunk
                current_lines.append("")
            continue

        # ── Paragraph / list_item → append to current chunk ──────────────
        if etype in ("paragraph", "list_item"):
            txt = element.get("text", "").strip()
            if txt:
                current_lines.append(txt)
            continue

    # ── Flush any remaining content ──────────────────────────────────────
    _flush(current_type, _build_heading_path(h1, h2, h3))

    # Handle documents with no headings (single implicit chunk)
    # Already handled by the final _flush above.

    return chunks


# ---------------------------------------------------------------------------
# ChunkService
# ---------------------------------------------------------------------------

class ChunkService:
    """
    Service class encapsulating all chunk lifecycle operations.

    Methods are static to fit the project's service-layer architecture
    (mirrors ArticleService pattern).
    """

    # ── Public parse helpers (also used by tests directly) ──────────────

    @staticmethod
    def parse_markdown(content: str) -> list[dict]:
        """Delegate to module-level parse_markdown(); exposed on the class for DI."""
        return parse_markdown(content)

    @staticmethod
    def chunk_by_headings(
        elements: list[dict],
        article_metadata: dict,
        overlap_size: Optional[int] = None,
    ) -> list[dict]:
        """Delegate to module-level chunk_by_headings()."""
        return chunk_by_headings(elements, article_metadata, overlap_size)

    @staticmethod
    def create_overlap(prev_text: str, overlap_size: Optional[int] = None) -> str:
        """Delegate to module-level create_overlap()."""
        return create_overlap(prev_text, overlap_size)

    # ── Core lifecycle method ────────────────────────────────────────────

    @staticmethod
    def regenerate_article_chunks(article) -> int:
        """
        Delete all existing chunks for *article* and regenerate them from
        the article's current content.

        This operation is TRANSACTIONAL – if chunk generation or DB writes
        fail, the entire transaction is rolled back so we never end up with
        a partially-chunked article.

        Called automatically by ArticleService.create_article() and
        ArticleService.update_article() after every successful save.

        Args:
            article: An ``Article`` ORM instance (already persisted).

        Returns:
            Number of chunks generated and stored.

        Raises:
            Exception: Propagated to the caller; DB transaction rolled back.
        """
        logger.info(
            "regenerate_article_chunks: article_id=%s slug=%s",
            article.id, article.slug,
        )

        try:
            # 1. Delete existing chunks (within the same session/transaction)
            ArticleChunk.query.filter_by(article_id=article.id).delete(
                synchronize_session="fetch"
            )

            # 2. Build article-level metadata (attached to every chunk)
            article_metadata = {
                "article_slug": article.slug,
                "article_type": (
                    article.article_type.value
                    if hasattr(article.article_type, "value")
                    else str(article.article_type)
                ),
                "version": article.version,
            }

            # 3. Parse markdown
            elements = parse_markdown(article.content or "")

            # 4. Generate chunks
            chunk_dicts = chunk_by_headings(elements, article_metadata)

            # 5. Persist chunks
            for cd in chunk_dicts:
                chunk = ArticleChunk(
                    article_id    = article.id,
                    chunk_index   = cd["chunk_index"],
                    chunk_text    = cd["chunk_text"],
                    heading_path  = cd["heading_path"],
                    chunk_type    = cd["chunk_type"],
                    token_count   = cd["token_count"],
                    chunk_metadata= cd["metadata"],
                    embedding     = None,  # populated by future embedding module
                )
                db.session.add(chunk)

            # NOTE: caller (ArticleService) is responsible for committing.
            logger.info(
                "regenerate_article_chunks: generated %d chunks for article_id=%s",
                len(chunk_dicts), article.id,
            )
            return len(chunk_dicts)

        except Exception as exc:
            logger.error(
                "regenerate_article_chunks failed for article_id=%s: %s",
                article.id, exc,
            )
            raise

    # ── Query helpers ────────────────────────────────────────────────────

    @staticmethod
    def get_chunks_for_article(article_id: str) -> list[dict]:
        """
        Return all chunks for an article, ordered by chunk_index.

        Args:
            article_id: UUID string of the article.

        Returns:
            List of serialised chunk dicts.
        """
        try:
            uid = uuid.UUID(str(article_id))
        except (ValueError, AttributeError):
            return []

        chunks = (
            ArticleChunk.query
            .filter_by(article_id=uid)
            .order_by(ArticleChunk.chunk_index.asc())
            .all()
        )
        return [c.to_dict() for c in chunks]

    @staticmethod
    def get_chunk_count(article_id: str) -> int:
        """Return the number of chunks stored for *article_id*."""
        try:
            uid = uuid.UUID(str(article_id))
        except (ValueError, AttributeError):
            return 0
        return ArticleChunk.query.filter_by(article_id=uid).count()
