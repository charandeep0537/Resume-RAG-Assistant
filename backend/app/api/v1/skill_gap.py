"""Skill Gap Analysis API router — compare resume vs target roles and generate roadmap."""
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

router = APIRouter(prefix="/skill-gap", tags=["Skill Gap Analysis"])


class SkillGapRequest(BaseModel):
    target_role: str = Field(default="AI Engineer", description="AI Engineer | Backend Engineer | ML Engineer | Cloud Engineer | DevOps Engineer")


class RoadmapPhase(BaseModel):
    phase: str
    duration: str
    actions: list[str]
    skills_to_learn: list[str]
    resources: list[str]


class SkillGapResponse(BaseModel):
    target_role: str
    current_match_score: float
    matched_skills: list[str]
    missing_skills: list[str]
    recommended_projects: list[dict]
    roadmap: list[RoadmapPhase]
    certifications_recommended: list[str]


@router.post("/analyze", response_model=SkillGapResponse)
async def analyze_skill_gap(
    body: SkillGapRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Compare user's resume against a target role (AI Engineer, Backend, ML, Cloud, DevOps)
    and generate missing skills, project recommendations, and a phased roadmap.
    """
    retriever = Retriever(user_id=current_user.id)
    chunks = retriever.retrieve("skills experience projects education technologies", top_k=10)
    if not chunks:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "No uploaded documents found. Please upload your resume first.",
        )
    resume_text = "\n\n".join(c["text"] for c in chunks)

    prompt = f"""You are a Technical Skill Gap Analyst and Engineering Career Mentor.

Compare the following resume against the industry standards for a **{body.target_role}** role.

RESUME CONTENT:
{resume_text}

Provide your skill gap analysis and actionable roadmap in this EXACT JSON format:
{{
  "target_role": "{body.target_role}",
  "current_match_score": <0-100 score>,
  "matched_skills": ["Skill 1", "Skill 2"],
  "missing_skills": ["Missing Skill 1", "Missing Skill 2", "Missing Skill 3"],
  "recommended_projects": [
    {{
      "title": "Project Name",
      "tech_stack": ["Tech1", "Tech2"],
      "why": "Why this project builds missing skills"
    }}
  ],
  "roadmap": [
    {{
      "phase": "Phase 1: Foundations",
      "duration": "1-30 days",
      "actions": ["Action item 1", "Action item 2"],
      "skills_to_learn": ["Skill 1"],
      "resources": ["Official Docs", "Tutorial link"]
    }},
    {{
      "phase": "Phase 2: Advanced Projects",
      "duration": "31-60 days",
      "actions": ["Action item 1"],
      "skills_to_learn": ["Skill 2"],
      "resources": ["Course name"]
    }}
  ],
  "certifications_recommended": ["Cert 1", "Cert 2"]
}}
"""

    llm = get_llm()
    response = await llm.complete([LLMMessage(role="user", content=prompt)])
    data = _parse_json(response.content)

    return SkillGapResponse(
        target_role=body.target_role,
        current_match_score=float(data.get("current_match_score", 65)),
        matched_skills=data.get("matched_skills", []),
        missing_skills=data.get("missing_skills", []),
        recommended_projects=data.get("recommended_projects", []),
        roadmap=[
            RoadmapPhase(
                phase=r.get("phase", "Phase"),
                duration=r.get("duration", "30 days"),
                actions=r.get("actions", []),
                skills_to_learn=r.get("skills_to_learn", []),
                resources=r.get("resources", []),
            )
            for r in data.get("roadmap", [])
        ],
        certifications_recommended=data.get("certifications_recommended", []),
    )


def _parse_json(raw: str) -> dict:
    try:
        match = re.search(r"\{.*\}", raw, re.DOTALL)
        return json.loads(match.group()) if match else json.loads(raw)
    except Exception:
        return {}
