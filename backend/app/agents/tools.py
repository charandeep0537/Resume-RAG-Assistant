"""
Agentic tool definitions — 15+ tools the LLM can call.
Each tool has a schema (for the LLM) and an implementation (called when selected).
"""
import datetime
import json
from typing import Optional

from app.core.logging import get_logger
from app.rag.pipeline import Retriever

logger = get_logger(__name__)


# ---------------------------------------------------------------------------
# Tool Schemas (OpenAI function-calling format, compatible with Groq)
# ---------------------------------------------------------------------------

TOOL_SCHEMAS = [
    {
        "type": "function",
        "function": {
            "name": "search_resume",
            "description": "Search the user's resume for skills, work history, contact info, or any general resume content.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string", "description": "What to search for in the resume"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_projects",
            "description": "Search the user's projects, side projects, portfolio work, and technical implementations.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_skills",
            "description": "Search for specific technical skills, programming languages, frameworks, tools, and technologies.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_education",
            "description": "Search education history, degrees, universities, GPA, courses, and academic achievements.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_experience",
            "description": "Search work experience, internships, job roles, companies, responsibilities, and accomplishments.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_certificates",
            "description": "Search certifications, courses, badges, and professional credentials.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_current_date",
            "description": "Get today's date. Use for questions about timelines, deadlines, or 'current' status.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "generate_resume_summary",
            "description": "Generate a professional summary/elevator pitch from the resume content.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "generate_interview_questions",
            "description": "Generate interview questions based on the resume and target role/company.",
            "parameters": {
                "type": "object",
                "properties": {
                    "question_type": {
                        "type": "string",
                        "enum": ["hr", "technical", "behavioral", "coding", "project"],
                        "description": "Type of interview questions to generate",
                    },
                    "difficulty": {
                        "type": "string",
                        "enum": ["easy", "medium", "hard"],
                    },
                    "count": {"type": "integer", "default": 5},
                },
                "required": ["question_type"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "find_missing_skills",
            "description": "Find skills commonly expected for a target role that are missing from the resume.",
            "parameters": {
                "type": "object",
                "properties": {
                    "target_role": {"type": "string", "description": "The job role to compare against"},
                },
                "required": ["target_role"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "suggest_resume_improvements",
            "description": "Suggest specific improvements to make the resume stronger and more ATS-friendly.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "generate_project_explanation",
            "description": "Generate a clear, technical explanation of a specific project for interviews.",
            "parameters": {
                "type": "object",
                "properties": {
                    "project_name": {"type": "string", "description": "Name or topic of the project"},
                },
                "required": ["project_name"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "weakness_analysis",
            "description": "Identify potential weak points in the resume compared to common industry expectations.",
            "parameters": {
                "type": "object",
                "properties": {
                    "target_role": {"type": "string"},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "career_roadmap",
            "description": "Generate a step-by-step career roadmap to reach a target role from the current position.",
            "parameters": {
                "type": "object",
                "properties": {
                    "target_role": {"type": "string"},
                },
                "required": ["target_role"],
            },
        },
    },
]


# ---------------------------------------------------------------------------
# Tool Implementations
# ---------------------------------------------------------------------------

class ToolExecutor:
    """Executes tool calls given a user_id for FAISS retrieval."""

    def __init__(self, user_id: str, retriever: Optional[Retriever] = None):
        self.user_id = user_id
        self._retriever = retriever or Retriever(user_id=user_id)

    async def execute(self, tool_name: str, tool_args: dict) -> str:
        """Route tool call to implementation. Returns string result."""
        try:
            handler = getattr(self, f"_tool_{tool_name}", None)
            if handler is None:
                return f"Unknown tool: {tool_name}"
            return await handler(**tool_args)
        except Exception as e:
            logger.error(f"Tool '{tool_name}' failed: {e}")
            return f"Tool error: {str(e)}"

    async def _tool_search_resume(self, query: str) -> str:
        return self._format_chunks(self._retriever.retrieve(query, doc_types=["resume"]))

    async def _tool_search_projects(self, query: str) -> str:
        return self._format_chunks(self._retriever.retrieve(query, doc_types=["project"]))

    async def _tool_search_skills(self, query: str) -> str:
        return self._format_chunks(self._retriever.retrieve(query + " skills technologies", top_k=5))

    async def _tool_search_education(self, query: str) -> str:
        return self._format_chunks(self._retriever.retrieve(query + " education university degree", doc_types=["resume"]))

    async def _tool_search_experience(self, query: str) -> str:
        return self._format_chunks(self._retriever.retrieve(query + " work experience job", doc_types=["resume"]))

    async def _tool_search_certificates(self, query: str) -> str:
        return self._format_chunks(self._retriever.retrieve(query, doc_types=["certificate"]))

    async def _tool_get_current_date(self) -> str:
        return datetime.date.today().isoformat()

    async def _tool_generate_resume_summary(self) -> str:
        chunks = self._retriever.retrieve("professional summary skills experience education", top_k=6)
        if not chunks:
            return "No resume content found."
        from app.prompts.templates import build_summary_prompt
        from app.llm.router import get_llm
        from app.llm.base import LLMMessage
        resume_text = "\n\n".join(c["text"] for c in chunks)
        prompt = build_summary_prompt(resume_text)
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])
        return response.content

    async def _tool_generate_interview_questions(
        self, question_type: str = "technical", difficulty: str = "medium", count: int = 5
    ) -> str:
        chunks = self._retriever.retrieve("skills experience projects", top_k=6)
        resume_text = "\n\n".join(c["text"] for c in chunks)
        from app.prompts.templates import build_interview_questions_prompt
        from app.llm.router import get_llm
        from app.llm.base import LLMMessage
        prompt = build_interview_questions_prompt(resume_text, question_type, difficulty, num_questions=count)
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])
        return response.content

    async def _tool_find_missing_skills(self, target_role: str) -> str:
        chunks = self._retriever.retrieve(f"skills technologies {target_role}", top_k=5)
        resume_skills = "\n".join(c["text"] for c in chunks)
        from app.llm.router import get_llm
        from app.llm.base import LLMMessage
        prompt = f"""Given the resume skills below and the target role '{target_role}', 
list the TOP 10 missing skills/technologies that are commonly required for this role.

CURRENT SKILLS FROM RESUME:
{resume_skills}

Return as a JSON array: {{"missing_skills": ["skill1", "skill2", ...]}}"""
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])
        return response.content

    async def _tool_suggest_resume_improvements(self) -> str:
        chunks = self._retriever.retrieve("resume skills experience projects", top_k=6)
        resume_text = "\n\n".join(c["text"] for c in chunks)
        from app.llm.router import get_llm
        from app.llm.base import LLMMessage
        prompt = f"""Review this resume and provide 5-8 specific, actionable improvement suggestions.
Focus on ATS optimization, impact metrics, and clarity.

RESUME:
{resume_text}

Return as JSON: {{"improvements": ["improvement1", "improvement2", ...]}}"""
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])
        return response.content

    async def _tool_generate_project_explanation(self, project_name: str) -> str:
        chunks = self._retriever.retrieve(project_name, doc_types=["project"], top_k=5)
        if not chunks:
            chunks = self._retriever.retrieve(project_name, top_k=5)
        project_text = "\n\n".join(c["text"] for c in chunks)
        from app.llm.router import get_llm
        from app.llm.base import LLMMessage
        prompt = f"""Explain the project '{project_name}' clearly for a technical interview.

PROJECT DETAILS:
{project_text}

Include: what it does, tech stack, your role, challenges solved, and impact.
Write in first person, as if explaining in an interview."""
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])
        return response.content

    async def _tool_weakness_analysis(self, target_role: str = "") -> str:
        chunks = self._retriever.retrieve("skills experience", top_k=6)
        resume_text = "\n\n".join(c["text"] for c in chunks)
        from app.llm.router import get_llm
        from app.llm.base import LLMMessage
        role_note = f" for the {target_role} role" if target_role else ""
        prompt = f"""Identify 3-5 specific weaknesses in this resume{role_note}.
Be honest and constructive. For each weakness, suggest how to address it.

RESUME:
{resume_text}

Return JSON: {{"weaknesses": [{{"issue": "...", "severity": "high/medium/low", "fix": "..."}}]}}"""
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])
        return response.content

    async def _tool_career_roadmap(self, target_role: str) -> str:
        chunks = self._retriever.retrieve("skills experience education", top_k=6)
        resume_text = "\n\n".join(c["text"] for c in chunks)
        from app.prompts.templates import build_career_roadmap_prompt
        from app.llm.router import get_llm
        from app.llm.base import LLMMessage
        prompt = build_career_roadmap_prompt(resume_text, target_role)
        llm = get_llm()
        response = await llm.complete([LLMMessage(role="user", content=prompt)])
        return response.content

    # -------------------------------------------------------------------------
    # Helper
    # -------------------------------------------------------------------------

    def _format_chunks(self, chunks: list[dict]) -> str:
        if not chunks:
            return "No relevant information found in the uploaded documents."
        lines = []
        for c in chunks:
            source = c.get("source", "document")
            lines.append(f"[{source}]\n{c['text']}")
        return "\n\n---\n\n".join(lines)
