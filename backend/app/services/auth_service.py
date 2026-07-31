"""
Auth service — registration, login, OAuth, OTP verification.
"""
import os
from datetime import datetime, timedelta, timezone
from typing import Optional

import httpx
from fastapi import HTTPException, status

from app.core.config import settings
from app.core.logging import get_logger
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_otp,
    verify_password,
)
from app.db.models import User
from app.db.repositories.user_repo import UserRepository

logger = get_logger(__name__)


class AuthService:
    def __init__(self, user_repo: UserRepository):
        self.user_repo = user_repo

    async def register(
        self,
        email: str,
        username: str,
        password: str,
        full_name: Optional[str] = None,
    ) -> User:
        # Check duplicates
        if await self.user_repo.get_by_email(email):
            raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered.")
        if await self.user_repo.get_by_username(username):
            raise HTTPException(status.HTTP_409_CONFLICT, "Username already taken.")

        user = await self.user_repo.create(
            email=email,
            username=username,
            password=password,
            full_name=full_name,
            is_verified=settings.is_development,  # Auto-verify in dev
        )
        logger.info(f"New user registered: {user.id} ({email})")

        if not settings.is_development:
            await self._send_verification_otp(user)

        return user

    async def login(self, email: str, password: str) -> dict:
        user = await self.user_repo.get_by_email(email)
        if not user or not user.hashed_password:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials.")
        if not verify_password(password, user.hashed_password):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials.")
        if not user.is_active:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Account is disabled.")

        await self.user_repo.update_last_login(user.id)
        return self._create_tokens(user)

    async def refresh_tokens(self, refresh_token: str) -> dict:
        from jose import JWTError
        try:
            payload = decode_token(refresh_token)
            if payload.get("type") != "refresh":
                raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid refresh token.")
            user_id = payload.get("sub")
        except JWTError:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired refresh token.")

        user = await self.user_repo.get_by_id(user_id)
        if not user or not user.is_active:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found.")
        return self._create_tokens(user)

    async def verify_otp(self, email: str, otp: str) -> User:
        user = await self.user_repo.get_by_email(email)
        if not user:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found.")
        if user.otp_code != otp:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid OTP.")
        if user.otp_expires_at and user.otp_expires_at < datetime.now(timezone.utc):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "OTP has expired.")
        await self.user_repo.verify_user(user.id)
        return user

    async def google_oauth(self, code: str) -> dict:
        """Exchange Google auth code for user info, create/login user."""
        try:
            token_data = await self._exchange_google_code(code)
            user_info = await self._get_google_user_info(token_data["access_token"])
        except Exception as e:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Google OAuth failed: {e}")

        google_id = user_info["id"]
        email = user_info["email"]

        user = await self.user_repo.get_by_google_id(google_id)
        if not user:
            user = await self.user_repo.get_by_email(email)
            if user:
                await self.user_repo.update(user.id, google_id=google_id)
            else:
                user = await self.user_repo.create(
                    email=email,
                    username=self._safe_username(user_info.get("name", email.split("@")[0])),
                    full_name=user_info.get("name"),
                    avatar_url=user_info.get("picture"),
                    google_id=google_id,
                    is_verified=True,
                )
        await self.user_repo.update_last_login(user.id)
        return self._create_tokens(user)

    async def github_oauth(self, code: str) -> dict:
        """Exchange GitHub auth code for user info, create/login user."""
        try:
            access_token = await self._exchange_github_code(code)
            user_info = await self._get_github_user_info(access_token)
        except Exception as e:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"GitHub OAuth failed: {e}")

        github_id = str(user_info["id"])
        email = user_info.get("email") or f"{user_info['login']}@github.local"

        user = await self.user_repo.get_by_github_id(github_id)
        if not user:
            user = await self.user_repo.get_by_email(email)
            if user:
                await self.user_repo.update(user.id, github_id=github_id)
            else:
                user = await self.user_repo.create(
                    email=email,
                    username=self._safe_username(user_info.get("login", "user")),
                    full_name=user_info.get("name"),
                    avatar_url=user_info.get("avatar_url"),
                    github_id=github_id,
                    is_verified=True,
                )
        await self.user_repo.update_last_login(user.id)
        return self._create_tokens(user)

    # -------------------------------------------------------------------------
    # Private helpers
    # -------------------------------------------------------------------------

    def _create_tokens(self, user: User) -> dict:
        access = create_access_token(user.id, {"email": user.email, "is_admin": user.is_admin})
        refresh = create_refresh_token(user.id)
        return {
            "access_token": access,
            "refresh_token": refresh,
            "token_type": "bearer",
            "expires_in": settings.jwt_access_token_expire_minutes * 60,
        }

    async def _send_verification_otp(self, user: User) -> None:
        otp = generate_otp()
        expires = datetime.now(timezone.utc) + timedelta(minutes=15)
        await self.user_repo.set_otp(user.id, otp, expires)
        # TODO: send email via SMTP
        logger.info(f"OTP for {user.email}: {otp}")  # Dev only

    async def _exchange_google_code(self, code: str) -> dict:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": settings.google_client_id,
                    "client_secret": settings.google_client_secret,
                    "redirect_uri": "postmessage",
                    "grant_type": "authorization_code",
                },
            )
            response.raise_for_status()
            return response.json()

    async def _get_google_user_info(self, access_token: str) -> dict:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            response.raise_for_status()
            return response.json()

    async def _exchange_github_code(self, code: str) -> str:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://github.com/login/oauth/access_token",
                headers={"Accept": "application/json"},
                data={
                    "client_id": settings.github_client_id,
                    "client_secret": settings.github_client_secret,
                    "code": code,
                },
            )
            response.raise_for_status()
            return response.json()["access_token"]

    async def _get_github_user_info(self, access_token: str) -> dict:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://api.github.com/user",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            response.raise_for_status()
            return response.json()

    def _safe_username(self, name: str) -> str:
        import re
        from python_slugify import slugify
        base = slugify(name, separator="_")[:20] or "user"
        import random
        return f"{base}_{random.randint(1000, 9999)}"
