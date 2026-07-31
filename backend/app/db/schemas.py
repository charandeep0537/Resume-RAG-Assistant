"""
Pydantic v2 schemas for request/response validation.
Separate schemas for Create / Read / Update operations.
"""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, ConfigDict


# ---------------------------------------------------------------------------
# Base helpers
# ---------------------------------------------------------------------------

class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------

class RegisterRequest(BaseModel):
    email: EmailStr
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=8, max_length=100)
    full_name: Optional[str] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds


class RefreshRequest(BaseModel):
    refresh_token: str


class OTPVerifyRequest(BaseModel):
    email: EmailStr
    otp: str = Field(min_length=6, max_length=6)


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str = Field(min_length=8)


class OAuthCallbackRequest(BaseModel):
    code: str
    provider: str  # google | github


# ---------------------------------------------------------------------------
# User
# ---------------------------------------------------------------------------

class UserResponse(ORMModel):
    id: str
    email: str
    username: str
    full_name: Optional[str]
    avatar_url: Optional[str]
    is_active: bool
    is_verified: bool
    is_admin: bool
    created_at: datetime
    last_login: Optional[datetime]


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    username: Optional[str] = None


# ---------------------------------------------------------------------------
# Document
# ---------------------------------------------------------------------------

class DocumentResponse(ORMModel):
    id: str
    name: str
    original_filename: str
    file_size: int
    mime_type: str
    doc_type: str
    description: Optional[str]
    status: str
    chunk_count: int
    created_at: datetime


class DocumentUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    doc_type: Optional[str] = None


# ---------------------------------------------------------------------------
# Chat
# ---------------------------------------------------------------------------

class ChatSessionCreate(BaseModel):
    title: str = "New Chat"


class ChatSessionResponse(ORMModel):
    id: str
    title: str
    model_used: str
    embedding_model: str = ""
    vector_store: str = "chroma"
    total_tokens: int
    message_count: int = 0
    is_pinned: bool = False
    is_archived: bool = False
    is_favorite: bool = False
    created_at: datetime
    updated_at: datetime


class ChatSessionUpdate(BaseModel):
    title: Optional[str] = None
    is_pinned: Optional[bool] = None
    is_archived: Optional[bool] = None
    is_favorite: Optional[bool] = None


class MessageResponse(ORMModel):
    id: str
    session_id: str
    role: str
    content: str
    tool_calls: Optional[dict]
    tool_results: Optional[dict]
    retrieved_chunks: Optional[list]
    tokens_used: int
    latency_ms: Optional[float]
    created_at: datetime


class SendMessageRequest(BaseModel):
    content: str = Field(min_length=1, max_length=10000)
    use_agent: bool = False
    document_ids: Optional[list[str]] = None


# ---------------------------------------------------------------------------
# ATS
# ---------------------------------------------------------------------------

class ATSAnalyzeRequest(BaseModel):
    document_id: Optional[str] = None
    resume_text: Optional[str] = None
    job_description: str = Field(min_length=10)
    job_title: Optional[str] = None
    company: Optional[str] = None


class ATSReportResponse(ORMModel):
    id: str
    document_id: Optional[str]
    job_title: Optional[str]
    company: Optional[str]
    overall_score: float
    keyword_score: float
    formatting_score: float
    skills_score: float
    experience_score: float
    matched_keywords: Optional[list]
    missing_keywords: Optional[list]
    suggested_skills: Optional[list]
    formatting_issues: Optional[list]
    recommendations: Optional[list]
    strengths: Optional[list]
    weaknesses: Optional[list]
    # Extended improvement fields
    action_verb_suggestions: Optional[list] = None
    impact_statement_suggestions: Optional[list] = None
    missing_sections: Optional[list] = None
    readability_issues: Optional[list] = None
    before_after_examples: Optional[list] = None
    created_at: datetime


# ---------------------------------------------------------------------------
# Interview
# ---------------------------------------------------------------------------

class InterviewSessionCreate(BaseModel):
    session_type: str = "technical"  # hr | technical | behavioral | coding | project
    difficulty: str = "medium"       # easy | medium | hard
    company: Optional[str] = None
    role: Optional[str] = None
    num_questions: int = Field(default=5, ge=1, le=20)


class InterviewSessionResponse(ORMModel):
    id: str
    session_type: str
    difficulty: str
    company: Optional[str]
    role: Optional[str]
    status: str
    overall_score: Optional[float]
    technical_score: Optional[float]
    communication_score: Optional[float]
    confidence_score: Optional[float]
    ai_feedback: Optional[str]
    strengths: Optional[list]
    improvements: Optional[list]
    created_at: datetime
    completed_at: Optional[datetime]


class InterviewQAResponse(ORMModel):
    id: str
    question: str
    question_type: str
    user_answer: Optional[str]
    ai_feedback: Optional[str]
    ideal_answer: Optional[str]
    score: Optional[float]
    order_index: int


class SubmitAnswerRequest(BaseModel):
    question_id: str
    answer: str = Field(min_length=1, max_length=5000)


# ---------------------------------------------------------------------------
# Agent
# ---------------------------------------------------------------------------

class AgentRunRequest(BaseModel):
    query: str = Field(min_length=1, max_length=5000)
    tools: Optional[list[str]] = None  # restrict to specific tools
    document_ids: Optional[list[str]] = None
    max_steps: int = Field(default=5, ge=1, le=10)


class AgentRunResponse(BaseModel):
    answer: str
    trace: list[dict]
    tools_used: list[str]
    tokens_used: int


# ---------------------------------------------------------------------------
# Admin
# ---------------------------------------------------------------------------

class AdminUserResponse(UserResponse):
    document_count: int = 0
    chat_count: int = 0


class AdminStatsResponse(BaseModel):
    total_users: int
    active_users: int
    total_documents: int
    total_chats: int
    total_messages: int
    total_ats_reports: int
    total_interview_sessions: int
    documents_by_type: dict
    messages_last_7_days: list[dict]


# ---------------------------------------------------------------------------
# Resume Improver
# ---------------------------------------------------------------------------

class ResumeImproveRequest(BaseModel):
    section_type: str  # summary | experience | projects | skills | achievements
    original_text: str = Field(min_length=10, max_length=10000)
    target_role: Optional[str] = None
    target_company: Optional[str] = None


class ResumeImproveResponse(BaseModel):
    section_type: str
    original_text: str
    improved_text: str
    changes_summary: list[str]
    score_before: float
    score_after: float


# ---------------------------------------------------------------------------
# JD Matcher
# ---------------------------------------------------------------------------

class JDMatchRequest(BaseModel):
    job_description: str = Field(min_length=20)
    job_title: Optional[str] = None
    company: Optional[str] = None
    document_id: Optional[str] = None


class JDMatchResponse(BaseModel):
    overall_match: float
    skill_match: float
    keyword_match: float
    experience_match: float
    education_match: float
    matched_skills: list[str]
    missing_skills: list[str]
    matched_keywords: list[str]
    missing_keywords: list[str]
    recommendations: list[str]
    optimized_summary: Optional[str] = None


# ---------------------------------------------------------------------------
# Document Search
# ---------------------------------------------------------------------------

class DocumentSearchResult(BaseModel):
    document_id: str
    document_name: str
    doc_type: str
    section: str
    text: str
    score: float


# ---------------------------------------------------------------------------
# Generic
# ---------------------------------------------------------------------------

class PaginatedResponse(BaseModel):
    items: list
    total: int
    page: int
    page_size: int
    pages: int


class SuccessResponse(BaseModel):
    success: bool = True
    message: str = "OK"


class ErrorResponse(BaseModel):
    success: bool = False
    error: str
    detail: Optional[str] = None
