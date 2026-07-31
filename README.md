# Enterprise AI Resume RAG Assistant & Career Platform 🚀

An enterprise-grade, production-ready AI platform capable of answering questions about a candidate's resume, projects, skills, certifications, experience, and education using **Hybrid Retrieval-Augmented Generation (RAG)**, **Reciprocal Rank Fusion (RRF)**, and **ReAct Tool-Calling Agents**.

---

## 🌟 Core Feature Modules

### 1. 💬 Grounded RAG Chat & Developer Mode
- **Hybrid Retrieval**: BM25 keyword matching + Dense embeddings with RRF reranking and query caching.
- **LaTeX Math & Mermaid Diagrams**: Native rendering of LaTeX math ($...$, $$...$$) and Mermaid flowcharts/architecture diagrams.
- **Developer Debug Panel**: Toggle panel displaying retrieved candidate chunks, similarity scores, reranked RRF scores, system prompt, tokens, latency (ms), embedding model, vector store, and LLM provider.
- **Session Controls**: Pin, Favorite, Archive, Duplicate, Search (`Ctrl+K`), Sort, and Voice Input.

### 2. 🎯 ATS Score Analyzer & Bullet Rewriter
- Scores resume against any job description across 5 dimensions: Keyword Match, Skills Alignment, Experience Relevance, Formatting Quality, and Overall Score.
- Identifies missing keywords and provides **Before vs After** bullet point rewrites and **Action Verb Upgrades**.

### 3. 💼 Job Description Matcher (`/ats/matcher`)
- Circular score visualization comparing resume vs target JD.
- Matched vs Missing skills breakdown, recommendations, and an optimized 3-sentence summary generator.

### 4. ✍️ AI Resume Section Improver (`/resume/improve`)
- Rewrites resume sections (Summary, Experience, Projects, Skills, Achievements) with action verbs and quantified metrics.
- Displays ATS score before/after delta and change breakdown.

### 5. 🧑‍💼 AI Resume Coach (`/resume/coach`)
- Generates style-adapted resume variations for specific target environments: **FAANG**, **Startup**, **Academic**, **Research**, and **Corporate**.

### 6. 📈 Skill Gap Analysis & Roadmap (`/skill-gap`)
- Compares resume against target roles (**AI Engineer**, **Backend**, **ML**, **Cloud**, **DevOps**).
- Generates missing skills matrix, recommended open-source projects, certifications, and a 90-day phased learning roadmap.

### 7. 🎤 Interactive AI Mock Interviewer (`/interview`)
- 22 Company Presets (FAANG, Product, Service, Finance) and 17 Tech Roles.
- Question-by-question flow with per-answer AI coaching, STAR evaluation, follow-up questions, and complete score report.

---

## 🏗️ System Architecture

```
                               ┌──────────────────────────┐
                               │    Next.js 14 Frontend   │
                               │ (App Router + Tailwind)  │
                               └─────────────┬────────────┘
                                             │ REST / SSE
                                             ▼
                               ┌──────────────────────────┐
                               │    FastAPI Backend API   │
                               │   (Async Python 3.11)    │
                               └─────────────┬────────────┘
                                             │
             ┌───────────────────────────────┼───────────────────────────────┐
             ▼                               ▼                               ▼
  ┌────────────────────┐          ┌────────────────────┐          ┌────────────────────┐
  │ SQLite / Postgres  │          │ ChromaDB / FAISS   │          │  LLM Adapter Router│
  │ (SQLAlchemy 2.0 DB)│          │ (Vector Indices)   │          │(Groq/OpenAI/Gemini)│
  └────────────────────┘          └────────────────────┘          └────────────────────┘
```

---

## 🛠️ API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/api/v1/auth/login` | `POST` | User authentication (returns JWT) |
| `/api/v1/documents/upload` | `POST` | Upload & index PDF/DOCX/TXT document with magic byte check |
| `/api/v1/documents/search` | `GET` | Semantic full-text search across documents |
| `/api/v1/chat/{session_id}/message` | `POST` | Stream RAG response with source citations (SSE) |
| `/api/v1/ats/analyze` | `POST` | ATS score analysis and before/after bullet rewrites |
| `/api/v1/resume/improve` | `POST` | AI-powered resume section improvement |
| `/api/v1/resume/jd-match` | `POST` | Job description match analysis |
| `/api/v1/resume/coach` | `POST` | Style-adapted resume variation (FAANG/Startup/Corporate) |
| `/api/v1/skill-gap/analyze` | `POST` | Skill gap analysis & 90-day learning roadmap |
| `/api/v1/interview/session` | `POST` | Start interactive mock interview session |

---

## ⚡ Performance Features
- **Query Caching**: LRU query cache for sub-2ms repeated hybrid RAG searches.
- **Magic-Byte File Security**: Verifies PDF/DOCX header signatures to reject corrupt or fake uploads.
- **Dynamic Frontend Bundling**: Dynamic imports for heavy rendering components (Mermaid, SyntaxHighlighter).

---

## 🚀 Quick Start

### 1. Backend Setup
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate  # On Windows
pip install -r requirements.txt
python -m app.main
```
Backend runs at `http://localhost:8000` (Docs at `http://localhost:8000/api/docs`).

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:3000`.

### 3. Run Unit Tests
```bash
cd backend
.venv\Scripts\python.exe -m pytest tests/ -v
```

---

## 📄 License
MIT License.
