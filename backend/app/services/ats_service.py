"""
ATS Analyzer service — scores resume against a job description.
"""
import json
from typing import Optional

from fastapi import HTTPException, status

from app.core.logging import get_logger
from app.db.models import ATSReport
from app.db.repositories.document_repo import DocumentRepository
from app.llm.base import LLMMessage
from app.llm.router import get_llm
from app.prompts.templates import build_ats_prompt
from app.rag.pipeline import Retriever
from app.db.session import AsyncSessionLocal
from sqlalchemy import select

logger = get_logger(__name__)


class ATSService:
    def __init__(self, doc_repo: DocumentRepository, db):
        self.doc_repo = doc_repo
        self.db = db

    async def analyze(
        self,
        user_id: str,
        job_description: str,
        document_id: Optional[str] = None,
        resume_text: Optional[str] = None,
        job_title: Optional[str] = None,
        company: Optional[str] = None,
    ) -> ATSReport:
        # Get resume text
        if document_id:
            doc = await self.doc_repo.get_by_id(document_id)
            if not doc or doc.user_id != user_id:
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found.")
            if not doc.raw_text:
                raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Document has no extracted text. Please re-upload.")
            text = doc.raw_text
        elif resume_text:
            text = resume_text
        else:
            # Try to get from FAISS index
            retriever = Retriever(user_id=user_id)
            chunks = retriever.retrieve("skills experience education projects", top_k=10)
            if not chunks:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "No resume documents found. Please upload a resume first.")
            text = "\n\n".join(c["text"] for c in chunks)

        # Build prompt and call LLM
        prompt = build_ats_prompt(text, job_description, job_title or "")
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])

        # Parse JSON response
        scores = self._parse_ats_response(response.content)

        # Save to DB
        report = ATSReport(
            user_id=user_id,
            document_id=document_id,
            job_description=job_description[:5000],
            job_title=job_title,
            company=company,
            **scores,
        )
        self.db.add(report)
        await self.db.flush()
        await self.db.refresh(report)
        return report

    def _parse_ats_response(self, raw: str) -> dict:
        """Parse LLM JSON response, with fallbacks for malformed output."""
        try:
            import re
            match = re.search(r"\{.*\}", raw, re.DOTALL)
            if match:
                data = json.loads(match.group())
            else:
                data = json.loads(raw)

            return {
                "overall_score": float(data.get("overall_score", 50)),
                "keyword_score": float(data.get("keyword_score", 50)),
                "formatting_score": float(data.get("formatting_score", 50)),
                "skills_score": float(data.get("skills_score", 50)),
                "experience_score": float(data.get("experience_score", 50)),
                "matched_keywords": data.get("matched_keywords", []),
                "missing_keywords": data.get("missing_keywords", []),
                "suggested_skills": data.get("suggested_skills", []),
                "formatting_issues": data.get("formatting_issues", []),
                "recommendations": data.get("recommendations", []),
                "strengths": data.get("strengths", []),
                "weaknesses": data.get("weaknesses", []),
                # Extended improvement fields
                "action_verb_suggestions": data.get("action_verb_suggestions", []),
                "impact_statement_suggestions": data.get("impact_statement_suggestions", []),
                "missing_sections": data.get("missing_sections", []),
                "readability_issues": data.get("readability_issues", []),
                "before_after_examples": data.get("before_after_examples", []),
            }
        except (json.JSONDecodeError, ValueError) as e:
            logger.warning(f"Failed to parse ATS response: {e}. Raw: {raw[:200]}")
            return {
                "overall_score": 50.0,
                "keyword_score": 50.0,
                "formatting_score": 50.0,
                "skills_score": 50.0,
                "experience_score": 50.0,
                "matched_keywords": [],
                "missing_keywords": [],
                "suggested_skills": [],
                "formatting_issues": ["Unable to parse detailed analysis"],
                "recommendations": ["Please retry with a clearer job description"],
                "strengths": [],
                "weaknesses": [],
                "action_verb_suggestions": [],
                "impact_statement_suggestions": [],
                "missing_sections": [],
                "readability_issues": [],
                "before_after_examples": [],
            }


    async def get_user_reports(self, user_id: str) -> list[ATSReport]:
        result = await self.db.execute(
            select(ATSReport)
            .where(ATSReport.user_id == user_id)
            .order_by(ATSReport.created_at.desc())
            .limit(20)
        )
        return list(result.scalars().all())
