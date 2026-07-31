"""
Analytics API router — returns resume metrics, tech stack breakdown, and chart data.
"""
import os
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.repositories.document_repo import DocumentRepository
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/resume-stats")
async def get_resume_stats(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    doc_repo = DocumentRepository(db)
    docs = await doc_repo.get_by_user(current_user.id)
    if not docs:
        return {
            "years_of_experience": "N/A",
            "total_skills_count": 0,
            "sections_count": 0,
            "sections": [],
            "skills_breakdown": {},
            "chart_data": [],
        }

    # Aggregate extracted text across user's active documents
    texts = []
    for d in docs:
        if d.raw_text and d.raw_text.strip():
            texts.append(d.raw_text)
        elif d.file_path and os.path.exists(d.file_path):
            try:
                from app.rag.pipeline import extract_text
                extracted = extract_text(d.file_path, d.mime_type or "")
                if extracted.strip():
                    texts.append(extracted)
                    await doc_repo.update_raw_text(d.id, extracted[:50000])
            except Exception:
                pass

    combined_text = "\n\n".join(texts)
    if not combined_text.strip():
        return {
            "years_of_experience": "N/A",
            "total_skills_count": 0,
            "sections_count": 0,
            "sections": [],
            "skills_breakdown": {},
            "chart_data": [],
        }

    service = AnalyticsService()
    return service.analyze_resume_text(combined_text)

