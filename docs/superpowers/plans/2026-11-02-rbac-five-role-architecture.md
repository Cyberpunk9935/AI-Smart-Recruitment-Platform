# Role-Based Access Control (RBAC) & 5-Role Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Recruiter AI into a secure, multi-role platform with 5 distinct user roles (Candidate, HR, Recruiter, Interviewer, Administrator), enforcing strict authentication at startup, role-based entry point redirection, role-specific dashboards, and backend independent RBAC authorization.

**Architecture:** 
- **Frontend**: Next.js App Router with an Authentication Context (`AuthContext`), route protection wrapper/guards (`ProtectedRoute`), role-based layout shells (`AppShell`), and 5 distinct role dashboards (`/dashboard/candidate`, `/dashboard/hr`, `/dashboard/recruiter`, `/dashboard/interviewer`, `/dashboard/admin`), with `/login` as the default unauthenticated entry point.
- **Backend**: Express.js with JWT authentication middleware, enhanced `authMiddleware` to attach full user details (`id`, `email`, `role`, `candidateId`), robust `requireRole` and `requirePermission` middleware, and record-level data isolation (`checkRecordAccess`).
- **Database**: SQLite (via Prisma ORM) with Task 0 schema support (`users.candidateId`, `recruiters`, `recruiter_candidate_assignments`, `recruiter_job_assignments`, `audit_logs`).

**Spec:** User pasted requirements covering authentication entry point, 5 role dashboards, role modules, backend API security, and testing criteria.

## Global Constraints
- **Authentication**: Unauthenticated requests to protected routes must be redirected to `/login` (frontend) or return 401 (backend).
- **Role Enforcement**: Frontend must hide unauthorized navigation and redirect unauthorized role visits; backend must independently validate roles/permissions and return 403 on violations.
- **Data Isolation**: Candidates can only access their own records (`candidateId`); Interviewers only assigned interviews; Recruiters/HR/Admins according to organizational scope.
- **Backward Compatibility**: Existing recruitment workflows (resume screening, matching, interview scheduling, offer management) must remain fully functional.

## Review Focus
1. **Direct URL Bypass**: Users attempting to access other roles' dashboards via direct URL manipulation must be caught by both client-side route guards and server-side `requireRole` middleware.
2. **Session Expiry & Token Validation**: Expired or forged JWT tokens must immediately invalidate the session, clear local auth state, and redirect to `/login`.
3. **Candidate Data Isolation**: Candidate A attempting to access Candidate B's application or profile via direct ID manipulation must be blocked by record-level checks (`checkRecordAccess`).
4. **Interviewer Assignment Scope**: Interviewers attempting to view or submit feedback on interviews not assigned to them must receive 403 Forbidden.
5. **Registration Privilege Escalation**: Public signups must default to `CANDIDATE` role and cannot select HR, Recruiter, Interviewer, or Administrator roles.

---

## Step-by-Step Task Breakdown

### Task 1: Backend Authentication & Middleware Enhancement
**Files:**
- Modify: `backend/src/middleware/auth.ts`
- Modify: `backend/src/middleware/authorization.ts`
- Modify: `backend/src/controllers/auth.controller.ts`
- Test: `backend/src/services/__tests__/auth.service.test.ts`

**Interfaces:**
- Consumes: Prisma client, JWT secret.
- Produces: Enhanced `authMiddleware` that queries the database for the user's current role, status, and `candidateId`, attaching them to `req.user`.

- [ ] **Step 1: Write unit tests for enhanced role-based auth middleware**
- [ ] **Step 2: Update `authMiddleware` in `backend/src/middleware/auth.ts` to attach full user context (`id`, `email`, `role`, `candidateId`, `isActive`)**
- [ ] **Step 3: Update `auth.controller.ts` login response to return user profile including role and candidateId**
- [ ] **Step 4: Run backend tests to verify passing**

---

### Task 2: Frontend Authentication Context & Route Guard
**Files:**
- Modify: `frontend/src/context/AuthContext.tsx`
- Modify: `frontend/src/app/page.tsx`
- Modify: `frontend/src/app/login/page.tsx`
- Create: `frontend/src/components/ProtectedRoute.tsx`

**Interfaces:**
- Consumes: Backend `/api/auth/me` or decoded token / login response.
- Produces: `AuthContext` with `user`, `role`, `login`, `logout`, `isAuthenticated`, and role-based redirect helper.

- [ ] **Step 1: Update `AuthContext.tsx` to manage user state, token persistence in `localStorage`, and role-based routing**
- [ ] **Step 2: Create `ProtectedRoute.tsx` wrapper component to guard routes based on required roles**
- [ ] **Step 3: Update `frontend/src/app/page.tsx` to act as the authentication root (redirecting unauthenticated users to `/login` and authenticated users to their respective role dashboard)**
- [ ] **Step 4: Update `login/page.tsx` to handle successful authentication and role-based redirection**

---

### Task 3: Five Role Dashboards & Layout Shells
**Files:**
- Create: `frontend/src/app/dashboard/candidate/page.tsx`
- Create: `frontend/src/app/dashboard/hr/page.tsx`
- Create: `frontend/src/app/dashboard/recruiter/page.tsx`
- Create: `frontend/src/app/dashboard/interviewer/page.tsx`
- Create: `frontend/src/app/dashboard/admin/page.tsx`
- Modify: `frontend/src/components/layout/Sidebar.tsx`
- Modify: `frontend/src/components/layout/Navbar.tsx`

**Interfaces:**
- Consumes: `AuthContext`, role-specific API endpoints.
- Produces: Role-tailored dashboards and navigation sidebars.

- [ ] **Step 1: Build Candidate Dashboard with application stats, upcoming interviews, job browser links**
- [ ] **Step 2: Build HR Dashboard with workforce overview, recruitment stats, recruiter/interviewer management**
- [ ] **Step 3: Build Recruiter Dashboard with active jobs, candidate pipeline, AI screening links, interview scheduling**
- [ ] **Step 4: Build Interviewer Dashboard with today's interviews, assigned schedule, feedback submission form**
- [ ] **Step 5: Build Administrator Dashboard with system metrics, user management, audit logs**
- [ ] **Step 6: Update `Sidebar.tsx` to render navigation items dynamically based on the logged-in user's role**

---

### Task 4: Backend Route Protection & API Authorization
**Files:**
- Modify: `backend/src/routes/candidate.routes.ts`
- Modify: `backend/src/routes/job.routes.ts`
- Modify: `backend/src/routes/interview.routes.ts`
- Modify: `backend/src/routes/analytics.routes.ts`
- Modify: `backend/src/routes/auth.routes.ts`

**Interfaces:**
- Consumes: `authMiddleware`, `requireRole`, `requirePermission`, `checkRecordAccess`.
- Produces: Secure API endpoints enforcing role checks and data isolation.

- [ ] **Step 1: Apply `requireRole` and `checkRecordAccess` to candidate routes**
- [ ] **Step 2: Apply `requireRole` to job and screening routes (Recruiter/HR/Admin)**
- [ ] **Step 3: Apply `requireRole` to interview routes (Interviewer for own interviews, Recruiter/HR for management)**
- [ ] **Step 4: Apply `requireRole` to analytics and admin routes (HR/Admin)**

---

### Task 5: End-to-End Testing & Verification
**Files:**
- Create: `backend/src/scripts/test-rbac-e2e.ts`
- Test: Run backend test suite (`npm test`) and frontend build (`npm run build`).

- [ ] **Step 1: Write E2E test script verifying role-based login and authorization boundaries**
- [ ] **Step 2: Execute backend tests and verify 100% pass rate**
- [ ] **Step 3: Build frontend and verify no TypeScript or bundling errors**
- [ ] **Step 4: Final verification report**
