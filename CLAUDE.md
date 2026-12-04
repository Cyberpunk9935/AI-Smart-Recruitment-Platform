# AI Smart Recruitment - Project Instructions

## Overview
AI Smart Recruitment is an enterprise-grade HR automation and recruitment platform featuring AI-powered resume screening, multi-factor candidate matching, interview scheduling, visual Kanban hiring pipelines, and analytics dashboards.

## Technology Stack
- **Frontend**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Lucide React icons
- **Backend**: Node.js, Express, TypeScript, Prisma ORM, PostgreSQL (via Docker)
- **AI/ML Engine**: Multi-factor candidate matching (skills weighting 50%, experience weighting 30%, keyword density 20%), automated screening and qualification

## Development Commands
- **Frontend Dev Server**: `npm run dev` (inside `frontend/`, runs on port `3000`)
- **Backend Dev Server**: `npm run dev` (inside `backend/`, runs on port `3001`)
- **Database**: PostgreSQL on port `5432` via Docker Compose (`docker compose up -d postgres`)
- **Prisma Migrations**: `npx prisma migrate dev` (inside `backend/`)

---

## gstack

For all web browsing and browser automation, always use the `/browse` skill from gstack. Never use `mcp__claude-in-chrome__*` tools.

### Available gstack Skills
- `/office-hours` — YC Office Hours (fundraising, product strategy, pitch critique)
- `/plan-ceo-review` — CEO/founder-mode plan review
- `/plan-eng-review` — Eng manager-mode architecture & technical review
- `/plan-design-review` — Designer's eye plan review for UI/UX
- `/design-consultation` — Design consultation & design system generation
- `/design-shotgun` — Generate and compare multiple design variants
- `/design-html` — Production-quality HTML/CSS design finalization
- `/review` — Pre-landing PR review
- `/deslop-shared-libs` — Refactoring & shared library extraction
- `/ship` — Ship workflow (test, review, version bump, PR creation)
- `/land-and-deploy` — Land and deploy workflow
- `/canary` — Post-deploy canary monitoring
- `/benchmark` — Performance regression testing
- `/browse` — Headless browser driving and inspection
- `/connect-chrome` — Launch GStack Browser with AI sidebar extension
- `/qa` — Interactive web application QA testing & bug fixing
- `/qa-only` — Report-only QA testing
- `/design-review` — Visual design consistency & UI quality review
- `/scrape` — Scrape web pages through real browser sessions
- `/setup-browser-cookies` — Import browser cookies for authenticated scraping
- `/setup-deploy` — Configure deployment settings
- `/setup-gbrain` — Set up gbrain vector database and MCP
- `/retro` — Weekly engineering retrospective
- `/investigate` — Systematic debugging and root cause investigation
- `/document-release` — Post-ship documentation updates
- `/document-generate` — Feature and module documentation generator
- `/codex` — OpenAI Codex CLI wrapper
- `/cso` — Security audit and vulnerability detection
- `/autoplan` — Multi-dimension auto-review pipeline (CEO, design, eng, DX)
- `/plan-devex-review` — Developer experience plan review
- `/devex-review` — Developer experience live audit
- `/careful` — Destructive command safety guardrails
- `/freeze` — Directory-scoped edit boundary
- `/guard` — Safety guardrails and directory-scoped editing
- `/unfreeze` — Clear edit boundary restrictions
- `/gstack-upgrade` — Upgrade gstack to latest upstream release
- `/learn` — Capture and manage project learnings

---

## UI/UX Pro Max

AI-powered design intelligence system providing 79 UI styles, 192 color palettes, 74 font pairings, 119 UX guidelines, and 25 chart types across 22 tech stacks.

### Available Skills:
- `/ui-ux-pro-max` — UI/UX design intelligence for web, mobile, and desktop (styles, palettes, typography, UX rules)
- `/ui-styling` — UI component styling with Tailwind CSS & shadcn/ui
- `/design-system` — Token architecture, component specs, and CSS variables
- `/design` — Comprehensive design skill for brand identity, tokens, and UI
- `/slides` — HTML presentation generator with Chart.js
- `/banner-design` — Multi-platform banner and creative asset generator
- `/brand` — Brand voice, visual identity, and messaging frameworks


omniroute run claude   --model ai