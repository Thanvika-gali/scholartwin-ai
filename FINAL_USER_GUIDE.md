# AI ScholarTwin — Master User Guide & Operational Manual

**Platform:** AI ScholarTwin (Intelligent Academic Twin & Engineering Mentor)  
**Version:** 1.0.0 (Production Release)  
**Target Audience:** Students, Engineering Faculty, Evaluators & System Administrators  
**Project Path:** `E:\projects\scholartwin-ai`  

---

## 1. Introduction & Overview

**AI ScholarTwin** is an advanced academic productivity, skill mastery, and career readiness platform designed specifically for computer science and engineering students. It combines:
- A smart, hierarchical **Knowledge Hub** with native PDF/DOCX parsing, OCR, and semantic chunking.
- A **DSA Tracker** with SuperMemo-2 (SM-2) spaced repetition and algorithmic pattern diagnostics.
- A **Career & Resume Intelligence Hub** with ATS scoring, target role readiness matrices, and real-time job description matching.
- A **Personalized Learning & Revision Engine** offering 12-week roadmaps, daily availability-capped study planners, server-side graded assessments, and gap radar analytics.
- An **AI Twin & Memory Center** powered by Google Gemini 2.5 Flash on the backend, featuring grounded four-tier context, secret redaction, privacy controls, and academic textbook citations.

---

## 2. Quick-Start Guide (Running the Platform)

### Prerequisites
- **Java 17+** (OpenJDK / Eclipse Temurin recommended).
- **Node.js 18+** & **npm**.
- **MySQL 8.0+** running on `localhost:3306` with database `ai_scholartwin`.
- *(Optional)* **Tesseract OCR 5.x** on Windows PATH for scanned image OCR.
- *(Optional)* **Docker & Docker Compose** for containerized deployment.

### Running Backend (Spring Boot 3.4.3)
```powershell
cd E:\projects\scholartwin-ai\backend
.\mvnw.cmd spring-boot:run
```
The backend starts on port **8080** (`http://localhost:8080`).  
Health probe: `http://localhost:8080/api/health`

### Running Frontend (React 19 + Vite + Tailwind v4)
```powershell
cd E:\projects\scholartwin-ai\frontend
npm run dev
```
The frontend starts on port **5173** (`http://localhost:5173`).

### Containerized Deployment (Docker Compose)
```powershell
cd E:\projects\scholartwin-ai
docker compose up -d --build
```
Nginx reverse proxy serves the entire platform on port **80** (`http://localhost`).

---

## 3. End-to-End Feature Guide

### 3.1 Authentication & Profile Management
1. **Register:** Navigate to `/register`. Provide your full name, university email, and a secure password.
2. **Login:** Log in at `/login`. The system issues a secure JWT Bearer token stored in browser session storage.
3. **Profile & Settings:** Click your avatar or navigate to `/profile`:
   - Edit your academic bio and display name.
   - Change your password (requires your current password).
   - Toggle dark/light theme (saved in `localStorage`).

---

### 3.2 Dashboard
- **Overview Metrics:** Instantly see total documents uploaded, notes in the vault, DSA problems solved, and cards due today for spaced revision.
- **Quick Action Bar:** One-click shortcuts to upload a PDF/DOCX, log a solved LeetCode problem, start today's study plan, or chat with your AI Twin.
- **Recent Activity Feed:** Displays recent document processing jobs, quiz completions, and newly earned badges.

---

### 3.3 Smart Knowledge Hub 2.0
- **Document Ingestion (PDF / DOCX up to 100MB):**
  - Click **Upload Document**. Drop in textbooks, lecture slides, or papers.
  - The system computes a **SHA-256 file hash** to prevent duplicate uploads.
  - Text is extracted via Apache PDFBox (PDF) or Apache POI (DOCX). Scanned documents trigger Tesseract OCR.
  - Text is semantically chunked into 1000-character segments with 150-character overlap.
- **Inspect & View Chunks:**
  - Click any document card to open the **Document Viewer Modal**.
  - Read extracted plain text or inspect chunk-by-chunk boundaries with page numbers.
- **Hierarchical Folders:**
  - Create custom folders (e.g., `Computer Science -> Operating Systems`).
  - Move documents and notes into folders. Deleting a folder safely moves items to root without deleting them.
- **Smart Inbox Triage Banner:**
  - When uncategorized items exist, an inbox banner appears prompting you to triage them.
- **Auto-Organize Rule Engine:**
  - Define rules (e.g., "If title contains 'Lab', move to 'Coursework/Labs'"). Click **Run Auto-Organize** to sort your library automatically.

---

### 3.4 DSA & Coding Mastery Tracker
- **Log Problems:**
  - Track problems from LeetCode, Codeforces, HackerRank, GeeksforGeeks, etc.
  - Tag problems with algorithmic patterns (e.g., *Sliding Window*, *Two Pointers*, *Dynamic Programming*).
- **Log Attempts & Code Solutions:**
  - Record code snippets, runtime complexity, time spent (in minutes), and notes.
  - Mark status as `SOLVED`, `ATTEMPTED`, or `REVISITING`.
- **SuperMemo-2 (SM-2) Spaced Revision:**
  - Schedule spaced revision for difficult problems.
  - Review problems and rate your recall quality from 0 (complete blackout) to 5 (instant optimal recall).
  - The SM-2 algorithm dynamically calculates the next review interval.
  - Every DSA revision automatically mirrors into the **Personalized Learning Spaced Revision Queue**!

---

### 3.5 Career Readiness & Resume Intelligence
- **Upload Resume (PDF / DOCX up to 20MB):**
  - Drop in your resume. The extraction engine parses contact info, summary, education, experience, and technical skills.
  - Set a resume as your **Primary Resume** for benchmark comparisons.
- **Objective ATS Scoring (0–100):**
  - Evaluates action verbs, quantifiable metrics, section structure, and skill density.
  - Offers actionable suggestions to boost your score.
- **Target Role Readiness:**
  - Select target roles (e.g., *Distributed Systems Engineer*, *Full Stack Engineer*).
  - Compares your skills against industry benchmarks and highlights missing high-priority skills.
- **Job Description Matcher:**
  - Paste any job posting.
  - The matcher performs exact and semantic matching, returning a mathematically balanced match percentage (75% required / 25% preferred, or 100% on available skills).
- **Career Action Plan:**
  - Generate, track, and complete career goals (e.g., "Implement Raft consensus project", "Complete AWS Cloud Practitioner certification").

---

### 3.6 Personalized Learning & Revision Engine
- **Learning Profile Setup:**
  - Set your learning pace, preferred format (textual, code-first, visual), target role, and weekly study hours.
- **12-Week Adaptive Roadmap:**
  - Generates a structured 4-phase engineering roadmap:
    1. *Foundations & Core Primitives*
    2. *Core Engineering & Algorithmic Patterns*
    3. *Advanced System Architecture & Distributed Concepts*
    4. *Production Readiness & Capstone Engineering*
  - Mark tasks complete; the system dynamically advances phase progress.
- **Daily Study Planner (Availability Capped):**
  - Enforces your daily time budget (e.g., 2.5 hours/day) so you never burn out.
  - Balances new roadmap topics with due active-recall cards.
- **Assessments & Server-Side Grading:**
  - Generate diagnostic topic quizzes. Answer choices are randomized and keys are withheld.
  - Grading runs on the backend; scores diagnose specific weak concepts.
- **Learning Gap Radar:**
  - A multi-axis radar chart mapping topic mastery (0–100%), clearly separating unassessed topics from confirmed weak areas.

---

### 3.7 AI Insights, Memory Center & AI Twin Chat
- **Activity Memory Extraction:**
  - Automatically converts learning milestones, weak quiz topics, and career goals into grounded memory items.
- **Layered Secret Redaction:**
  - Strips API keys, passwords, and tokens (`[REDACTED_SECRET]`) automatically before saving memories.
- **Privacy Controls:**
  - Toggle auto-extraction on/off.
  - Enable or disable specific memory categories (`TECHNICAL`, `CAREER`, `LEARNING`, `PREFERENCE`).
- **Evidence-Backed Insights & Recommendations:**
  - Generates actionable advice directly tied to your database records (e.g., "Review Raft leader election flashcards due today").
- **Composite Academic Index:**
  - Computes a comprehensive academic health score: **35% Revision Mastery + 35% DSA Problem Solving + 30% Career Readiness**.
- **Conversational AI Twin:**
  - Ask questions: "What are my weak areas?", "Explain Paxos algorithm", or "What should I study today?".
  - Grounds answers in:
    1. Stored Student Memories.
    2. Knowledge Vault Notes.
    3. **Academic Textbook & Document Chunks (RAG)**.
    4. Student Profile & Target Role.
  - Outputs clickable document citations showing textbook title, page numbers, and exact excerpts.
  - When Gemini is offline or unconfigured, the platform seamlessly uses its verified local rule-based academic engine with zero hallucinations.

---

## 4. Final-Year Demonstration Script (Step-by-Step for Presentation)

Follow this 5-minute flow for academic project evaluations:

1. **Dashboard & Auth (1 min):**
   - Log in with student credentials.
   - Point out real-time aggregates and dark/light mode toggle.
2. **Knowledge Hub & RAG Extraction (1 min):**
   - Open Knowledge Hub. Show folder hierarchy and Smart Inbox triage.
   - Open a pre-uploaded textbook (e.g., *Distributed Systems Principles*). Show extracted text and chunk boundaries.
3. **DSA Tracker & SM-2 Spaced Repetition (1 min):**
   - Navigate to DSA Tracker.
   - Show topic mastery charts and code solution log.
   - Complete a due spaced revision card, rate it 4 (Good), and show how the interval recalculates.
4. **Career Hub & Job Description Matcher (1 min):**
   - Show uploaded resume ATS score (85/100) and extracted skills inventory.
   - Open Job Description Matcher, paste a Software Engineer JD, and run analysis to show exact matches and skill gap breakdown.
5. **AI Twin & Grounded Memory (1 min):**
   - Open AI Twin Chat.
   - Ask: *"What are my diagnosed weak areas?"* -> Watch AI Twin answer using stored memories.
   - Ask: *"Explain Paxos consensus from my documents"* -> Watch AI Twin ground the answer in the uploaded textbook and cite exact pages.

---

## 5. Frequently Asked Questions (FAQ)

**Q: Where is my data stored?**  
**A:** All relational records, documents, chunks, DSA attempts, and memories are stored in MySQL 8 database `ai_scholartwin` on `localhost:3306`. Uploaded document files are stored in `backend/uploads/documents`.

**Q: Does the AI Twin work if I don't have a Google Gemini API key?**  
**A:** Yes! When `GEMINI_API_KEY` is not provided, the platform automatically switches to its deterministic, rule-based academic engine. It inspects your actual database memories and document chunks to generate factually grounded, hallucination-free responses.

**Q: Can I upload large textbooks?**  
**A:** Yes, the backend supports files up to 100MB with up to 200 pages. Memory-bounded streaming prevents out-of-memory errors.

**Q: Are my personal memories private?**  
**A:** Absolutely. Each memory belongs strictly to your authenticated user account. You can pause auto-extraction or delete any memory at any time in the Memory Center.
