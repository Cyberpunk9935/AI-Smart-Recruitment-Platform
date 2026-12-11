# AI Smart Recruitment & HR Automation Platform

An end-to-end, role-based enterprise recruitment and HR automation platform built with **Next.js 14**, **TypeScript**, **Tailwind CSS**, **Motion**, **Express**, **Prisma ORM**, and **Socket.IO**.

It streamlines the complete hiring lifecycle—from the scroll-animated editorial landing page, public job discovery, resume OCR/NLP parsing, candidate ATS Fit Checks, AI multi-factor screening, and proctored skill assessments (MCQs + voice answers + live coding & system design sandboxes) to Kanban pipeline orchestration, AI interview playbooks, interviewer-only rubric evaluations, offer generation with digital e-signatures, and automated new-hire onboarding.

---

## Landing Page & Scroll Experience

### Editorial Hero (`/` — Scroll-Driven 3D Sculptural Coil)
![Landing Page Hero](docs/screenshots/00-landing-hero.png)

### Platform Overview & End-to-End Lifecycle
![Landing Page Platform Overview](docs/screenshots/00b-landing-platform.png)

### Capabilities Staggered Parallax Grid
![Landing Page Capabilities Grid](docs/screenshots/00c-landing-capabilities.png)

---

## Authentication & Public Portal

### 1. Multi-Role Sign-In & Portal Switcher (`/login`)
![Login & Role Selector Portal](docs/screenshots/01-login-portal.png)

### 2. Public Careers Portal (`/careers`)
![Public Careers Portal](docs/screenshots/02-careers-portal.png)

---

## Role Workspaces (with Hexagon Video Sidebar & Profile Avatars)

### 3. Candidate Dashboard (`/dashboard/candidate`)
![Candidate Dashboard](docs/screenshots/03-candidate-dashboard.png)

### 4. Recruiter Dashboard (`/dashboard/recruiter`)
![Recruiter Dashboard](docs/screenshots/04-recruiter-dashboard.png)

### 5. HR Operations Dashboard (`/dashboard/hr`)
![HR Dashboard](docs/screenshots/05-hr-dashboard.png)

### 6. Interviewer Evaluation Console (`/dashboard/interviewer`)
![Interviewer Dashboard](docs/screenshots/06-interviewer-dashboard.png)

### 7. Administrator & Audit Console (`/dashboard/admin`)
![Admin Dashboard](docs/screenshots/07-admin-dashboard.png)

---

## Highlighted Features

### 8. Interactive Career Explorer (`/candidate/career-explorer`)
![Career Explorer](docs/screenshots/08-career-explorer.png)

### 9. Candidate ATS Fit Check & Resume Gap Coach (`/candidate/jobs`)
![ATS Fit Check & Resume Coach](docs/screenshots/09-ats-fit-check.png)

### 10. AI Interview Question Playbook & Live Scorecard (`/screening`)
![AI Interview Question Playbook](docs/screenshots/10-ai-playbook-modal.png)

### 11. Hiring Pipeline & Selection Kanban (`/pipeline`)
![Hiring Pipeline Kanban](docs/screenshots/11-pipeline-kanban.png)

### 12. Pre-Interview Skill Assessments & Qualification Gates (`/assessments`)
![Pre-Interview Skill Assessments](docs/screenshots/12-skill-assessments.png)

### 13. AI Job Description Generator & Market Salary Band Checker (`/jobs`)
![AI Job Description Generator & Salary Band Checker](docs/screenshots/13-ai-job-draft.png)

### 14. Executive Recruitment & Pipeline Analytics (`/analytics`)
![Recruitment Analytics Dashboard](docs/screenshots/14-analytics-dashboard.png)

### 15. Onboarding & IT Provisioning Workspace (`/hr/onboarding`)
![Onboarding Provisioning Console](docs/screenshots/15-onboarding-workspace.png)

---

## Core Capabilities

### Candidate Experience, Career Explorer & Self-Verification
- **4-Step Candidate Journey Progress Flow (`/dashboard/candidate`):** Guides candidates sequentially through **Profile Completion → Skill Selection & Lock → Resume Upload → AI Skill Verification Test** with animated progress feedback.
- **Skill Locking & Highlighted Tier Badges (`SkillTierBadge`):** Candidates confirm skills once before taking the 15–20 AI-generated MCQ self-test (60-minute limit) and earn an icon-highlighted quality verification badge (**Tier A**, **Tier B**, **Tier C**, or **Tier D** with `Crown`, `Award`, `Medal`, and `BadgeCheck` medallions). Skill updates and test retakes require an approved request reviewed by an Administrator.
- **Interactive Career Explorer (`/candidate/career-explorer` & Dashboard Widget):**
  - Ranks career paths using transparent skill-overlap scoring (`coreSkills` weighted higher than `preferredSkills`) with alias normalization (`JS` → `JavaScript`, `py` → `Python`, etc.), experience-level guidance, matching skills vs. skill gaps (`Why this role?`), and separate job-level requirements.
  - Two-pane interactive visual dashboard on `/candidate/career-explorer` featuring a clickable & keyboard-navigable **Skill Match Horizontal Bar Chart** (`0–100%` scale, top 5 + searchable `All career paths` selector) and a Recharts **Open Jobs by Employment Type Donut Chart** (`Full-time`, `Part-time`, `Contract`, `Internship`, plus custom types) with one-click filtering, pre-pagination counts, and URL query preservation (`returnTo`).
- **Candidate ATS Fit Check & Resume Gap Coach (`/candidate/jobs`, `GET /api/candidates/me/ats-fit/:jobId`):** Compares normalized candidate skills, resume text, bio, education, verified skill tier, and experience years against any open posting before applying—surfacing an ATS fit score (`0–99%`), matched/missing skills, gap-bridging recommendations, and a copyable tailored resume summary bullet.
- **Public Careers Portal (`/careers`):** Open job listings with department, work mode, experience level, and keyword filters plus Quick Apply resume upload.
- **Self-Service Onboarding & Offer Portal (`/offers/[token]`, `/candidate/offers`):** Formal offer review, canvas digital signature acceptance, and theme-aware onboarding document upload.

### Workspace Shell, Landing Page & Visual Craft
- **Editorial Monochrome Scroll-Animation Landing Page (`/`):** Scroll-choreographed landing experience (`ScrollLandingPage` + `SculpturalCoilCanvas`) pairing `Cormorant Garamond` serif display typography with a real-time 3D ribbed metallic coil/vortex backdrop reacting smoothly to `scrollYProgress`.
- **Hexagon Video Sidebar & Shared Backdrop (`SidebarVideoBackground` + `VideoBackground` + `BackgroundContext`):** Anchored hexagon video background inside the shared `Sidebar` (and mobile drawer) with theme-calibrated Dark charcoal and Light readable tints, paired with the root workspace video backdrop behind frosted glass cards (`.glass-welcome` / `.glass-panel`). Automatically holds still on posters during active assessments and honors `prefers-reduced-motion` while keeping `/login` and `/register` excluded.
- **Profile Pictures Across All Roles & Two-Way Profile Sync (`UserAvatar` + `ProfileAvatarUploader`):** Supports cropped `256x256` raster avatar uploads (`PNG`, `JPEG`, `WEBP`, `GIF`) for all 6 roles across `Sidebar`, `Navbar`, `/settings`, `/candidate/profile`, `/candidate/settings`, and Admin User Management, alongside automatic two-way `User` <-> `Candidate` name/phone synchronization.
- **Dark & Light Theme Persistence (`ThemeContext`) & Global Play/Pause:** Defaults to Dark mode (`recruitai_theme` persisted in `localStorage`) with header-mounted playback and theme controls (`VideoBackgroundToggle` persisted via `recruitai_bg_paused`).
- **Global Command Palette (`Ctrl+K`) & Live Socket.IO Sync:** Role-scoped quick navigation plus live debounced lookup across open jobs and candidates (`CommandPalette.tsx`), alongside Socket.IO (`metrics-update`) listeners refreshing notifications and dashboard counts in real time.

### Proctored Pre-Interview Skill Assessments (`/assessments` & `/assessment/[token]`)
- **Email Assessment Keys:** Recruiters and HR dispatch role-specific assessments via email containing an assessment access key.
- **AI Job-Role Question Generation + Live Coding & System Design Sandbox (`CodingSandboxRunner`):** Dynamically builds 18–20 tailored MCQs, 2 voice-only probes, 1 live JavaScript coding challenge (executed client-side inside an isolated `Blob` Web Worker with a `1500ms` watchdog timeout and per-case diff output), and 1 System Design architecture blueprint challenge graded safely on the server.
- **Voice-Only Questions & Live Waveform:** Supports voice-only prompts with typing disabled, Web Audio API (`AnalyserNode`) live spectrum bars, and speech transcription.
- **Mandatory Proctoring & Tab-Lock:** Requires Camera and Microphone permissions plus locked Fullscreen mode with violation tracking (`MAX_WARNINGS` auto-submission).
- **Qualification Gate (≥ 60%):** Candidates scoring at least **60%** on a completed job assessment become eligible for interview scheduling (`ScheduleFromAssessmentModal`), locking candidate and job role while assigning an Interviewer.

### AI Screening, JD Drafting, Playbooks & Evaluation Governance
- **AI Job Description Generator & Market Salary Band Checker (`/jobs`, `/hr/requisitions`, `POST /api/jobs/ai-draft`):** Generates role-tailored descriptions, responsibilities, requirements, and skills while evaluating entered compensation against currency- and seniority-adjusted market bands (`BELOW_MARKET`, `COMPETITIVE`, `ABOVE_MARKET`) with one-click band application.
- **Multi-Factor Screening & Comparison (`/screening`):** Scores candidate alignment across **Skill Match (50%)**, **Experience Alignment (30%)**, and **Keyword Relevance (20%)**, alongside a side-by-side multi-candidate comparison matrix (`CandidateComparisonModal`).
- **Resume Parsing & OCR:** Extracts candidate details and skills from PDF (with OCR fallback via `tesseract.js`), DOCX (`mammoth`), TXT, and image resumes.
- **Full-Viewport Portaled Interview Playbooks (`/screening` & `InterviewPlaybookModal`):** Interviewers and recruiters open role-tailored interview guides with expandable 1–5 scoring rubrics via a clean `document.body` portal centered above all navigation chrome.
- **Strict Interviewer-Only Evaluation & Offer Gating (`/interviews`):** Only `INTERVIEWER` accounts assigned to a session can submit evaluation scores; HR, Recruiters, Hiring Managers, and Admins are blocked (`403`) from scoring interviews, and offer generation/extension requires an evaluated interview score.

### Recruitment Pipeline, Analytics & Administration
- **Recruiter Cross-Filtering & Dossier Drawer (`/dashboard/recruiter`):** Clickable funnel stage tiles cross-filter recent applications in place, alongside a slide-over assessment dossier drawer displaying candidates against the 60% qualification gate before scheduling interviews.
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
│       ├── data/                    # Editable role catalog (`careerRolesCatalog.ts`)
│       ├── middleware/              # JWT auth, role authorization, rate limiting, Multer upload, Zod validation
│       ├── routes/                  # REST API route modules mounted under /api/*
│       ├── services/                # Business logic, Career Explorer, screening/assessment engines, email & tests
│       ├── scripts/                 # Seeding & E2E helper scripts (seed.ts, verify-flow.ts)
│       ├── validators/              # Shared Zod request schemas
│       └── websocket/               # Socket.IO real-time analytics manager
├── frontend/
│   ├── public/videos/               # Studio backdrop posters & web-optimized loops
│   └── src/
│       ├── app/                     # Next.js App Router pages (dashboards, career-explorer, careers, pipeline, screening, assessments, interviews, analytics)
│       ├── components/              # Auth forms, AppShell/Sidebar/Navbar/CommandPalette, CareerExplorerCharts/CareerRoleCard, SkillTierBadge, Modals
│       ├── config/                  # Role-specific sidebar navigation config
│       ├── context/                 # AuthContext, ThemeContext, and BackgroundContext state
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
| `/api/auth` | Registration, email verification codes, login, logout, current user, profile/avatar updates, password reset |
| `/api/candidates` | Candidate directory (scoped for interviewers), profile updates, resume parsing/upload, skill lock & retake requests, Career Explorer (`/me/career-explorer`), ATS Fit Check (`/me/ats-fit/:jobId`) |
| `/api/jobs` | Job requisition CRUD, AI JD & market salary band drafting (`/ai-draft`), status transitions, search |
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
