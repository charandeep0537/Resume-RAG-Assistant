"""
User repository — data access layer for User model.
All database calls go through repository classes, never directly in route handlers.
"""
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.core.security import hash_password


class UserRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, user_id: str) -> Optional[User]:
        result = await self.db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> Optional[User]:
        result = await self.db.execute(select(User).where(User.email == email.lower()))
        return result.scalar_one_or_none()

    async def get_by_username(self, username: str) -> Optional[User]:
        result = await self.db.execute(select(User).where(User.username == username))
        return result.scalar_one_or_none()

    async def get_by_google_id(self, google_id: str) -> Optional[User]:
        result = await self.db.execute(select(User).where(User.google_id == google_id))
        return result.scalar_one_or_none()

    async def get_by_github_id(self, github_id: str) -> Optional[User]:
        result = await self.db.execute(select(User).where(User.github_id == github_id))
        return result.scalar_one_or_none()

    async def create(
        self,
        email: str,
        username: str,
        password: Optional[str] = None,
        full_name: Optional[str] = None,
        google_id: Optional[str] = None,
        github_id: Optional[str] = None,
        avatar_url: Optional[str] = None,
        is_verified: bool = False,
    ) -> User:
        user = User(
            email=email.lower(),
            username=username,
            hashed_password=hash_password(password) if password else None,
            full_name=full_name,
            google_id=google_id,
            github_id=github_id,
            avatar_url=avatar_url,
            is_verified=is_verified,
        )
        self.db.add(user)
        await self.db.flush()
        await self.db.refresh(user)
        return user

    async def update(self, user_id: str, **kwargs) -> Optional[User]:
        await self.db.execute(
            update(User).where(User.id == user_id).values(**kwargs)
        )
        return await self.get_by_id(user_id)

    async def set_otp(self, user_id: str, otp: str, expires_at: datetime) -> None:
        await self.db.execute(
            update(User)
            .where(User.id == user_id)
            .values(otp_code=otp, otp_expires_at=expires_at)
        )

    async def verify_user(self, user_id: str) -> None:
        await self.db.execute(
            update(User).where(User.id == user_id).values(is_verified=True, otp_code=None, otp_expires_at=None)
        )

    async def update_last_login(self, user_id: str) -> None:
        await self.db.execute(
            update(User).where(User.id == user_id).values(last_login=datetime.now(timezone.utc))
        )

    async def count_all(self) -> int:
        result = await self.db.execute(select(func.count()).select_from(User))
        return result.scalar_one()

    async def list_all(self, offset: int = 0, limit: int = 50) -> list[User]:
        result = await self.db.execute(
            select(User).order_by(User.created_at.desc()).offset(offset).limit(limit)
        )
        return list(result.scalars().all())
