"""
Optimized prompt templates for all RAG and agent use cases.
Uses f-string templates with structured context injection and guardrails.
"""
from typing import Optional


# ---------------------------------------------------------------------------
# System Prompts
# ---------------------------------------------------------------------------

RESUME_ASSISTANT_SYSTEM = """You are an expert AI assistant specializing in resume analysis, career guidance, and job preparation.

You have access to the user's uploaded documents (resume, projects, certificates, experience).
Your answers must be:
1. FACTUAL — based only on the provided context
2. CONCISE — clear and direct, 2-5 sentences unless depth is needed
3. HONEST — say "I don't have that information" if context doesn't cover the question
4. HELPFUL — provide actionable insights when possible

You MUST NOT hallucinate skills, experiences, or credentials that are not in the documents.
"""

AGENT_SYSTEM = """You are an intelligent career assistant with access to specialized tools.
Use tools to retrieve accurate information before answering. Do not guess — always search first.

Available tools: search_resume, search_projects, search_skills, search_education,
search_experience, search_certificates, get_current_date, generate_interview_questions,
generate_resume_summary, ats_score.

Think step by step. If a question requires multiple tools, use them in sequence.
"""


# ---------------------------------------------------------------------------
# RAG Prompt Builder
# ---------------------------------------------------------------------------

def build_rag_prompt(
    query: str,
    context_chunks: list[dict],
    conversation_history: Optional[list[dict]] = None,
    user_name: Optional[str] = None,
) -> str:
    """
    Build a grounded RAG prompt with:
    - Retrieved context (with section labels and confidence scores)
    - Conversation history for multi-turn
    - Anti-hallucination guardrails
    """
    if context_chunks:
        context_lines = []
        for i, chunk in enumerate(context_chunks, 1):
            source = chunk.get("source", "document")
            section = chunk.get("section", "General")
            doc_name = chunk.get("doc_name", source)
            confidence = chunk.get("confidence", chunk.get("score", 0.0))
            if isinstance(confidence, float) and confidence <= 1.0:
                confidence = round(confidence * 100, 1)

            header = f"[Source {i}: {section} | {doc_name} | Confidence: {confidence}%]"
            context_lines.append(f"{header}\n{chunk['text']}")
        context = "\n\n---\n\n".join(context_lines)
    else:
        context = "No relevant document chunks found."

    history = ""
    if conversation_history:
        recent = conversation_history[-6:]
        history_lines = []
        for msg in recent:
            role = "User" if msg["role"] == "user" else "Assistant"
            history_lines.append(f"{role}: {msg['content']}")
        history = "\n".join(history_lines)

    name_note = f" about {user_name}" if user_name else ""

    prompt = f"""You are an expert AI Resume Assistant answering questions{name_note}'s professional background.

CONTEXT (retrieved from uploaded documents):
{context}

{"CONVERSATION HISTORY:" + chr(10) + history + chr(10) if history else ""}
QUESTION: {query}

CRITICAL RAG GUARDRAILS:
1. Answer ONLY using the uploaded document context provided above.
2. Never hallucinate or assume qualifications, experiences, skills, or projects not in the context.
3. If the requested information cannot be found in the context, respond EXACTLY with:
   "I couldn't find that information in your uploaded resume."
4. At the beginning or end of your answer, cite the specific section(s) used (e.g. `Source: Projects | Resume RAG Assistant | Confidence: 97%`).

ANSWER:"""
    return prompt
    return prompt


# ---------------------------------------------------------------------------
# ATS Analysis Prompt
# ---------------------------------------------------------------------------

def build_ats_prompt(resume_text: str, job_description: str, job_title: str = "") -> str:
    return f"""You are an expert ATS (Applicant Tracking System) analyzer and senior career coach.

Analyze the resume against the job description and provide a COMPREHENSIVE assessment.

JOB TITLE: {job_title or "Not specified"}

JOB DESCRIPTION:
{job_description}

RESUME:
{resume_text}

Provide your analysis in this EXACT JSON format (no markdown, pure JSON):
{{
  "overall_score": <0-100>,
  "keyword_score": <0-100>,
  "formatting_score": <0-100>,
  "skills_score": <0-100>,
  "experience_score": <0-100>,
  "matched_keywords": ["keyword1", "keyword2"],
  "missing_keywords": ["keyword1", "keyword2"],
  "suggested_skills": ["skill1", "skill2"],
  "formatting_issues": ["issue1", "issue2"],
  "recommendations": ["recommendation1", "recommendation2"],
  "strengths": ["strength1", "strength2"],
  "weaknesses": ["weakness1", "weakness2"],
  "action_verb_suggestions": [
    {{"original": "worked on", "improved": "engineered", "context": "where to apply"}}
  ],
  "impact_statement_suggestions": [
    {{"original": "Built a web app", "improved": "Engineered a scalable web app serving 10K+ users with 99.9% uptime", "section": "Experience"}}
  ],
  "missing_sections": ["summary", "certifications"],
  "readability_issues": ["Bullet points too long", "Font size inconsistency"],
  "before_after_examples": [
    {{"type": "bullet", "before": "original text", "after": "improved version", "reason": "why it's better"}}
  ]
}}

Be thorough. Include at least 5 items in each list where applicable.
The before_after_examples should show 3-5 specific resume bullet points rewritten with stronger action verbs and quantified impact.
"""


# ---------------------------------------------------------------------------
# Interview Question Generation
# ---------------------------------------------------------------------------

def build_interview_questions_prompt(
    resume_text: str,
    session_type: str,
    difficulty: str,
    company: str = "",
    role: str = "",
    num_questions: int = 5,
) -> str:
    type_instructions = {
        "hr": "behavioral and situational HR questions about teamwork, conflict resolution, motivation, and culture fit",
        "technical": "technical questions specific to the technologies, tools, and skills mentioned in the resume",
        "behavioral": "STAR-format behavioral questions about past experiences and decision-making",
        "coding": "coding and algorithm questions appropriate for the role and experience level",
        "project": "deep-dive questions about the specific projects mentioned in the resume",
    }
    focus = type_instructions.get(session_type, "general interview questions")
    company_note = f" for {company}" if company else ""
    role_note = f" for the {role} role" if role else ""

    return f"""You are an expert technical interviewer preparing {num_questions} {difficulty}-level {session_type} interview questions{company_note}{role_note}.

RESUME:
{resume_text}

Generate exactly {num_questions} questions focused on: {focus}

Return ONLY a JSON array in this format:
[
  {{
    "question": "Question text here?",
    "question_type": "{session_type}",
    "difficulty": "{difficulty}",
    "ideal_answer": "What a strong answer should include..."
  }}
]

Make questions specific to THIS resume, not generic. Reference actual technologies, projects, and experiences mentioned.
"""


# ---------------------------------------------------------------------------
# Interview Answer Feedback
# ---------------------------------------------------------------------------

def build_answer_feedback_prompt(question: str, answer: str, ideal_answer: str = "") -> str:
    return f"""You are an expert interview coach providing feedback on a candidate's answer.

QUESTION: {question}

CANDIDATE'S ANSWER: {answer}

{"IDEAL ANSWER GUIDANCE: " + ideal_answer if ideal_answer else ""}

Provide feedback in this EXACT JSON format:
{{
  "score": <0-100>,
  "feedback": "2-3 sentence overall assessment",
  "strengths": ["What they did well"],
  "improvements": ["What could be better"],
  "sample_better_answer": "A concise, improved version of their answer"
}}
"""


# ---------------------------------------------------------------------------
# Resume Summary
# ---------------------------------------------------------------------------

def build_summary_prompt(resume_text: str) -> str:
    return f"""Create a compelling professional summary for this resume.

RESUME:
{resume_text}

Return JSON:
{{
  "summary": "3-4 sentence executive summary highlighting key value proposition",
  "headline": "Professional headline (max 10 words)",
  "key_skills": ["top 8-10 skills"],
  "years_of_experience": <number or null>,
  "specialization": "Primary area of expertise"
}}
"""


# ---------------------------------------------------------------------------
# Career Roadmap
# ---------------------------------------------------------------------------

def build_career_roadmap_prompt(resume_text: str, target_role: str) -> str:
    return f"""You are a career development expert. Create a realistic career roadmap.

CURRENT RESUME:
{resume_text}

TARGET ROLE: {target_role}

Return JSON:
{{
  "current_level": "Current career level",
  "target_level": "Where they want to be",
  "gap_analysis": "Key gaps between current and target",
  "timeline": "Realistic timeline estimate",
  "steps": [
    {{
      "phase": "Phase name",
      "duration": "e.g. 3-6 months",
      "actions": ["action1", "action2"],
      "skills_to_learn": ["skill1", "skill2"],
      "resources": ["resource1", "resource2"]
    }}
  ],
  "missing_skills": ["skill1", "skill2"],
  "certifications_recommended": ["cert1", "cert2"]
}}
"""


# ---------------------------------------------------------------------------
# Resume Section Improver
# ---------------------------------------------------------------------------

def build_resume_improve_prompt(
    section_type: str,
    original_text: str,
    target_role: str = "",
    target_company: str = "",
) -> str:
    role_note = f" for the {target_role} role" if target_role else ""
    company_note = f" at {target_company}" if target_company else ""

    return f"""You are an expert resume writer and career coach specializing in crafting impactful resume content.

Improve the following resume {section_type} section{role_note}{company_note}.

ORIGINAL TEXT:
{original_text}

Guidelines:
- Use strong action verbs (engineered, architected, spearheaded, orchestrated, delivered, etc.)
- Add quantified impact where possible (%, $, time saved, users served, scale)
- Remove weak phrases ("worked on", "helped with", "was responsible for")
- Align language with ATS standards and industry keywords
- Keep professional tone and first-person implied (no "I")

Return ONLY a JSON object in this exact format:
{{
  "improved_text": "The complete improved version of the section",
  "changes_summary": ["Change 1 description", "Change 2 description", "Change 3 description"],
  "score_before": <0-100 — estimated ATS score of original>,
  "score_after": <0-100 — estimated ATS score of improved version>
}}
"""


# ---------------------------------------------------------------------------
# JD Matcher
# ---------------------------------------------------------------------------

def build_jd_match_prompt(resume_text: str, job_description: str, job_title: str = "", company: str = "") -> str:
    job_note = f" for {job_title}" if job_title else ""
    company_note = f" at {company}" if company else ""

    return f"""You are an expert recruiter and ATS specialist analyzing resume-job fit{job_note}{company_note}.

JOB DESCRIPTION:
{job_description}

RESUME:
{resume_text}

Analyze the match comprehensively and return ONLY a JSON object:
{{
  "overall_match": <0-100>,
  "skill_match": <0-100>,
  "keyword_match": <0-100>,
  "experience_match": <0-100>,
  "education_match": <0-100>,
  "matched_skills": ["skill1", "skill2"],
  "missing_skills": ["skill1", "skill2"],
  "matched_keywords": ["keyword1", "keyword2"],
  "missing_keywords": ["keyword1", "keyword2"],
  "recommendations": ["Specific actionable recommendation 1", "Recommendation 2"],
  "optimized_summary": "A 3-sentence professional summary optimized for this specific role"
}}

Be specific and actionable. The optimized_summary should reference the job title and company if provided.
"""


# ---------------------------------------------------------------------------
# Company-Specific Interview Prompts
# ---------------------------------------------------------------------------

COMPANY_PROFILES = {
    "google": "Google (Alphabet). Known for STAR-format behavioral, heavy DSA/algorithms, system design at scale (billions of users), Googleyness & Leadership principles.",
    "meta": "Meta (Facebook). Focus on product sense, coding (LeetCode hard), system design for social networks at massive scale, and data/ML intuition.",
    "amazon": "Amazon. 16 Leadership Principles are central to all rounds. Focus: bar-raiser, ownership, customer obsession. Behavioral via STAR, practical system design.",
    "microsoft": "Microsoft. Focus on growth mindset, coding quality, system design, and cultural fit. More collaborative than competitive.",
    "apple": "Apple. Focus on design thinking, innovation, attention to detail, privacy-first architecture, and cross-functional collaboration.",
    "netflix": "Netflix. 'Freedom and Responsibility' culture. Focus on judgment, communication, curiosity, innovation, high performance, and context over control.",
    "uber": "Uber. Focus on real-time systems, maps/geolocation, distributed systems at scale, and marketplace dynamics.",
    "stripe": "Stripe. Developer-first culture. Focus on API design, financial systems, reliability, and clear technical communication.",
    "nvidia": "NVIDIA. Focus on GPU architecture, CUDA, AI/ML infrastructure, high-performance computing, and parallel programming.",
    "adobe": "Adobe. Focus on creative technology, enterprise SaaS, document processing, and cross-platform development.",
    "oracle": "Oracle. Focus on database engineering, enterprise architecture, cloud infrastructure (OCI), and large-scale ERP systems.",
    "salesforce": "Salesforce. Focus on CRM platforms, Apex/LWC, enterprise cloud, multi-tenancy, and Ohana culture.",
    "atlassian": "Atlassian. Focus on developer tools, collaboration software, DevOps culture, and team-first values.",
    "walmart": "Walmart Global Tech. Focus on e-commerce at massive scale, supply chain optimization, and retail technology.",
    "goldman_sachs": "Goldman Sachs. Focus on financial engineering, quantitative skills, risk management, and low-latency systems.",
    "jp_morgan": "JP Morgan Chase. Focus on financial systems, regulatory compliance, trading platforms, and enterprise engineering.",
    "tcs": "Tata Consultancy Services (TCS). Focus on enterprise consulting, service delivery, client management, and SAP/Oracle expertise.",
    "infosys": "Infosys. Focus on digital transformation, agile delivery, client solutions, and technology consulting.",
    "wipro": "Wipro. Focus on IT services, cloud migration, cybersecurity, and enterprise modernization.",
    "accenture": "Accenture. Focus on management consulting, technology delivery, AI/ML solutions, and change management.",
    "capgemini": "Capgemini. Focus on cloud services, data analytics, intelligent automation, and engineering services.",
    "cognizant": "Cognizant. Focus on IT services, BPO, digital engineering, and healthcare/financial domain expertise.",
}


def build_interview_questions_prompt(
    resume_text: str,
    session_type: str,
    difficulty: str,
    company: str = "",
    role: str = "",
    num_questions: int = 5,
) -> str:
    type_instructions = {
        "hr": "behavioral and situational HR questions about teamwork, conflict resolution, motivation, work-life balance, and culture fit",
        "technical": "technical questions specific to the technologies, tools, frameworks, and skills mentioned in the resume",
        "behavioral": "STAR-format behavioral questions about past experiences, leadership, conflict, and decision-making",
        "coding": "coding and algorithm questions appropriate for the experience level shown in the resume",
        "project": "deep-dive questions about the specific projects mentioned in the resume — architecture decisions, challenges, and outcomes",
    }
    focus = type_instructions.get(session_type, "general interview questions")

    company_lower = company.lower().replace(" ", "_") if company else ""
    company_profile = COMPANY_PROFILES.get(company_lower, "")
    company_note = f" for {company}" if company else ""
    role_note = f" for the {role} role" if role else ""
    company_context = f"\nCOMPANY CONTEXT: {company_profile}\n" if company_profile else (f"\nTARGET COMPANY: {company}\n" if company else "")

    return f"""You are an expert technical interviewer preparing {num_questions} {difficulty}-level {session_type} interview questions{company_note}{role_note}.
{company_context}
RESUME:
{resume_text}

Generate exactly {num_questions} questions focused on: {focus}

Return ONLY a JSON array in this format:
[
  {{
    "question": "Question text here?",
    "question_type": "{session_type}",
    "difficulty": "{difficulty}",
    "ideal_answer": "What a strong answer should include — key points, examples, approach",
    "follow_up": "A likely follow-up question the interviewer might ask"
  }}
]

Make questions SPECIFIC to THIS resume, not generic. Reference actual technologies, projects, and experiences mentioned.
"""


def build_answer_feedback_prompt(question: str, answer: str, ideal_answer: str = "", question_type: str = "") -> str:
    type_note = f" ({question_type} interview)" if question_type else ""
    return f"""You are an expert interview coach providing structured feedback on a candidate's answer{type_note}.

QUESTION: {question}

CANDIDATE'S ANSWER: {answer}

{("IDEAL ANSWER GUIDANCE: " + ideal_answer) if ideal_answer else ""}

Provide detailed coaching feedback in this EXACT JSON format:
{{
  "score": <0-100>,
  "feedback": "2-3 sentence overall assessment",
  "strengths": ["What they did well — be specific"],
  "improvements": ["What could be better — be specific and actionable"],
  "sample_better_answer": "A concise, improved version of their answer (2-4 sentences)",
  "star_score": {{
    "situation": <0-100 or null if not applicable>,
    "task": <0-100 or null>,
    "action": <0-100 or null>,
    "result": <0-100 or null>
  }},
  "tone_score": <0-100>,
  "confidence_indicators": ["specific phrases that showed confidence or lack thereof"]
}}
"""

