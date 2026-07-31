"""Admin API router — user management and analytics."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ATSReport, ChatSession, Document, InterviewSession, Message, User
from app.db.repositories.user_repo import UserRepository
from app.db.schemas import AdminStatsResponse, AdminUserResponse, UserResponse
from app.db.session import get_db
from app.middleware.auth import get_current_admin

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/stats", response_model=AdminStatsResponse)
async def get_stats(
    _: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get platform-wide usage statistics."""
    total_users = (await db.execute(select(func.count()).select_from(User))).scalar_one()
    active_users = (await db.execute(select(func.count()).select_from(User).where(User.is_active == True))).scalar_one()
    total_documents = (await db.execute(select(func.count()).select_from(Document))).scalar_one()
    total_chats = (await db.execute(select(func.count()).select_from(ChatSession))).scalar_one()
    total_messages = (await db.execute(select(func.count()).select_from(Message))).scalar_one()
    total_ats_reports = (await db.execute(select(func.count()).select_from(ATSReport))).scalar_one()
    total_interview_sessions = (await db.execute(select(func.count()).select_from(InterviewSession))).scalar_one()

    doc_types_result = await db.execute(
        select(Document.doc_type, func.count().label("count")).group_by(Document.doc_type)
    )
    documents_by_type = {row.doc_type: row.count for row in doc_types_result.all()}

    return AdminStatsResponse(
        total_users=total_users,
        active_users=active_users,
        total_documents=total_documents,
        total_chats=total_chats,
        total_messages=total_messages,
        total_ats_reports=total_ats_reports,
        total_interview_sessions=total_interview_sessions,
        documents_by_type=documents_by_type,
        messages_last_7_days=[],
    )


@router.get("/users", response_model=list[UserResponse])
async def list_users(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, le=200),
    _: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """List all users (admin only)."""
    repo = UserRepository(db)
    users = await repo.list_all(offset=offset, limit=limit)
    return [UserResponse.model_validate(u) for u in users]


@router.patch("/users/{user_id}/toggle-active", response_model=UserResponse)
async def toggle_user_active(
    user_id: str,
    _: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """Activate or deactivate a user account."""
    repo = UserRepository(db)
    user = await repo.get_by_id(user_id)
    if not user:
        from fastapi import HTTPException, status
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found.")
    updated = await repo.update(user_id, is_active=not user.is_active)
    return UserResponse.model_validate(updated)


@router.patch("/users/{user_id}/make-admin", response_model=UserResponse)
async def make_admin(
    user_id: str,
    _: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """Grant or revoke admin privileges."""
    repo = UserRepository(db)
    user = await repo.get_by_id(user_id)
    if not user:
        from fastapi import HTTPException, status
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found.")
    updated = await repo.update(user_id, is_admin=not user.is_admin)
    return UserResponse.model_validate(updated)
