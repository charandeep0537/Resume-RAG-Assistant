"""AI Resume Coach API router — section analysis and target-specific resume variants."""
import json
import re
from typing import Optional
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.session import get_db
from app.llm.base import LLMMessage
from app.llm.router import get_llm
from app.middleware.auth import get_current_user
from app.rag.pipeline import Retriever

router = APIRouter(prefix="/resume/coach", tags=["Resume Coach"])


class CoachRequest(BaseModel):
    target_style: str = Field(default="faang", description="faang | startup | academic | research | corporate")
    section: Optional[str] = Field(default=None, description="all | summary | experience | projects | skills")


class VariantResult(BaseModel):
    style: str
    headline: str
    critique: list[str]
    suggested_summary: str
    suggested_bullet_points: list[str]
    score: float


@router.post("", response_model=VariantResult)
@router.post("/", response_model=VariantResult)
async def coach_resume(
    body: CoachRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    AI Resume Coach: Analyzes resume and generates a style-adapted variation
    (FAANG, Startup, Academic, Research, Corporate) with actionable critique.
    """
    retriever = Retriever(user_id=current_user.id)
    chunks = retriever.retrieve("resume experience skills projects education", top_k=10)
    if not chunks:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "No resume documents found. Please upload your resume first.",
        )
    resume_text = "\n\n".join(c["text"] for c in chunks)

    style_guides = {
        "faang": "Focus on scale (millions/billions of users), system architecture, algorithms, metric-driven business outcomes (%, $, latency reduction). Use active verbs like 'Architected', 'Spearheaded', 'Optimized'.",
        "startup": "Focus on velocity, end-to-end ownership, zero-to-one product building, versatility, full-stack capability, and business impact.",
        "academic": "Focus on formal terminology, publications, theoretical foundation, research methodology, mathematical rigor, and teaching/mentorship.",
        "research": "Focus on novel algorithms, state-of-the-art benchmarks, paper references, experimental setup, datasets, and AI/ML model architecture.",
        "corporate": "Focus on enterprise compliance, cross-functional stakeholder management, process optimization, SLA delivery, cost reduction, and security.",
    }

    style_instruction = style_guides.get(body.target_style.lower(), style_guides["faang"])

    prompt = f"""You are a Senior Career Coach and FAANG Resume Evaluator.

Analyze this resume and rewrite it specifically tailored for a **{body.target_style.upper()}** target environment.

STYLE INSTRUCTION: {style_instruction}

RESUME CONTENT:
{resume_text}

Provide your evaluation and rewrite in this EXACT JSON format:
{{
  "style": "{body.target_style}",
  "headline": "A 1-sentence strategic positioning statement for this target style",
  "critique": ["Critique point 1", "Critique point 2", "Critique point 3"],
  "suggested_summary": "A 3-sentence high-impact professional summary tailored for {body.target_style.upper()}",
  "suggested_bullet_points": [
    "High-impact bullet point 1 with quantified metrics",
    "High-impact bullet point 2 with technical depth",
    "High-impact bullet point 3 with action verbs"
  ],
  "score": <0-100 score for this style fit>
}}
"""

    llm = get_llm()
    response = await llm.complete([LLMMessage(role="user", content=prompt)])
    data = _parse_json(response.content)

    return VariantResult(
        style=body.target_style,
        headline=data.get("headline", f"Tailored position for {body.target_style}"),
        critique=data.get("critique", []),
        suggested_summary=data.get("suggested_summary", ""),
        suggested_bullet_points=data.get("suggested_bullet_points", []),
        score=float(data.get("score", 75)),
    )


def _parse_json(raw: str) -> dict:
    try:
        match = re.search(r"\{.*\}", raw, re.DOTALL)
        return json.loads(match.group()) if match else json.loads(raw)
    except Exception:
        return {}
