// TypeScript types for the entire application

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
export interface User {
  id: string;
  email: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  is_active: boolean;
  is_verified: boolean;
  is_admin: boolean;
  created_at: string;
  last_login: string | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  full_name?: string;
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------
export type DocType = "resume" | "project" | "certificate" | "experience" | "other";

export interface Document {
  id: string;
  name: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  doc_type: DocType;
  description: string | null;
  status: "pending" | "processing" | "indexed" | "failed";
  chunk_count: number;
  created_at: string;
}

export interface DocumentSearchResult {
  document_id: string;
  document_name: string;
  doc_type: string;
  section: string;
  text: string;
  score: number;
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------
export interface ChatSession {
  id: string;
  title: string;
  model_used: string;
  embedding_model: string;
  vector_store: string;
  total_tokens: number;
  message_count: number;
  is_pinned: boolean;
  is_archived: boolean;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export interface RetrievedChunk {
  text: string;
  source: string;
  section: string;
  doc_name: string;
  doc_type: string;
  score: number;
  chunk_index: number;
}

export interface Message {
  id: string;
  session_id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  tool_calls?: unknown;
  tool_results?: unknown;
  retrieved_chunks?: RetrievedChunk[];
  tokens_used: number;
  latency_ms: number | null;
  created_at: string;
}

export interface SendMessageRequest {
  content: string;
  use_agent?: boolean;
  document_ids?: string[];
}

// ---------------------------------------------------------------------------
// ATS
// ---------------------------------------------------------------------------
export interface ActionVerbSuggestion {
  original: string;
  improved: string;
  context: string;
}

export interface ImpactStatementSuggestion {
  original: string;
  improved: string;
  section: string;
}

export interface BeforeAfterExample {
  type: string;
  before: string;
  after: string;
  reason: string;
}

export interface ATSReport {
  id: string;
  document_id: string | null;
  job_title: string | null;
  company: string | null;
  overall_score: number;
  keyword_score: number;
  formatting_score: number;
  skills_score: number;
  experience_score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  suggested_skills: string[];
  formatting_issues: string[];
  recommendations: string[];
  strengths: string[];
  weaknesses: string[];
  // Extended improvement fields
  action_verb_suggestions: ActionVerbSuggestion[];
  impact_statement_suggestions: ImpactStatementSuggestion[];
  missing_sections: string[];
  readability_issues: string[];
  before_after_examples: BeforeAfterExample[];
  created_at: string;
}

export interface ATSAnalyzeRequest {
  document_id?: string;
  resume_text?: string;
  job_description: string;
  job_title?: string;
  company?: string;
}

// ---------------------------------------------------------------------------
// Interview
// ---------------------------------------------------------------------------
export type InterviewType = "hr" | "technical" | "behavioral" | "coding" | "project";
export type Difficulty = "easy" | "medium" | "hard";

export interface InterviewSession {
  id: string;
  session_type: InterviewType;
  difficulty: Difficulty;
  company: string | null;
  role: string | null;
  status: "active" | "completed" | "abandoned";
  overall_score: number | null;
  technical_score: number | null;
  communication_score: number | null;
  confidence_score: number | null;
  ai_feedback: string | null;
  strengths: string[] | null;
  improvements: string[] | null;
  created_at: string;
  completed_at: string | null;
}

export interface InterviewQA {
  id: string;
  question: string;
  question_type: string;
  user_answer: string | null;
  ai_feedback: string | null;
  ideal_answer: string | null;
  score: number | null;
  order_index: number;
  follow_up?: string | null;
}

// ---------------------------------------------------------------------------
// Resume Improver
// ---------------------------------------------------------------------------
export interface ResumeImproveRequest {
  section_type: string;
  original_text: string;
  target_role?: string;
  target_company?: string;
}

export interface ResumeImproveResponse {
  section_type: string;
  original_text: string;
  improved_text: string;
  changes_summary: string[];
  score_before: number;
  score_after: number;
}

// ---------------------------------------------------------------------------
// JD Matcher
// ---------------------------------------------------------------------------
export interface JDMatchRequest {
  job_description: string;
  job_title?: string;
  company?: string;
  document_id?: string;
}

export interface JDMatchResponse {
  overall_match: number;
  skill_match: number;
  keyword_match: number;
  experience_match: number;
  education_match: number;
  matched_skills: string[];
  missing_skills: string[];
  matched_keywords: string[];
  missing_keywords: string[];
  recommendations: string[];
  optimized_summary: string | null;
}

// ---------------------------------------------------------------------------
// Agent
// ---------------------------------------------------------------------------
export interface AgentTrace {
  step: number;
  tool: string;
  args: Record<string, unknown>;
  result: string;
}

export interface AgentRunResponse {
  answer: string;
  trace: AgentTrace[];
  tools_used: string[];
  tokens_used: number;
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
export interface AdminStats {
  total_users: number;
  active_users: number;
  total_documents: number;
  total_chats: number;
  total_messages: number;
  total_ats_reports: number;
  total_interview_sessions: number;
  documents_by_type: Record<string, number>;
  messages_last_7_days: Array<{ date: string; count: number }>;
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------
export interface UserStats {
  total_chats: number;
  total_messages: number;
  avg_latency_ms: number;
  total_tokens_used: number;
  ats_reports_count: number;
  interview_sessions_count: number;
  avg_ats_score: number;
}

// ---------------------------------------------------------------------------
// UI / SSE
// ---------------------------------------------------------------------------
export interface StreamEvent {
  type: "token" | "done" | "tool_call" | "answer_start" | "answer_chunk" | "error" | "sources" | "title_updated";
  data?: string;
  chunks?: RetrievedChunk[];
  sources?: string[];
  latency_ms?: number;
  tools_used?: string[];
  tokens_used?: number;
  session_id?: string;
  title?: string;
}

// ---------------------------------------------------------------------------
// Company Preset
// ---------------------------------------------------------------------------
export interface CompanyPreset {
  id: string;
  name: string;
  category: "faang" | "product" | "service" | "startup" | "finance";
  logo?: string;
}

export const COMPANY_PRESETS: CompanyPreset[] = [
  // FAANG+
  { id: "google", name: "Google", category: "faang" },
  { id: "meta", name: "Meta", category: "faang" },
  { id: "amazon", name: "Amazon", category: "faang" },
  { id: "apple", name: "Apple", category: "faang" },
  { id: "netflix", name: "Netflix", category: "faang" },
  { id: "microsoft", name: "Microsoft", category: "faang" },
  // Product-based
  { id: "nvidia", name: "NVIDIA", category: "product" },
  { id: "uber", name: "Uber", category: "product" },
  { id: "stripe", name: "Stripe", category: "product" },
  { id: "adobe", name: "Adobe", category: "product" },
  { id: "salesforce", name: "Salesforce", category: "product" },
  { id: "oracle", name: "Oracle", category: "product" },
  { id: "atlassian", name: "Atlassian", category: "product" },
  { id: "walmart", name: "Walmart Tech", category: "product" },
  // Finance
  { id: "goldman_sachs", name: "Goldman Sachs", category: "finance" },
  { id: "jp_morgan", name: "JP Morgan", category: "finance" },
  // Service-based
  { id: "tcs", name: "TCS", category: "service" },
  { id: "infosys", name: "Infosys", category: "service" },
  { id: "wipro", name: "Wipro", category: "service" },
  { id: "accenture", name: "Accenture", category: "service" },
  { id: "capgemini", name: "Capgemini", category: "service" },
  { id: "cognizant", name: "Cognizant", category: "service" },
];

export const ROLE_PRESETS = [
  "Software Engineer (SDE)",
  "Senior Software Engineer (SDE-II)",
  "Backend Engineer",
  "Frontend Engineer",
  "Full Stack Engineer",
  "AI/ML Engineer",
  "Data Scientist",
  "Data Engineer",
  "DevOps / SRE Engineer",
  "Cloud Engineer",
  "Mobile Engineer (iOS/Android)",
  "Platform Engineer",
  "Product Manager",
  "Engineering Manager",
  "Solutions Architect",
  "SDE Intern",
  "Research Engineer",
];
