"""Chat API router — sessions, messages, SSE streaming, and session management."""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.repositories.chat_repo import ChatRepository
from app.db.schemas import (
    ChatSessionCreate,
    ChatSessionResponse,
    ChatSessionUpdate,
    MessageResponse,
    SendMessageRequest,
    SuccessResponse,
)
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.services.chat_service import ChatService

router = APIRouter(prefix="/chat", tags=["Chat"])


def _get_service(db: AsyncSession = Depends(get_db)) -> ChatService:
    return ChatService(ChatRepository(db))


@router.post("", response_model=ChatSessionResponse, status_code=201)
@router.post("/", response_model=ChatSessionResponse, status_code=201)
async def create_session(
    body: ChatSessionCreate,
    current_user: User = Depends(get_current_user),
    svc: ChatService = Depends(_get_service),
):
    """Create a new chat session."""
    session = await svc.create_session(current_user.id, body.title)
    return ChatSessionResponse.model_validate(session)


@router.get("", response_model=list[ChatSessionResponse])
@router.get("/", response_model=list[ChatSessionResponse])
async def list_sessions(
    search: Optional[str] = Query(default=None, description="Search by title"),
    sort: Optional[str] = Query(default="updated", description="Sort: updated|created|alpha|messages"),
    include_archived: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    svc: ChatService = Depends(_get_service),
):
    """List all chat sessions for the current user with optional search/sort."""
    sessions = await svc.list_sessions(
        current_user.id,
        search=search,
        sort=sort or "updated",
        include_archived=include_archived,
    )
    return [ChatSessionResponse.model_validate(s) for s in sessions]


@router.get("/{session_id}", response_model=ChatSessionResponse)
async def get_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    svc: ChatService = Depends(_get_service),
):
    session = await svc.get_session(current_user.id, session_id)
    return ChatSessionResponse.model_validate(session)


@router.get("/{session_id}/messages", response_model=list[MessageResponse])
async def get_messages(
    session_id: str,
    current_user: User = Depends(get_current_user),
    svc: ChatService = Depends(_get_service),
    db: AsyncSession = Depends(get_db),
):
    """Get all messages in a chat session."""
    session = await svc.get_session(current_user.id, session_id)
    repo = ChatRepository(db)
    messages = await repo.get_messages(session_id)
    return [MessageResponse.model_validate(m) for m in messages]


@router.post("/{session_id}/message")
async def send_message(
    session_id: str,
    body: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    svc: ChatService = Depends(_get_service),
):
    """Send a message and get a streaming SSE response."""
    return StreamingResponse(
        svc.stream_message(
            user_id=current_user.id,
            session_id=session_id,
            content=body.content,
            document_ids=body.document_ids,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.patch("/{session_id}", response_model=SuccessResponse)
async def update_session(
    session_id: str,
    body: ChatSessionUpdate,
    current_user: User = Depends(get_current_user),
    svc: ChatService = Depends(_get_service),
):
    """Update session title, pin, archive, or favorite status."""
    await svc.update_session(current_user.id, session_id, body)
    return SuccessResponse(message="Session updated.")


@router.delete("/{session_id}", response_model=SuccessResponse)
async def delete_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    svc: ChatService = Depends(_get_service),
):
    """Delete a chat session and all its messages."""
    await svc.delete_session(current_user.id, session_id)
    return SuccessResponse(message="Session deleted.")


@router.post("/{session_id}/duplicate", response_model=ChatSessionResponse, status_code=201)
async def duplicate_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    svc: ChatService = Depends(_get_service),
):
    """Duplicate a chat session with all its messages."""
    session = await svc.duplicate_session(current_user.id, session_id)
    return ChatSessionResponse.model_validate(session)


@router.post("/{session_id}/regenerate")
async def regenerate_last_message(
    session_id: str,
    current_user: User = Depends(get_current_user),
    svc: ChatService = Depends(_get_service),
):
    """Delete the last assistant message and regenerate the response."""
    return StreamingResponse(
        svc.regenerate_message(
            user_id=current_user.id,
            session_id=session_id,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
