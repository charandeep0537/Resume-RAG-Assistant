"""ATS Analyzer API router."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.repositories.document_repo import DocumentRepository
from app.db.schemas import ATSAnalyzeRequest, ATSReportResponse
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.services.ats_service import ATSService

router = APIRouter(prefix="/ats", tags=["ATS Analyzer"])


def _get_service(db: AsyncSession = Depends(get_db)) -> ATSService:
    return ATSService(DocumentRepository(db), db)


@router.post("/analyze", response_model=ATSReportResponse, status_code=201)
async def analyze(
    body: ATSAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    svc: ATSService = Depends(_get_service),
):
    """
    Analyze a resume against a job description.
    Provide either document_id (from uploaded docs) or raw resume_text.
    """
    report = await svc.analyze(
        user_id=current_user.id,
        job_description=body.job_description,
        document_id=body.document_id,
        resume_text=body.resume_text,
        job_title=body.job_title,
        company=body.company,
    )
    return ATSReportResponse.model_validate(report)


@router.get("/reports", response_model=list[ATSReportResponse])
async def list_reports(
    current_user: User = Depends(get_current_user),
    svc: ATSService = Depends(_get_service),
):
    """Get all ATS reports for the current user."""
    reports = await svc.get_user_reports(current_user.id)
    return [ATSReportResponse.model_validate(r) for r in reports]
