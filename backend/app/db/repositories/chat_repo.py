from datetime import datetime, timezone
import uuid
from typing import Optional

from sqlalchemy import func, select, update, or_
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ChatSession, Message


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ChatRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    # -------------------------------------------------------------------------
    # Sessions
    # -------------------------------------------------------------------------

    async def create_session(self, user_id: str, title: str = "New Chat") -> ChatSession:
        session = ChatSession(user_id=user_id, title=title)
        self.db.add(session)
        await self.db.flush()
        await self.db.refresh(session)
        return session

    async def get_session(self, session_id: str, with_messages: bool = False) -> Optional[ChatSession]:
        stmt = select(ChatSession).where(ChatSession.id == session_id)
        if with_messages:
            stmt = stmt.options(selectinload(ChatSession.messages))
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_sessions(
        self,
        user_id: str,
        search: Optional[str] = None,
        sort: str = "updated",           # updated | created | alpha | messages
        include_archived: bool = False,
    ) -> list[ChatSession]:
        stmt = select(ChatSession).where(ChatSession.user_id == user_id)

        if not include_archived:
            stmt = stmt.where(ChatSession.is_archived == False)  # noqa: E712

        if search:
            stmt = stmt.where(ChatSession.title.ilike(f"%{search}%"))

        if sort == "alpha":
            stmt = stmt.order_by(ChatSession.title.asc())
        elif sort == "created":
            stmt = stmt.order_by(ChatSession.created_at.desc())
        elif sort == "messages":
            stmt = stmt.order_by(ChatSession.message_count.desc())
        else:  # default: updated
            stmt = stmt.order_by(
                ChatSession.is_pinned.desc(),
                ChatSession.updated_at.desc(),
            )

        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def update_session(self, session_id: str, **kwargs) -> None:
        if "updated_at" not in kwargs:
            kwargs["updated_at"] = utcnow()
        await self.db.execute(
            update(ChatSession).where(ChatSession.id == session_id).values(**kwargs)
        )

    async def delete_session(self, session_id: str) -> bool:
        session = await self.get_session(session_id)
        if not session:
            return False
        await self.db.delete(session)
        return True

    async def duplicate_session(self, session_id: str, user_id: str) -> ChatSession:
        """Create a copy of an existing session with all its messages."""
        original = await self.get_session(session_id, with_messages=True)
        if not original:
            raise ValueError("Session not found")

        new_session = ChatSession(
            user_id=user_id,
            title=f"{original.title} (copy)",
            model_used=original.model_used,
            embedding_model=original.embedding_model,
            vector_store=original.vector_store,
        )
        self.db.add(new_session)
        await self.db.flush()

        # Copy messages
        for msg in (original.messages or []):
            new_msg = Message(
                session_id=new_session.id,
                role=msg.role,
                content=msg.content,
                tool_calls=msg.tool_calls,
                tool_results=msg.tool_results,
                retrieved_chunks=msg.retrieved_chunks,
                tokens_used=msg.tokens_used,
                latency_ms=msg.latency_ms,
            )
            self.db.add(new_msg)

        await self.db.flush()
        await self.db.refresh(new_session)
        return new_session

    # -------------------------------------------------------------------------
    # Messages
    # -------------------------------------------------------------------------

    async def add_message(
        self,
        session_id: str,
        role: str,
        content: str,
        tool_calls: Optional[dict] = None,
        tool_results: Optional[dict] = None,
        retrieved_chunks: Optional[list] = None,
        tokens_used: int = 0,
        latency_ms: Optional[float] = None,
    ) -> Message:
        msg = Message(
            session_id=session_id,
            role=role,
            content=content,
            tool_calls=tool_calls,
            tool_results=tool_results,
            retrieved_chunks=retrieved_chunks,
            tokens_used=tokens_used,
            latency_ms=latency_ms,
        )
        self.db.add(msg)
        await self.db.flush()
        await self.db.refresh(msg)

        # Update session token count, message count & updated_at
        await self.db.execute(
            update(ChatSession)
            .where(ChatSession.id == session_id)
            .values(
                total_tokens=ChatSession.total_tokens + tokens_used,
                message_count=ChatSession.message_count + 1,
                updated_at=utcnow(),
            )
        )
        return msg

    async def get_messages(self, session_id: str, limit: int = 200) -> list[Message]:
        result = await self.db.execute(
            select(Message)
            .where(Message.session_id == session_id)
            .order_by(Message.created_at.asc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def delete_last_assistant_message(self, session_id: str) -> bool:
        """Delete the most recent assistant message for regeneration."""
        result = await self.db.execute(
            select(Message)
            .where(Message.session_id == session_id, Message.role == "assistant")
            .order_by(Message.created_at.desc())
            .limit(1)
        )
        msg = result.scalar_one_or_none()
        if msg:
            await self.db.delete(msg)
            await self.db.execute(
                update(ChatSession)
                .where(ChatSession.id == session_id)
                .values(message_count=ChatSession.message_count - 1)
            )
            return True
        return False

    # -------------------------------------------------------------------------
    # Stats
    # -------------------------------------------------------------------------

    async def count_sessions(self, user_id: Optional[str] = None) -> int:
        stmt = select(func.count()).select_from(ChatSession)
        if user_id:
            stmt = stmt.where(ChatSession.user_id == user_id)
        result = await self.db.execute(stmt)
        return result.scalar_one()

    async def count_messages(self) -> int:
        result = await self.db.execute(select(func.count()).select_from(Message))
        return result.scalar_one()

    async def get_avg_latency(self, user_id: str) -> float:
        result = await self.db.execute(
            select(func.avg(Message.latency_ms))
            .join(ChatSession, Message.session_id == ChatSession.id)
            .where(ChatSession.user_id == user_id, Message.role == "assistant")
        )
        return round(result.scalar_one() or 0.0, 2)
