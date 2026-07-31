"""Chat service — session management, streaming RAG responses, and regeneration."""
import json
import re
import time
from typing import AsyncIterator, Optional

from fastapi import HTTPException, status

from app.core.config import settings
from app.core.logging import get_logger
from app.db.repositories.chat_repo import ChatRepository
from app.db.schemas import ChatSessionUpdate
from app.llm.base import LLMMessage
from app.llm.router import get_llm
from app.prompts.templates import RESUME_ASSISTANT_SYSTEM, build_rag_prompt
from app.rag.pipeline import Retriever

logger = get_logger(__name__)

MAX_HISTORY_MESSAGES = 12


def generate_chat_title(content: str) -> str:
    """Generate a clean, concise chat title from the user's first message."""
    clean = content.strip()
    if not clean:
        return "Conversation"

    # Remove common lead-in words
    patterns = [
        r"^(can you|please|could you|would you|i want to|i need to|help me|tell me|show me|what are|what is|how do i|how to)\s+",
        r"^(my|the|a|an)\s+",
    ]
    sub_text = clean
    for _ in range(2):
        for pat in patterns:
            sub_text = re.sub(pat, "", sub_text, flags=re.IGNORECASE).strip()

    if not sub_text:
        sub_text = clean

    # Strip trailing punctuation
    sub_text = re.sub(r"[\?\!\.\,\;\:]+$", "", sub_text).strip()

    # Truncate cleanly at word boundary
    if len(sub_text) > 42:
        words = sub_text.split()
        short = ""
        for w in words:
            if len(short + " " + w) > 38:
                break
            short = (short + " " + w).strip()
        sub_text = (short or sub_text[:38]) + "..."

    # Capitalize title
    return sub_text[0].upper() + sub_text[1:] if sub_text else "Conversation"


class ChatService:
    def __init__(self, chat_repo: ChatRepository):
        self.chat_repo = chat_repo

    async def create_session(self, user_id: str, title: str = "New Chat") -> object:
        return await self.chat_repo.create_session(user_id, title)

    async def get_session(self, user_id: str, session_id: str) -> object:
        session = await self.chat_repo.get_session(session_id, with_messages=True)
        if not session:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Chat session not found.")
        if session.user_id != user_id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Access denied.")
        return session

    async def list_sessions(
        self,
        user_id: str,
        search: Optional[str] = None,
        sort: str = "updated",
        include_archived: bool = False,
    ) -> list:
        return await self.chat_repo.list_sessions(
            user_id,
            search=search,
            sort=sort,
            include_archived=include_archived,
        )

    async def update_session(self, user_id: str, session_id: str, body: ChatSessionUpdate) -> None:
        session = await self.chat_repo.get_session(session_id)
        if not session or session.user_id != user_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Session not found.")
        updates = body.model_dump(exclude_unset=True)
        if updates:
            await self.chat_repo.update_session(session_id, **updates)

    async def rename_session(self, user_id: str, session_id: str, title: str) -> None:
        session = await self.chat_repo.get_session(session_id)
        if not session or session.user_id != user_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Session not found.")
        await self.chat_repo.update_session(session_id, title=title)

    async def delete_session(self, user_id: str, session_id: str) -> None:
        session = await self.chat_repo.get_session(session_id)
        if not session or session.user_id != user_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Session not found.")
        await self.chat_repo.delete_session(session_id)

    async def duplicate_session(self, user_id: str, session_id: str) -> object:
        session = await self.chat_repo.get_session(session_id)
        if not session or session.user_id != user_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Session not found.")
        return await self.chat_repo.duplicate_session(session_id, user_id)

    async def stream_message(
        self,
        user_id: str,
        session_id: str,
        content: str,
        document_ids: Optional[list[str]] = None,
    ) -> AsyncIterator[str]:
        """
        Generate a streaming response:
        1. Auto-title session if brand new
        2. Save user message
        3. Retrieve relevant chunks from vector store
        4. Build grounded prompt with history
        5. Stream LLM response token by token
        6. Save assistant message with full metadata
        """
        session = await self.chat_repo.get_session(session_id, with_messages=True)
        if not session or session.user_id != user_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Session not found.")

        # Auto-title chat if default title
        if session.title in ("New Chat", "New Conversation") or session.title.startswith("New Chat"):
            new_title = generate_chat_title(content)
            await self.chat_repo.update_session(session_id, title=new_title)
            yield f"data: {json.dumps({'type': 'title_updated', 'session_id': session_id, 'title': new_title})}\n\n"

        # Save user message
        await self.chat_repo.add_message(session_id, "user", content)

        # Retrieve context from vector store
        retriever = Retriever(user_id=user_id)
        chunks = retriever.retrieve(content, top_k=6)

        # Build conversation history
        history = [
            {"role": m.role, "content": m.content}
            for m in (session.messages or [])[-MAX_HISTORY_MESSAGES:]
            if m.role in ("user", "assistant")
        ]

        # Build prompt
        rag_prompt = build_rag_prompt(content, chunks, conversation_history=history)

        # LLM messages
        messages = [
            LLMMessage(role="system", content=RESUME_ASSISTANT_SYSTEM),
            LLMMessage(role="user", content=rag_prompt),
        ]

        start = time.perf_counter()
        full_response = ""
        llm = get_llm()

        # Signal stream start with sources (so frontend can show them immediately)
        sources_payload = [
            {
                "text": c.get("text", "")[:300],
                "source": c.get("source", ""),
                "section": c.get("section", "General"),
                "doc_name": c.get("doc_name", ""),
                "doc_type": c.get("doc_type", ""),
                "score": round(float(c.get("score", 0.0)), 3),
                "chunk_index": c.get("chunk_index", 0),
            }
            for c in chunks
        ]
        yield f"data: {json.dumps({'type': 'sources', 'chunks': sources_payload})}\n\n"

        async for token in llm.stream(messages):
            full_response += token
            yield f"data: {json.dumps({'type': 'token', 'data': token})}\n\n"

        latency_ms = round((time.perf_counter() - start) * 1000, 2)

        # Save assistant message with full chunk metadata
        await self.chat_repo.add_message(
            session_id,
            "assistant",
            full_response,
            retrieved_chunks=sources_payload,
            latency_ms=latency_ms,
        )

        # Emit done event with latency
        yield f"data: {json.dumps({'type': 'done', 'latency_ms': latency_ms, 'sources': [c['source'] for c in chunks]})}\n\n"

    async def regenerate_message(
        self,
        user_id: str,
        session_id: str,
    ) -> AsyncIterator[str]:
        """Delete the last assistant message and re-generate it."""
        session = await self.chat_repo.get_session(session_id, with_messages=True)
        if not session or session.user_id != user_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Session not found.")

        # Delete last assistant message
        await self.chat_repo.delete_last_assistant_message(session_id)

        # Reload session with updated messages
        session = await self.chat_repo.get_session(session_id, with_messages=True)
        messages_list = session.messages or []

        # Find the last user message
        user_messages = [m for m in messages_list if m.role == "user"]
        if not user_messages:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "No user messages to regenerate from.")

        last_user_content = user_messages[-1].content

        # Re-stream using same logic
        async for event in self.stream_message(
            user_id=user_id,
            session_id=session_id,
            content=last_user_content,
        ):
            yield event
