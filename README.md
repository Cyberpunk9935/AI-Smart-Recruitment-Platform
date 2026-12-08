# AI Smart Recruitment & HR Automation Platform

An end-to-end, role-based enterprise recruitment and HR automation platform built with **Next.js 14**, **TypeScript**, **Tailwind CSS**, **Motion**, **Express**, **Prisma ORM**, and **Socket.IO**.

It streamlines the complete hiring lifecycle—from public job discovery, resume OCR/NLP parsing, AI multi-factor candidate screening, proctored AI skill assessments (MCQs + voice answers), and Kanban pipeline orchestration to interviewer-only rubric evaluations, offer generation with digital e-signatures, and automated new-hire onboarding.

---

## Dashboard & Portal Screenshots

### 1. Multi-Role Sign-In & Portal Switcher
![Login & Role Selector Portal](docs/screenshots/01-login-portal.png)

### 2. Public Careers Portal
![Public Careers Portal](docs/screenshots/02-careers-portal.png)

### 3. Recruiter Overview Dashboard
![Recruiter Dashboard](docs/screenshots/03-recruiter-dashboard.png)

### 4. Hiring Pipeline & Selection (Kanban Board)
![Hiring Pipeline Kanban](docs/screenshots/04-pipeline-kanban.png)

### 5. AI Resume Screening & Multi-Factor Match Engine
![AI Screening Engine](docs/screenshots/05-ai-screening.png)

### 6. Pre-Interview Skill Assessments & Qualification Gates
![Pre-Interview Skill Assessments](docs/screenshots/06-skill-assessments.png)

### 7. Executive Recruitment & Pipeline Analytics
![Recruitment Analytics Dashboard](docs/screenshots/07-analytics-dashboard.png)

### 8. Candidate Pool & Tier Badges
![Candidate Pool Management](docs/screenshots/08-candidate-management.png)

### 9. Interview Lifecycle, Playbooks & Offer Gating
![Interview Lifecycle Console](docs/screenshots/09-interviews-console.png)

### 10. Onboarding & IT Provisioning Workspace
![Onboarding Provisioning Console](docs/screenshots/10-onboarding-workspace.png)

---

## Core Capabilities

### Candidate Experience & Self-Verification
- **4-Step Candidate Journey Progress Flow (`/dashboard/candidate`):** Guides candidates sequentially through **Profile Completion → Skill Selection & Lock → Resume Upload → AI Skill Verification Test** with animated progress feedback.
- **Skill Locking & Admin Retake Requests:** Candidates confirm skills once before taking the 15–20 AI-generated MCQ self-test (60-minute limit) and earn a quality verification badge (**Tier A**, **Tier B**, **Tier C**, or **Tier D**). Skill updates and test retakes require an approved request reviewed by an Administrator.
- **Public Careers Portal (`/careers`):** Open job listings with department, work mode, experience level, and keyword filters plus Quick Apply resume upload.
- **Self-Service Onboarding & Offer Portal (`/offers/[token]`, `/candidate/offers`):** Formal offer review, canvas digital signature acceptance, and dark-themed onboarding document upload.

### Proctored Pre-Interview Skill Assessments (`/assessments` & `/assessment/[token]`)
- **Email Assessment Keys:** Recruiters and HR dispatch role-specific assessments via email containing an assessment access key.
- **AI Job-Role Question Generation:** Dynamically builds 18–20 MCQs per candidate tailored to the target job requisition's skills so candidates do not receive identical question sets.
- **Voice-Only Questions & Live Waveform:** Supports voice-only prompts with typing disabled, Web Audio API (`AnalyserNode`) live spectrum bars, and speech transcription.
- **Mandatory Proctoring & Tab-Lock:** Requires Camera and Microphone permissions plus locked Fullscreen mode with violation tracking (`MAX_WARNINGS` auto-submission).
- **Qualification Gate (≥ 60%):** Candidates scoring at least **60%** on a completed job assessment become eligible for interview scheduling (`ScheduleFromAssessmentModal`), locking candidate and job role while assigning an Interviewer.

### AI Screening, Playbooks & Evaluation Governance
- **Multi-Factor Screening & Comparison (`/screening`):** Scores candidate alignment across **Skill Match (50%)**, **Experience Alignment (30%)**, and **Keyword Relevance (20%)**, alongside a side-by-side multi-candidate comparison matrix (`CandidateComparisonModal`).
- **Resume Parsing & OCR:** Extracts candidate details and skills from PDF (with OCR fallback via `tesseract.js`), DOCX (`mammoth`), TXT, and image resumes.
- **Interviewer Playbooks (`/screening` & `InterviewPlaybookModal`):** Interviewers receive scoped access to assigned candidates for resume screening, comparison, and AI-generated interview guides with expandable 1–5 scoring rubrics.
- **Strict Interviewer-Only Evaluation & Offer Gating (`/interviews`):** Only `INTERVIEWER` accounts assigned to a session can submit evaluation scores; HR, Recruiters, Hiring Managers, and Admins are blocked (`403`) from scoring interviews, and offer generation/extension requires an evaluated interview score.

### Recruitment Pipeline, Analytics & Administration
- **Interactive Kanban Pipeline (`/pipeline`):** Drag-and-drop stage transitions across `Applied → AI Screening → Interviewing → Offer Stage → Hired → Archived` with SLA bottleneck & overdue scorecard scanning.
- **Real-Time Analytics (`/analytics`):** Role-scoped Prisma analytics with Recharts visualizations plus CSV, PDF, and JSON exports.
- **HR & Admin Governance (`/dashboard/hr`, `/dashboard/admin`, `/hr/compliance`, `/hr/onboarding`):** Role approval queues, staff invitation codes, audit logs, compliance exports, and automated 9-step onboarding checklists.

---

## Role-Based Access Control (RBAC)

| Role | Primary Workspace | Key Responsibilities |
| :--- | :--- | :--- |
| `CANDIDATE` | `/dashboard/candidate` | Complete profile, lock skills, take skill verification & proctored assessments, apply to jobs, sign offers, upload onboarding docs |
| `RECRUITER` | `/dashboard/recruiter` | Post jobs, run AI screening & comparison matrices, dispatch pre-interview assessments, advance Kanban stages, extend offers |
| `HR` | `/dashboard/hr` | Oversee talent operations, manage onboarding & compliance logs, schedule eligible interviews, generate offers |
| `HIRING_MANAGER` | `/dashboard/hr` | Review requisition pipeline, shortlisted candidates, and interview readiness |
| `INTERVIEWER` | `/dashboard/interviewer` | Access assigned candidate briefs & AI Playbooks, conduct interviews, and submit authoritative rubric evaluations |
| `ADMIN` | `/dashboard/admin` | Approve staff access requests, issue role invitations, review skill-update/retake requests, inspect audit logs & system settings |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 14.2 (`App Router`), React 18.3, TypeScript, Tailwind CSS 3.4, `motion` (`motion/react`), Recharts, Lucide React, Socket.IO Client |
| **Backend** | Node.js, Express 4.18, TypeScript, Zod validation, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, Socket.IO |
| **Database & ORM** | Prisma ORM (`backend/prisma/schema.prisma`) with SQLite (local dev) or PostgreSQL & Redis (via `docker-compose.yml`) |
| **Document & Email** | `pdf-parse`, `mammoth`, `tesseract.js`, `multer`, Nodemailer / Brevo transactional email support |
| **Testing** | Jest (`ts-jest`), Supertest (`backend/src/**/__tests__/*.test.ts`) |

---

## Project Structure

```text
AI Smart Recruitment/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma            # Users, Candidates, Jobs, Applications, Screenings, Interviews, Assessments, Offers, Onboarding
│   └── src/
│       ├── config/                  # Environment config & Prisma client
│       ├── controllers/             # Express controllers & RBAC/regression tests
│       ├── middleware/              # JWT auth, role authorization, rate limiting, Multer upload, Zod validation
│       ├── routes/                  # REST API route modules mounted under /api/*
│       ├── services/                # Business logic, AI screening/assessment engines, email, SLA scheduler & tests
│       ├── scripts/                 # Seeding & E2E helper scripts (seed.ts, verify-flow.ts)
│       ├── validators/              # Shared Zod request schemas
│       └── websocket/               # Socket.IO real-time analytics manager
├── frontend/
│   ├── public/videos/               # Studio backdrop poster & web-optimized loop
│   └── src/
│       ├── app/                     # Next.js App Router pages (dashboards, careers, pipeline, screening, assessments, interviews, analytics)
│       ├── components/              # Auth forms, AppShell/Sidebar/Navbar, Modals, VoiceAnswerRecorder, SkillTierBadge, MotionPrimitives
│       ├── config/                  # Role-specific sidebar navigation config
│       ├── context/                 # AuthContext session state
│       └── lib/                     # Typed API client, formatters, skills catalog, RFC/phone validators
├── docs/screenshots/                # Captured 1440x900 workspace screenshots
├── docker-compose.yml               # PostgreSQL, Redis, and MinIO local services
├── package.json                     # Workspace scripts (dev, build, test, lint, db:migrate, db:seed)
└── README.md
```

---

## Backend API Modules (`backend/src/index.ts`)

| Mount Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Service health check |
| `/api/auth` | Registration, email verification codes, login, logout, current user, password reset |
| `/api/candidates` | Candidate directory (scoped for interviewers), profile updates, resume parsing/upload, skill lock & retake requests |
| `/api/jobs` | Job requisition CRUD, status transitions, search |
| `/api/applications` | Job applications, pipeline stage updates, pre-interview eligibility mapping |
| `/api/assessments` | Candidate self skill test, AI job-role pre-interview assessment dispatch, key lookup, proctored submission |
| `/api/screening` | Single-candidate screening, batch screening, multi-candidate comparison matrix (with interviewer candidate isolation) |
| `/api/interviews` | Eligible interview scheduling, available interviewers lookup, AI playbook generation, interviewer-only feedback |
| `/api/offers` | Compensation recommendations, offer letter generation, portal token review, digital signature acceptance |
| `/api/onboarding` | Automated 9-step provisioning checklist, task status updates, mentor assignment, onboarding documents |
| `/api/analytics` | Executive, recruiter, HR, candidate, and interviewer metrics + CSV/PDF/JSON exports |
| `/api/admin` | Account approval queue, staff role invitations, skill update approvals, compliance & audit logs |
| `/api/communications` | Email templates & candidate communication history |
| `/api/notifications` | User notification center & read state |
| `/api/public` | Unauthenticated `/careers` job listings and Quick Apply endpoint |

---

## Getting Started

### Prerequisites
- **Node.js 18+** and **npm**
- Optional: **Docker & Docker Compose** (if running PostgreSQL, Redis, and MinIO via `docker-compose.yml` instead of local SQLite)

### 1. Install Dependencies
```bash
npm install
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment
Copy the example environment file and configure your variables (`DATABASE_URL`, `JWT_SECRET`, `NEXT_PUBLIC_API_URL`, and optional email/AI provider keys):
```bash
cp .env.example backend/.env
```
Ensure `frontend/.env.local` points to your backend API (defaults to `http://localhost:3001/api`).

### 3. Prepare Database & Demo Seed
```bash
cd backend
npx prisma generate
npx prisma db push
npm run db:seed
```
> The default seed script (`backend/src/scripts/seed.ts`) creates sample jobs, candidates, applications, screenings, interviews, and a seeded recruiter account (`demo@recruiter.ai` / `demo123`) for local evaluation.

### 4. Run Development Servers
From the repository root:
```bash
npm run dev
```
Or separately:
- **Backend API:** `cd backend && npm run dev` (`http://localhost:3001`)
- **Frontend App:** `cd frontend && npm run dev` (`http://localhost:3000`)

---

## Verification & Testing

Run backend typecheck and Jest test suite:
```bash
cd backend
npx tsc --noEmit
npm test
```

Run frontend typecheck:
```bash
cd frontend
npx tsc --noEmit
```
