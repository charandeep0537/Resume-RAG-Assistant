"""Interview API router — sessions, Q&A, and scoring."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.schemas import (
    InterviewQAResponse,
    InterviewSessionCreate,
    InterviewSessionResponse,
    SubmitAnswerRequest,
    SuccessResponse,
)
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.services.interview_service import InterviewService

router = APIRouter(prefix="/interview", tags=["Interview"])


def _get_service(db: AsyncSession = Depends(get_db)) -> InterviewService:
    return InterviewService(db)


@router.post("/session", response_model=InterviewSessionResponse, status_code=201)
async def create_session(
    body: InterviewSessionCreate,
    current_user: User = Depends(get_current_user),
    svc: InterviewService = Depends(_get_service),
):
    """
    Start a new interview session. Generates questions from the user's resume.
    """
    session = await svc.create_session(
        user_id=current_user.id,
        session_type=body.session_type,
        difficulty=body.difficulty,
        company=body.company,
        role=body.role,
        num_questions=body.num_questions,
    )
    return InterviewSessionResponse.model_validate(session)


@router.get("/sessions", response_model=list[InterviewSessionResponse])
async def list_sessions(
    current_user: User = Depends(get_current_user),
    svc: InterviewService = Depends(_get_service),
):
    sessions = await svc.list_sessions(current_user.id)
    return [InterviewSessionResponse.model_validate(s) for s in sessions]


@router.get("/session/{session_id}", response_model=InterviewSessionResponse)
async def get_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    svc: InterviewService = Depends(_get_service),
):
    session = await svc.get_session(current_user.id, session_id)
    return InterviewSessionResponse.model_validate(session)


@router.get("/session/{session_id}/questions", response_model=list[InterviewQAResponse])
async def get_questions(
    session_id: str,
    current_user: User = Depends(get_current_user),
    svc: InterviewService = Depends(_get_service),
):
    """Get all questions for a session."""
    session = await svc.get_session(current_user.id, session_id)
    return [InterviewQAResponse.model_validate(qa) for qa in session.qa_pairs]


@router.post("/session/{session_id}/answer", response_model=InterviewQAResponse)
async def submit_answer(
    session_id: str,
    body: SubmitAnswerRequest,
    current_user: User = Depends(get_current_user),
    svc: InterviewService = Depends(_get_service),
):
    """Submit an answer to a question. Returns AI feedback and score."""
    qa = await svc.submit_answer(
        user_id=current_user.id,
        session_id=session_id,
        question_id=body.question_id,
        answer=body.answer,
    )
    return InterviewQAResponse.model_validate(qa)


@router.post("/session/{session_id}/complete", response_model=InterviewSessionResponse)
async def complete_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    svc: InterviewService = Depends(_get_service),
):
    """Manually complete a session and get overall scores."""
    session = await svc.complete_session(current_user.id, session_id)
    return InterviewSessionResponse.model_validate(session)
