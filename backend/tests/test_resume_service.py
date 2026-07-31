"""Unit tests for prompt builders and new AI platform features."""
import pytest
from app.prompts.templates import (
    build_resume_improve_prompt,
    build_jd_match_prompt,
    build_interview_questions_prompt,
)
from app.api.v1.coach import _parse_json as parse_coach_json


def test_build_resume_improve_prompt():
    prompt = build_resume_improve_prompt(
        section_type="experience",
        original_text="Worked on backend APIs",
        target_role="Senior Backend Engineer",
        target_company="Google",
    )
    assert "Senior Backend Engineer" in prompt
    assert "Google" in prompt
    assert "Worked on backend APIs" in prompt
    assert "improved_text" in prompt


def test_build_jd_match_prompt():
    prompt = build_jd_match_prompt(
        resume_text="5 years of Python and React experience",
        job_description="Looking for Python and React developer",
        job_title="Full Stack Engineer",
        company="Meta",
    )
    assert "Full Stack Engineer" in prompt
    assert "Meta" in prompt
    assert "overall_match" in prompt
    assert "matched_skills" in prompt


def test_build_interview_questions_prompt():
    prompt = build_interview_questions_prompt(
        resume_text="Built a distributed system in Go",
        session_type="technical",
        difficulty="hard",
        company="Amazon",
        role="SDE-II",
        num_questions=5,
    )
    assert "Amazon" in prompt
    assert "SDE-II" in prompt
    assert "hard" in prompt
    assert "ideal_answer" in prompt


def test_parse_json_helper():
    raw_json = '```json\n{"key": "value"}\n```'
    parsed = parse_coach_json(raw_json)
    assert parsed.get("key") == "value"
