"""Resume improvement and JD matching API router."""
import json
import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.repositories.document_repo import DocumentRepository
from app.db.schemas import (
    JDMatchRequest,
    JDMatchResponse,
    ResumeImproveRequest,
    ResumeImproveResponse,
)
from app.db.session import get_db
from app.llm.base import LLMMessage
from app.llm.router import get_llm
from app.middleware.auth import get_current_user
from app.prompts.templates import build_jd_match_prompt, build_resume_improve_prompt
from app.rag.pipeline import Retriever

router = APIRouter(prefix="/resume", tags=["Resume"])


@router.post("/improve", response_model=ResumeImproveResponse)
async def improve_section(
    body: ResumeImproveRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    AI-powered resume section improvement.
    Rewrites the provided section with stronger action verbs,
    quantified impact, and ATS-optimized language.
    """
    prompt = build_resume_improve_prompt(
        section_type=body.section_type,
        original_text=body.original_text,
        target_role=body.target_role or "",
        target_company=body.target_company or "",
    )
    llm = get_llm()
    response = await llm.complete([LLMMessage(role="user", content=prompt)])
    data = _parse_json(response.content)

    return ResumeImproveResponse(
        section_type=body.section_type,
        original_text=body.original_text,
        improved_text=data.get("improved_text", body.original_text),
        changes_summary=data.get("changes_summary", []),
        score_before=float(data.get("score_before", 50)),
        score_after=float(data.get("score_after", 75)),
    )


@router.post("/jd-match", response_model=JDMatchResponse)
async def match_jd(
    body: JDMatchRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Match resume against a job description.
    Returns match scores, missing skills/keywords, and an optimized summary.
    """
    # Get resume text
    if body.document_id:
        doc_repo = DocumentRepository(db)
        doc = await doc_repo.get_by_id(body.document_id)
        if not doc or doc.user_id != current_user.id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found.")
        if not doc.raw_text:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Document has no extracted text.")
        resume_text = doc.raw_text
    else:
        # Use vector search to retrieve resume context
        retriever = Retriever(user_id=current_user.id)
        chunks = retriever.retrieve("skills experience projects education", top_k=10)
        if not chunks:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "No resume documents found. Please upload your resume first.")
        resume_text = "\n\n".join(c["text"] for c in chunks)

    prompt = build_jd_match_prompt(
        resume_text=resume_text,
        job_description=body.job_description,
        job_title=body.job_title or "",
        company=body.company or "",
    )
    llm = get_llm()
    response = await llm.complete([LLMMessage(role="user", content=prompt)])
    data = _parse_json(response.content)

    return JDMatchResponse(
        overall_match=float(data.get("overall_match", 50)),
        skill_match=float(data.get("skill_match", 50)),
        keyword_match=float(data.get("keyword_match", 50)),
        experience_match=float(data.get("experience_match", 50)),
        education_match=float(data.get("education_match", 50)),
        matched_skills=data.get("matched_skills", []),
        missing_skills=data.get("missing_skills", []),
        matched_keywords=data.get("matched_keywords", []),
        missing_keywords=data.get("missing_keywords", []),
        recommendations=data.get("recommendations", []),
        optimized_summary=data.get("optimized_summary"),
    )


def _parse_json(raw: str) -> dict:
    """Extract JSON from LLM response, handling markdown code blocks."""
    try:
        match = re.search(r"\{.*\}", raw, re.DOTALL)
        if match:
            return json.loads(match.group())
        return json.loads(raw)
    except (json.JSONDecodeError, ValueError):
        return {}
