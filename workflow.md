# 📄 Jarvis.ai — PDF Intelligence Platform
### Project Workflow & Architecture Overview

---

## 🌟 What Is This Project?

**Jarvis.ai** is a full-stack AI-powered PDF intelligence platform. Users upload PDF documents, and the system automatically:

1. **Extracts and cleans** raw text from the PDF
2. **Builds a semantic vector index** for intelligent search
3. **Generates a structured AI summary** of the entire document
4. **Auto-generates a 25-question MCQ quiz** on the document's content
5. **Enables conversational Q&A** (RAG-based chatting) with the document

It features a role-based access system (Admin / User), a dark-themed modern UI, and is built on a Python FastAPI backend + Next.js frontend.

---

## 🗂️ Project Structure

```
final-project-deep-learning/
│
├── backend/                    # Python FastAPI backend
│   ├── main.py                 # API routes & request handlers
│   ├── core.py                 # All AI/ML logic (embedding, LLM, PDF processing)
│   ├── auth.py                 # JWT authentication & password hashing
│   ├── database.py             # SQLAlchemy engine & DB session setup
│   ├── models.py               # ORM models (User, Document)
│   ├── requirements.txt        # Python dependencies
│   ├── .env                    # Environment variables (GROQ_API_KEY, DATABASE_URL)
│   └── uploads/                # Folder where uploaded PDFs are stored on disk
│
├── frontend/                   # Next.js 16 frontend (React 19, TypeScript)
│   └── src/
│       ├── app/
│       │   ├── layout.tsx          # Root layout — wraps app in AuthProvider
│       │   ├── globals.css         # Global design tokens & animations
│       │   ├── page.tsx            # Main dashboard (protected route)
│       │   ├── login/
│       │   │   └── page.tsx        # Login page → renders <AuthScreen />
│       │   └── landing/
│       │       ├── layout.tsx      # Landing layout (allows scroll)
│       │       └── page.tsx        # Public marketing/landing page
│       ├── components/
│       │   ├── AuthScreen.tsx      # Login + Signup form UI
│       │   ├── DocumentUploader.tsx# Drag-and-drop PDF upload widget
│       │   ├── ChatInterface.tsx   # Conversational chat UI component
│       │   └── SummaryPanel.tsx    # Summary viewer + Quiz renderer + Feedback
│       └── context/
│           └── AuthContext.tsx     # Global auth state (token, user, login/logout)
│
├── pdf_platform.ipynb          # Jupyter notebook (experimentation/prototyping)
└── workflow.md                 # This file
```

---

## 🏗️ Architecture Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Next.js)                        │
│  Landing Page ──► Login/Signup ──► Dashboard                     │
│                                      ├── Sidebar (Document List) │
│                                      ├── ChatInterface           │
│                                      └── SummaryPanel + Quiz     │
└───────────────────────────┬──────────────────────────────────────┘
                            │ HTTP (Axios / fetch)
                            ▼ localhost:8000
┌──────────────────────────────────────────────────────────────────┐
│                       BACKEND (FastAPI)                          │
│  main.py — API Routes                                            │
│    ├── /api/auth/signup   ─────────────────────► PostgreSQL DB   │
│    ├── /api/auth/login    ─────────────────────► PostgreSQL DB   │
│    ├── /api/upload        ──► saves PDF to disk ► Background Job │
│    ├── /api/status/{id}   ──► checks JOBS dict + DB              │
│    ├── /api/documents     ──► lists user's docs from DB          │
│    ├── /api/chat          ──► RAG pipeline in core.py            │
│    └── /api/evaluate      ──► quiz grading in core.py            │
│                                                                  │
│  core.py — AI Pipeline                                           │
│    ├── extract_pages()    ── PyMuPDF text extraction             │
│    ├── make_chunks()      ── sliding window chunking             │
│    ├── build_index()      ── SentenceTransformer + ChromaDB      │
│    ├── generate_summary() ── LLM via Groq API (map-reduce)       │
│    ├── generate_quiz()    ── LLM → structured JSON MCQs          │
│    ├── retrieve()         ── semantic similarity search          │
│    ├── llm()              ── Groq API wrapper (LLaMA 3.3 70B)    │
│    └── evaluate_quiz()    ── grading + AI study coach            │
└──────────────────────────────────────────────────────────────────┘
         │                              │
         ▼                              ▼
  PostgreSQL Database           ChromaDB (in-memory)
  (Users + Documents)         (Vector index per document)
```

---

## 🔑 Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | Next.js 16 + React 19 + TypeScript | UI Framework |
| **Styling** | TailwindCSS v4 + Custom CSS Variables | Design system |
| **Animations** | Framer Motion | UI animations & transitions |
| **Icons** | Lucide React | Icon library |
| **Markdown** | react-markdown | Rendering AI responses |
| **Backend** | FastAPI (Python) | REST API server |
| **Web Server** | Uvicorn | ASGI server for FastAPI |
| **Database** | PostgreSQL + SQLAlchemy ORM | User & document persistence |
| **Auth** | JWT (PyJWT) + bcrypt (passlib) | Secure authentication |
| **PDF Parsing** | PyMuPDF (fitz) | PDF text extraction |
| **Embeddings** | SentenceTransformers (`all-MiniLM-L6-v2`) | Text vectorization |
| **Vector DB** | ChromaDB (in-memory) | Semantic search index |
| **LLM** | Groq API — `llama-3.3-70b-versatile` | AI text generation |
| **AI Tasks** | Threading | Parallel summary + quiz generation |

---

## 👤 User Roles

| Role | Permissions |
|---|---|
| **Admin** | Upload global documents (visible to ALL users), access Admin tab in sidebar |
| **User** | Upload private documents (visible only to themselves), access global documents |

> The **first user** to register automatically becomes **Admin**. Any user with `username == "admin"` is also granted admin role.

---

## 🔐 Authentication Flow

```
1. User visits /landing  (public marketing page)
       │
       ▼
2. Clicks "Get Started" → /login  (AuthScreen component)
       │
       ├── SIGNUP:  POST /api/auth/signup
       │   └── Hashes password (bcrypt), saves User to PostgreSQL
       │
       └── LOGIN:   POST /api/auth/login
           ├── Verifies password hash
           ├── Returns JWT token (expires: 7 days)
           └── Token stored in localStorage
       │
       ▼
3. AuthContext reads token from localStorage on app load
       ├── Calls GET /api/auth/me to validate token & get user info
       ├── If valid → user state is set, dashboard loads
       └── If expired/invalid → redirects to /landing

4. All protected API calls attach:
       Authorization: Bearer <token>
```

---

## 📤 PDF Upload & Processing Pipeline

This is the **core workflow** of the platform. When a PDF is uploaded:

```
User drops / selects a PDF file
        │
        ▼
DocumentUploader.tsx
  POST /api/upload  (with Authorization Bearer token)
        │
        ▼
Backend: main.py → upload_pdf()
  1. Validates file is .pdf
  2. Generates a unique doc_id (UUID)
  3. Saves file to disk: uploads/<doc_id>.pdf
  4. Creates Document record in PostgreSQL (status = "uploaded")
  5. Spawns background task → process_pdf_logic()
  6. Returns { document_id, message } immediately
        │
        ▼  (background, async)
core.py → process_pdf_logic()
  ┌──────────────────────────────────────────────────────┐
  │  STAGE 1: Text Extraction                            │
  │  extract_pages() via PyMuPDF                         │
  │    - Opens PDF, reads each page's text               │
  │    - Applies clean_text() to fix Unicode issues,     │
  │      ligatures (fi, fl, ff), URL typos, whitespace   │
  │    - Returns list of page strings: "[Page N]\n..."   │
  └──────────────────────┬───────────────────────────────┘
                         │
  ┌──────────────────────▼───────────────────────────────┐
  │  STAGE 2: Vector Index Build                         │
  │  make_chunks() — sliding window chunking             │
  │    - Chunk size: 300 chars, overlap: 80 chars        │
  │    - Smart boundary detection (newline → period → space) │
  │                                                      │
  │  build_index() — ChromaDB collection                 │
  │    - Encodes chunks via SentenceTransformer          │
  │      (all-MiniLM-L6-v2, runs on CUDA if available)  │
  │    - Stores vectors in ChromaDB with cosine distance │
  │    - Collection name: pdf_<doc_id>                   │
  └──────────────────────┬───────────────────────────────┘
                         │
  ┌──────────────────────▼───────────────────────────────┐
  │  STAGE 3: AI Pipelines (run CONCURRENTLY via threads)│
  │                                                      │
  │  Thread 1 → generate_summary(full_text)              │
  │    Short doc (< 12,000 chars):                       │
  │      Single LLM call → structured 7-section summary  │
  │    Long doc (>= 12,000 chars):  MAP-REDUCE           │
  │      - Splits into 12,000-char chunks (up to 6)      │
  │      - Summarises each chunk individually (partial)  │
  │      - Merges all partial summaries into one final   │
  │        comprehensive summary via second LLM call     │
  │                                                      │
  │  Thread 2 → generate_quiz(full_text, num=25)         │
  │    - Sends first 6,000 chars + instructions to LLM   │
  │    - LLM generates 25 MCQ questions as JSON array    │
  │    - Each question: {question, options[4], answer,   │
  │      topic, explanation}                             │
  │    - Validates JSON; needs at least 5 valid Qs       │
  └──────────────────────┬───────────────────────────────┘
                         │
  ┌──────────────────────▼───────────────────────────────┐
  │  STAGE 4: Persist Results                            │
  │  Updates Document in PostgreSQL:                     │
  │    - status = "completed" (or "failed")              │
  │    - summary = AI-generated markdown summary         │
  │    - questions = JSON array of MCQ objects           │
  │    - error = any error message                       │
  └──────────────────────────────────────────────────────┘
```

### Frontend Polling
While processing happens in the background, the frontend polls every 2 seconds:
```
GET /api/status/<doc_id>
  → Checks in-memory JOBS dict first (live progress)
  → Falls back to PostgreSQL if server was restarted
  → Returns: { status, summary, questions, error }
  
When status === "completed":
  → Stops polling
  → Calls onScanComplete(docId, data)
  → Document appears in sidebar
  → SummaryPanel & Quiz auto-load
```

---

## 💬 Chat (RAG Pipeline)

When a user types a question in the chat interface:

```
ChatInterface.tsx
  POST /api/chat
    { document_id, question }
          │
          ▼
  main.py → chat_with_document()
          │
          ├── Checks document status is "completed"
          │
          ├── Checks if ChromaDB collection exists
          │   If NOT (e.g. server restarted):
          │   → Re-reads PDF from disk
          │   → Re-chunks and rebuilds vector index
          │
          ├── retrieve(question, doc_id, top_k=7)
          │   - Encodes question with SentenceTransformer
          │   - Queries ChromaDB for top 7 similar chunks
          │   - Returns chunks sorted by original order
          │
          ├── get_doc_text() — gets page 1 text as extra context
          │
          └── llm() call with:
              system_prompt: "Jarvis" persona — strict technical Q&A only
                - Refuses page count / TOC / document structure questions
              user_prompt: Context (page1 + retrieved chunks) + User Question
              max_tokens: 800, temperature: 0.3
                │
                ▼
          Returns { answer: "..." }
          Rendered as Markdown in ChatInterface
```

---

## 🧠 Quiz & Evaluation Flow

### Taking the Quiz
```
SummaryPanel.tsx → Quiz Tab
  - Displays all 25 MCQ questions (from analysisData.questions)
  - Each question shows: topic tag, question text, 4 radio options
  - User selects answers (stored in local state)
  - "Check Answers & Get Feedback" button activates when all answered
```

### Submitting the Quiz
```
POST /api/evaluate
  { document_id, user_answers: ["A", "B", "C", ...] }
          │
          ▼
  core.py → evaluate_quiz()
          │
          ├── Compares each user answer to correct answer (case-insensitive)
          ├── Tracks per-topic stats:
          │   strong_topics  (≥ 70% correct in that topic)
          │   weak_topics    (< 50% correct in that topic)
          │   ok_topics      (50-69% correct)
          │
          ├── Calculates score percentage
          │
          └── If weak_topics exist:
              LLM generates 3-5 actionable study suggestions
              referencing actual document content
          │
          ▼
Returns:
  { score, correct, total, results[], topic_map,
    strong_topics[], weak_topics[], ok_topics[], suggestions }
```

### Feedback Display
- **Score card** — large percentage display (green ≥70%, yellow <70%)
- **Topic performance grid** — strong topics (green) vs weak topics (red)
- **AI Study Coach** — personalized improvement suggestions
- **Answer review list** — every question with correct/wrong indicator and explanation
- **Retake Quiz** button — resets answers and feedback

---

## 📋 API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/` | No | Health check |
| POST | `/api/auth/signup` | No | Register a new user |
| POST | `/api/auth/login` | No | Login, receive JWT token |
| GET | `/api/auth/me` | Yes | Get current user info |
| POST | `/api/upload` | Yes | Upload PDF, start processing |
| GET | `/api/documents` | Yes | List accessible documents |
| GET | `/api/status/{doc_id}` | No | Get processing status + data |
| POST | `/api/chat` | No | Ask a question about a document |
| POST | `/api/evaluate` | No | Submit quiz answers for grading |

---

## 🗄️ Database Schema

### `users` table
| Column | Type | Description |
|---|---|---|
| `id` | Integer (PK) | Auto-increment ID |
| `username` | String (unique) | Login username |
| `password_hash` | String | bcrypt hashed password |
| `role` | String | `"admin"` or `"user"` |

### `documents` table
| Column | Type | Description |
|---|---|---|
| `id` | Integer (PK) | Auto-increment ID |
| `doc_id` | String (unique) | UUID — also the filename in uploads/ |
| `filename` | String | Original uploaded filename |
| `file_path` | String | Path to PDF on disk |
| `is_global` | Boolean | If True, visible to all users |
| `status` | String | `uploaded` → `processing` → `completed` / `failed` |
| `summary` | Text | AI-generated markdown summary |
| `questions` | JSON | Array of MCQ question objects |
| `error` | Text | Error message if processing failed |
| `uploader_id` | Integer (FK) | References `users.id` |

---

## 🖥️ Frontend Pages & Routing

| Route | Component | Access | Description |
|---|---|---|---|
| `/landing` | `landing/page.tsx` | Public | Marketing landing page with features showcase |
| `/login` | `AuthScreen.tsx` | Public | Login + signup form |
| `/` | `page.tsx` | Protected | Main dashboard — sidebar, chat, summary panel |

### Redirect Logic
- If **no token** in localStorage → landing page
- If **token exists but invalid/expired** → `/landing`
- If **token valid** → dashboard `/`
- Dashboard itself → redirects to `/login` if no user after loading

---

## 🎨 Design System

The UI uses a **dark mode** design system defined in `globals.css` via CSS custom properties:

| Token | Value | Usage |
|---|---|---|
| `--color-bg` | `#0f0f0f` | Page background |
| `--color-surface` | `#1a1a1a` | Card/panel backgrounds |
| `--color-surface-raised` | `#2a2a2a` | Elevated elements |
| `--color-border` | `rgba(255,255,255,0.08)` | Subtle dividers |
| `--color-accent` | `#10b981` (emerald green) | Primary interactive color |
| `--color-text-primary` | `#ececec` | Main text |
| `--color-text-muted` | `#6b6b6b` | Hints and placeholders |
| `--color-success` | `#22c55e` | Correct answers, success states |
| `--color-danger` | `#ef4444` | Errors, wrong answers |

**Fonts**: Inter (body), Space Grotesk (headings), JetBrains Mono (code)

**Animations**: Framer Motion for page transitions, panel slide-in/out, button hover effects, loading spinners, and message entrance animations.

---

## ⚙️ How to Run the Project

### 1. Backend Setup

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Set environment variables in .env
# GROQ_API_KEY=your_groq_api_key_here
# DATABASE_URL=postgresql://user:password@localhost:5432/your_db

# Create the database (PostgreSQL must be running)
# Tables are auto-created on first run via SQLAlchemy

# Start the server
uvicorn main:app --reload --port 8000
```

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
# Runs at http://localhost:3000
```

### 3. Access the App
- Open **http://localhost:3000/landing** in the browser
- Register (first user = admin automatically)
- Upload a PDF and explore!

---

## 🔄 End-to-End User Journey

```
1. Open http://localhost:3000
         │ (no token) → redirects to /landing
         ▼
2. Landing Page — sees feature highlights, clicks "Get Started"
         │
         ▼
3. Login/Signup Page (/login)
   → Registers or logs in
   → JWT token saved to localStorage
         │
         ▼
4. Main Dashboard (/)
   → Sidebar shows Global Documents and My Documents
   → If admin: also sees "Admin" tab with global uploader
         │
         ▼
5. Upload a PDF
   → Drag-and-drop or click to select file
   → "Uploading..." → "Analyzing document..." → "Ready"
   → Document appears in sidebar
         │
         ▼
6. Select the document from sidebar
   → Chat interface activates (centre panel)
   → "Summary & Quiz" panel slides open (right panel)
         │
         ├─ Summary Tab: Read AI-generated structured markdown summary
         │
         ├─ Quiz Tab: Answer 25 MCQ questions on the document
         │   → Submit → View score, topic breakdown, AI coaching
         │   → Retake if desired
         │
         └─ Chat: Ask any technical question about the document
              → RAG retrieves relevant chunks
              → LLM generates grounded answer
              → Streamed back as formatted markdown
```

---

## ⚠️ Key Design Decisions & Notes

1. **ChromaDB is in-memory**: Vector indexes are lost on server restart. The `/api/chat` endpoint automatically rebuilds the index from the PDF on disk if the collection is missing.

2. **Parallel AI processing**: Summary and quiz generation run concurrently using Python `threading` to reduce total wait time after PDF upload.

3. **Map-Reduce Summarization**: For long documents (>12,000 chars), the system summarises in sections then merges — avoids LLM context length limits.

4. **Strict RAG chat**: The Jarvis AI persona is configured to refuse non-technical questions (page counts, TOC, document structure) and answer only from the retrieved context.

5. **Document visibility**:
   - Admin uploads → `is_global = True` → all users see it
   - User uploads → `is_global = False` → only that user sees it

6. **Job tracking**: The in-memory `JOBS` dict provides real-time status during processing. Results are also persisted to PostgreSQL so they survive server restarts.

7. **GPU support**: `SentenceTransformer` embeddings automatically use CUDA if a GPU is available, falling back to CPU.
```
