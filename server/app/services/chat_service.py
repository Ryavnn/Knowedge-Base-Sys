"""
services/chat_service.py
-------------------------
Orchestration layer that guides a query through preprocessing, similarity search,
context assembly, LLM prompting via Gemini, and final formatting (plain vs. guided modes).
"""
from __future__ import annotations

import logging
import re
from typing import Optional

from flask import current_app

from app.services.rag_service import RAGService

logger = logging.getLogger(__name__)


class ChatService:
    """
    Orchestration layer that guides a query through preprocessing, similarity search,
    context assembly, LLM prompting via Gemini, and final formatting (plain vs. guided modes).
    """
    def __init__(self, rag_service: Optional[RAGService] = None):
        """
        Initializes the Chat Service.

        Args:
            rag_service (RAGService): Initialized RAG operations service.
                                      If None, creates one with default config.
        """
        self.rag_service = rag_service or RAGService()

    def preprocess_query(self, query: str) -> dict:
        """
        Cleans and parses the user query. Extracts implicit type filters (e.g. 'SOP for X')
        and detects if procedural walkthrough guidance is requested.

        Args:
            query (str): Raw user query.

        Returns:
            dict: Parsed query metadata (cleaned query, type_filter, is_procedural).
        """
        cleaned = query.strip()
        type_filter = None
        is_procedural = False

        # Detect SOP-related queries
        sop_patterns = [r'\bsop\b', r'\bprocedure\b', r'\bstep[- ]?by[- ]?step\b', r'\bhow to\b']
        for pattern in sop_patterns:
            if re.search(pattern, cleaned, re.IGNORECASE):
                is_procedural = True
                type_filter = "sop_step"
                break

        # Detect FAQ-related queries
        faq_patterns = [r'\bfaq\b', r'\bfrequently asked\b']
        for pattern in faq_patterns:
            if re.search(pattern, cleaned, re.IGNORECASE):
                type_filter = "faq"
                break

        return {"query": cleaned, "type_filter": type_filter, "is_procedural": is_procedural}

    def process_query(self, query: str, session_id: str = None, type_filter: str = None) -> dict:
        """
        Main entry point for handling chatbot queries. Preprocesses, retrieves context,
        and structures the response.

        Args:
            query (str): User question.
            session_id (str): Optional chat session identifier.
            type_filter (str): Optional manual article type filter.

        Returns:
            dict: JSON schema containing answer, mode (plain/guided), source citations, etc.
        """
        # 1. Preprocess query
        parsed = self.preprocess_query(query)
        effective_filter = type_filter or parsed.get("type_filter")
        is_procedural = parsed.get("is_procedural", False)

        # 2. Retrieve relevant chunks via RAG
        try:
            chunks = self.rag_service.retrieve_context(
                query_text=parsed["query"],
                type_filter=effective_filter,
            )
        except Exception as exc:
            logger.error("[ChatService] retrieve_context failed: %s", exc)
            return {
                "answer": "I'm sorry, I couldn't search the knowledge base right now. Please try again later.",
                "mode": "plain",
                "steps": [],
                "sources": [],
                "session_id": session_id,
            }

        # 3. Assemble context
        context = self.rag_service.assemble_context(chunks)

        # 4. Build response with sources
        sources = [
            {
                "article_id": c["article_id"],
                "chunk_id": c["chunk_id"],
                "heading_path": c.get("heading_path", ""),
                "similarity": c["similarity"],
            }
            for c in chunks
        ]

        if not chunks:
            return {
                "answer": "I couldn't find any relevant information in the knowledge base for your query.",
                "mode": "plain",
                "steps": [],
                "sources": [],
                "session_id": session_id,
            }

        # For now, return the assembled context as the answer.
        # When Gemini generation is enabled, this will be replaced with LLM-generated answers.
        mode = "guided" if is_procedural else "plain"

        return {
            "answer": context,
            "mode": mode,
            "steps": [],
            "sources": sources,
            "session_id": session_id,
        }
