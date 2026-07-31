"""
Interview service — session management, question generation, and answer feedback.
"""
import json
from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.logging import get_logger
from app.db.models import InterviewSession, InterviewQA
from app.llm.base import LLMMessage
from app.llm.router import get_llm
from app.prompts.templates import (
    build_answer_feedback_prompt,
    build_interview_questions_prompt,
)
from app.rag.pipeline import Retriever

logger = get_logger(__name__)


class InterviewService:
    def __init__(self, db):
        self.db = db

    async def create_session(
        self,
        user_id: str,
        session_type: str,
        difficulty: str,
        company: Optional[str],
        role: Optional[str],
        num_questions: int = 5,
    ) -> InterviewSession:
        # Get resume context
        retriever = Retriever(user_id=user_id)
        chunks = retriever.retrieve("skills experience projects education", top_k=8)
        if not chunks:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "No documents found. Please upload your resume first.",
            )
        resume_text = "\n\n".join(c["text"] for c in chunks)

        # Generate questions
        prompt = build_interview_questions_prompt(
            resume_text,
            session_type,
            difficulty,
            company or "",
            role or "",
            num_questions,
        )
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])
        questions = self._parse_questions(response.content)

        if not questions:
            raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Failed to generate questions.")

        # Create session
        session = InterviewSession(
            user_id=user_id,
            session_type=session_type,
            difficulty=difficulty,
            company=company,
            role=role,
        )
        self.db.add(session)
        await self.db.flush()

        # Create Q&A records
        for i, q in enumerate(questions[:num_questions]):
            qa = InterviewQA(
                session_id=session.id,
                question=q.get("question", ""),
                question_type=q.get("question_type", session_type),
                ideal_answer=q.get("ideal_answer", ""),
                order_index=i,
            )
            self.db.add(qa)

        await self.db.flush()
        await self.db.refresh(session)
        return session

    async def get_session(self, user_id: str, session_id: str) -> InterviewSession:
        result = await self.db.execute(
            select(InterviewSession)
            .where(InterviewSession.id == session_id)
            .options(selectinload(InterviewSession.qa_pairs))
        )
        session = result.scalar_one_or_none()
        if not session:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Session not found.")
        if session.user_id != user_id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Access denied.")
        return session

    async def list_sessions(self, user_id: str) -> list[InterviewSession]:
        result = await self.db.execute(
            select(InterviewSession)
            .where(InterviewSession.user_id == user_id)
            .order_by(InterviewSession.created_at.desc())
        )
        return list(result.scalars().all())

    async def submit_answer(
        self, user_id: str, session_id: str, question_id: str, answer: str
    ) -> InterviewQA:
        session = await self.get_session(user_id, session_id)
        if session.status != "active":
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Session is not active.")

        # Get the QA record
        result = await self.db.execute(
            select(InterviewQA).where(InterviewQA.id == question_id, InterviewQA.session_id == session_id)
        )
        qa = result.scalar_one_or_none()
        if not qa:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Question not found.")

        # Generate AI feedback
        prompt = build_answer_feedback_prompt(
            qa.question, answer, qa.ideal_answer or "",
            question_type=qa.question_type,
        )
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])
        feedback_data = self._parse_feedback(response.content)

        # Update QA
        qa.user_answer = answer
        qa.ai_feedback = feedback_data.get("feedback", "")
        qa.ideal_answer = feedback_data.get("sample_better_answer", qa.ideal_answer)
        qa.score = float(feedback_data.get("score", 70))
        await self.db.flush()
        await self.db.refresh(qa)

        # Check if all questions answered → complete session
        await self._maybe_complete_session(session)
        return qa

    async def complete_session(self, user_id: str, session_id: str) -> InterviewSession:
        session = await self.get_session(user_id, session_id)
        await self._finalize_session(session)
        return session

    # -------------------------------------------------------------------------
    # Private helpers
    # -------------------------------------------------------------------------

    async def _maybe_complete_session(self, session: InterviewSession) -> None:
        result = await self.db.execute(
            select(InterviewQA).where(
                InterviewQA.session_id == session.id,
                InterviewQA.user_answer.is_(None),
            )
        )
        unanswered = result.scalars().all()
        if not unanswered:
            await self._finalize_session(session)

    async def _finalize_session(self, session: InterviewSession) -> None:
        result = await self.db.execute(
            select(InterviewQA).where(InterviewQA.session_id == session.id)
        )
        qa_list = list(result.scalars().all())
        answered = [qa for qa in qa_list if qa.score is not None]

        if answered:
            avg_score = sum(qa.score for qa in answered) / len(answered)
        else:
            avg_score = 0.0

        # Generate overall feedback
        answers_summary = "\n".join(
            f"Q: {qa.question}\nA: {qa.user_answer or 'Not answered'}\nScore: {qa.score or 'N/A'}"
            for qa in qa_list
        )
        llm = get_llm()
        feedback_prompt = f"""Provide overall interview feedback based on these Q&A pairs:

{answers_summary}

Return JSON:
{{"feedback": "2-3 sentence overall assessment", "strengths": ["s1", "s2"], "improvements": ["i1", "i2"], "technical_score": 0-100, "communication_score": 0-100, "confidence_score": 0-100}}"""

        try:
            response = await llm.complete([LLMMessage(role="user", content=feedback_prompt)])
            data = self._parse_feedback(response.content)
        except Exception:
            data = {}

        session.status = "completed"
        session.completed_at = datetime.now(timezone.utc)
        session.overall_score = avg_score
        session.technical_score = float(data.get("technical_score", avg_score))
        session.communication_score = float(data.get("communication_score", avg_score))
        session.confidence_score = float(data.get("confidence_score", avg_score))
        session.ai_feedback = data.get("feedback", "")
        session.strengths = data.get("strengths", [])
        session.improvements = data.get("improvements", [])
        await self.db.flush()

    def _parse_questions(self, raw: str) -> list[dict]:
        try:
            import re
            match = re.search(r"\[.*\]", raw, re.DOTALL)
            if match:
                return json.loads(match.group())
            return json.loads(raw)
        except Exception:
            return []

    def _parse_feedback(self, raw: str) -> dict:
        try:
            import re
            match = re.search(r"\{.*\}", raw, re.DOTALL)
            if match:
                return json.loads(match.group())
            return json.loads(raw)
        except Exception:
            return {"feedback": raw[:500], "score": 70}
