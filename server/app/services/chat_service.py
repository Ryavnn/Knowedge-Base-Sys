"""
services/chat_service.py
-------------------------
Orchestration layer that guides a query through preprocessing, similarity search,
context assembly, LLM prompting via Gemini, and final formatting (plain vs. guided modes).

Supports conversational memory via chat history: follow-up questions are
reformulated into standalone queries before vector search, and the full
conversation history is injected into the final LLM prompt for coherent replies.
"""
from __future__ import annotations

import logging
import re
from typing import Optional

from flask import current_app

from app.services.rag_service import RAGService
from app.services.openrouter_client import OpenRouterClient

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

    def reformulate_query(self, query: str, history: list[dict], client: OpenRouterClient) -> str:
        """
        Rewrites a follow-up question into a standalone, self-contained query
        using the conversation history. This ensures the vector search retrieves
        the right documents even when the user's message is vague or contextual.

        If there is no meaningful history, the original query is returned as-is.

        Args:
            query (str):          The user's latest message.
            history (list[dict]): Previous messages [{role, content}, ...].
            client:               OpenRouterClient instance for the LLM call.

        Returns:
            str: A standalone, reformulated query.
        """
        # Only reformulate if there is prior conversation context
        if not history or len(history) < 2:
            return query

        # Build a concise history string (last 6 turns max to save tokens)
        recent = history[-6:]
        history_block = "\n".join(
            f"{'User' if m['role'] == 'user' else 'Assistant'}: {m['content']}"
            for m in recent
        )

        system = (
            "You are a query reformulation assistant. Your ONLY job is to rewrite "
            "the user's latest message into a single, standalone search query that "
            "can be understood WITHOUT the conversation history.\n"
            "Rules:\n"
            "- Output ONLY the rewritten query, nothing else.\n"
            "- Do NOT answer the question.\n"
            "- Keep it concise (under 30 words).\n"
            "- If the latest message is already standalone, return it unchanged."
        )
        prompt = (
            f"Conversation history:\n{history_block}\n\n"
            f"Latest user message: {query}\n\n"
            f"Rewritten standalone query:"
        )

        try:
            reformulated = client.generate_response(prompt=prompt, system_instruction=system)
            reformulated = reformulated.strip().strip('"').strip("'")
            if reformulated:
                logger.info(
                    "[ChatService] Query reformulated: %r -> %r",
                    query[:80], reformulated[:80],
                )
                return reformulated
        except Exception as exc:
            logger.warning("[ChatService] Query reformulation failed, using original: %s", exc)

        return query

    def _build_history_block(self, history: list[dict]) -> str:
        """
        Formats chat history into a readable block for the final LLM prompt.

        Args:
            history (list[dict]): Previous messages [{role, content}, ...].

        Returns:
            str: Formatted conversation history string.
        """
        if not history:
            return ""

        recent = history[-8:]
        lines = []
        for m in recent:
            role = "User" if m.get("role") == "user" else "Assistant"
            lines.append(f"{role}: {m['content']}")
        return "\n".join(lines)

    def process_query(
        self,
        query: str,
        session_id: str = None,
        type_filter: str = None,
        history: list[dict] = None,
    ) -> dict:
        """
        Main entry point for handling chatbot queries. Preprocesses, retrieves context,
        and structures the response.

        Args:
            query (str): User question.
            session_id (str): Optional chat session identifier.
            type_filter (str): Optional manual article type filter.
            history (list[dict]): Previous chat messages [{role, content}, ...].

        Returns:
            dict: JSON schema containing answer, mode (plain/guided), source citations, etc.
        """
        history = history or []

        # 1. Preprocess query
        parsed = self.preprocess_query(query)
        effective_filter = type_filter or parsed.get("type_filter")
        is_procedural = parsed.get("is_procedural", False)

        # 2. Reformulate the query using conversation history (if available)
        api_key = current_app.config.get("OPENROUTER_API_KEY")
        generation_model = current_app.config.get("OPENROUTER_GENERATION_MODEL", "google/gemma-4-26b-a4b-it:free")

        search_query = parsed["query"]
        client = None

        if api_key:
            try:
                client = OpenRouterClient(api_key=api_key, generation_model=generation_model)
                search_query = self.reformulate_query(parsed["query"], history, client)
            except Exception as exc:
                logger.warning("[ChatService] Could not init client for reformulation: %s", exc)

        # 3. Retrieve relevant chunks via RAG using the reformulated query
        try:
            chunks = self.rag_service.retrieve_context(
                query_text=search_query,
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

        # 4. Assemble context
        context = self.rag_service.assemble_context(chunks)

        # 5. Build response with sources (enriched with article title + slug)
        from app.models.article import Article
        seen_article_ids = set()
        sources = []
        for c in chunks:
            aid = c["article_id"]
            if aid in seen_article_ids:
                continue
            seen_article_ids.add(aid)
            article = Article.query.filter_by(id=aid).first()
            sources.append({
                "article_id": aid,
                "chunk_id": c["chunk_id"],
                "heading_path": c.get("heading_path", ""),
                "similarity": c["similarity"],
                "title": article.title if article else "Untitled",
                "slug": article.slug if article else "",
            })

        if not chunks:
            return {
                "answer": "I couldn't find any relevant information in the knowledge base for your query.",
                "mode": "plain",
                "steps": [],
                "sources": [],
                "session_id": session_id,
            }

        # 6. Generate response using OpenRouter (with history injected)
        mode = "guided" if is_procedural else "plain"
        answer_text = context  # fallback
        steps = []

        if client:
            try:
                # Build conversation history block
                history_block = self._build_history_block(history)

                if is_procedural:
                    system_instruction = (
                        "You are a helpful knowledge base assistant. Answer the user's question based ONLY on the provided context.\n"
                        "Since this is a procedural query, break down the instructions into a strict JSON array of strings, where each string is one step.\n"
                        "Output ONLY the JSON array. Example: [\"Step 1\", \"Step 2\"]"
                    )
                else:
                    system_instruction = (
                        "You are a helpful knowledge base assistant. Answer the user's question based ONLY on the provided context.\n"
                        "Use the conversation history to understand follow-up questions and maintain conversational continuity.\n"
                        "Be concise but thorough."
                    )

                # Build prompt with history
                prompt_parts = []
                if history_block:
                    prompt_parts.append(f"Conversation History:\n{history_block}")
                prompt_parts.append(f"Context from Knowledge Base:\n{context}")
                prompt_parts.append(f"User Question:\n{parsed['query']}")
                prompt_parts.append("Please provide a helpful answer.")
                prompt = "\n\n".join(prompt_parts)

                raw_response = client.generate_response(prompt=prompt, system_instruction=system_instruction)

                if is_procedural:
                    try:
                        import json
                        match = re.search(r'\[.*\]', raw_response, re.DOTALL)
                        if match:
                            steps = json.loads(match.group(0))
                        else:
                            steps = json.loads(raw_response)
                        answer_text = "Here is the step-by-step process:"
                    except Exception as e:
                        logger.error("[ChatService] Failed to parse steps JSON: %s. Raw: %s", e, raw_response)
                        answer_text = raw_response
                        mode = "plain"  # fallback to plain if parsing fails
                else:
                    answer_text = raw_response

            except Exception as e:
                logger.error("[ChatService] Generation failed: %s", e)
                # Instead of dumping raw HTML context, provide a clean fallback message
                answer_text = (
                    "I found some relevant information in the knowledge base, but I'm currently having trouble "
                    "connecting to the AI model to summarize it for you. Please check the linked articles or try again later."
                )
                mode = "plain"
                steps = []

        return {
            "answer": answer_text,
            "mode": mode,
            "steps": steps,
            "sources": sources,
            "session_id": session_id,
        }

