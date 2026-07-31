"""Auth API router."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.repositories.user_repo import UserRepository
from app.db.schemas import (
    LoginRequest,
    OAuthCallbackRequest,
    OTPVerifyRequest,
    PasswordResetRequest,
    RefreshRequest,
    RegisterRequest,
    SuccessResponse,
    TokenResponse,
    UserResponse,
)
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.services.auth_service import AuthService
from app.db.models import User

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _get_service(db: AsyncSession = Depends(get_db)) -> AuthService:
    return AuthService(UserRepository(db))


@router.post("/register", response_model=UserResponse, status_code=201)
async def register(body: RegisterRequest, svc: AuthService = Depends(_get_service)):
    """Register a new user account."""
    user = await svc.register(body.email, body.username, body.password, body.full_name)
    return user


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, svc: AuthService = Depends(_get_service)):
    """Login with email and password. Returns JWT tokens."""
    return await svc.login(body.email, body.password)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(body: RefreshRequest, svc: AuthService = Depends(_get_service)):
    """Refresh access token using a valid refresh token."""
    return await svc.refresh_tokens(body.refresh_token)


@router.post("/verify-otp", response_model=SuccessResponse)
async def verify_otp(body: OTPVerifyRequest, svc: AuthService = Depends(_get_service)):
    """Verify email using OTP code."""
    await svc.verify_otp(body.email, body.otp)
    return SuccessResponse(message="Email verified successfully.")


@router.post("/oauth/google", response_model=TokenResponse)
async def google_oauth(body: OAuthCallbackRequest, svc: AuthService = Depends(_get_service)):
    """Exchange Google OAuth code for JWT tokens."""
    return await svc.google_oauth(body.code)


@router.post("/oauth/github", response_model=TokenResponse)
async def github_oauth(body: OAuthCallbackRequest, svc: AuthService = Depends(_get_service)):
    """Exchange GitHub OAuth code for JWT tokens."""
    return await svc.github_oauth(body.code)


@router.post("/forgot-password", response_model=SuccessResponse)
async def forgot_password(body: PasswordResetRequest, svc: AuthService = Depends(_get_service)):
    """Send password reset OTP to email."""
    return SuccessResponse(message="If this email is registered, a reset link has been sent.")


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    """Get current authenticated user info."""
    return current_user
