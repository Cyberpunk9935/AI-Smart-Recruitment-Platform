# Phase 2 Final Revised: Backend Authorization with Strict Data Isolation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement strict role-based access control (RBAC) for all five roles with explicit data isolation, secure token invalidation, database-backed permissions, and comprehensive security testing—while preserving all existing recruitment data and functionality.

**Architecture:** Authorization enforces **four defensive layers**: (1) **Authentication** — JWT validation with role included; (2) **Token invalidation** — detect stale tokens when user role changes or account deactivates; (3) **Role-based endpoint access** — `requireRole()` middleware validates role before execution; (4) **Record-level data isolation** — queries filter by actual database relationships (User-Candidate relation, Recruiter assignments, Interviewer assignments). All access violations return appropriate HTTP status (401 for auth failures, 403 for existing records user cannot access, 404 for nonexistent records). Permission source is **database-backed only** (Permission/RolePermission tables) with fail-closed behavior if queries fail. All security events logged to persistent audit table.

**Tech Stack:** Express.js, TypeScript, Prisma ORM (SQLite), JWT with role + version field, Zod validation, Jest/Supertest.

**Spec:** RBAC specification with five separate roles; Phase 1 created Permission and RolePermission tables; authorization middleware exists at `backend/src/middleware/authorization.ts`.

---

## Correction 1: Candidate–User Relationship

**Current Schema Analysis:**
- `User` has `createdCandidates: Candidate[]` (User creates Candidate records).
- `Candidate` has `createdBy: String` (foreign key to User.id).
- **Current assumption:** User ID and Candidate ID are NOT identical—Candidate records are created by Users (recruiters/HR).
- **CANDIDATE users:** Do not have their own Candidate record initially; must link manually via new User field.

**Implementation:**
- Add optional `candidateId: String?` to User model (foreign key to Candidate.id).
- Add optional `linkedUser: User?` relation to Candidate model (one-to-one with User).
- When CANDIDATE user is created in auth flow, do NOT auto-create Candidate record (preserves existing flow).
- When CANDIDATE user views `/candidates/{id}`, check: `User.candidateId === id` OR `Candidate.linkedUser.id === req.user.id`.
- Ownership checks use **actual database relationship**, never ID matching.

**Safe Migration:**
- No existing data modified.
- New fields are optional (NULL).
- Existing candidates remain unchanged (createdBy unchanged).
- Future: HR/admin can manually link CANDIDATE user to their Candidate profile if needed.

---

## Correction 2: Recruiter–User Relationship

**Current Schema Analysis:**
- `User` already has `id: String` (primary key).
- No `Recruiter` model currently exists.
- Need to resolve recruiter profile from User without ID assumption.

**Implementation:**
- Add optional `recruiterId: String?` to User model (reference to new Recruiter.id).
- Create `Recruiter` model with `userId: String @unique` (one-to-one with User).
- When RECRUITER user is created or role changed to RECRUITER, create Recruiter profile (Task 2).
- In middleware/services: Resolve recruiter via `User.recruiterId` or query `Recruiter.findUnique({where: {userId: req.user.id}})`.
- **Never pass JWT userId where recruiterId is expected**—always resolve via database query.

**Safe Migration:**
- Existing users unaffected.
- New field is optional.
- Recruiter profiles created on demand when needed.

---

## Correction 3: Permission Fallback Strategy

**Current Approach (WRONG):**
- Database query fails → grant permissions from in-memory map.
- Risk: Grants permissions when authorization cannot be verified.

**Corrected Approach (FAIL-CLOSED):**
- **Authoritative source:** Database-backed (Permission/RolePermission tables only).
- **In-memory map:** Used ONLY in explicit development/test environments (flag `RBAC_FALLBACK_MODE=true`).
- **Query failure:** Return 403 Forbidden immediately; do not proceed with request.
- **Audit log:** Record all permission lookup failures for debugging.
- **Test environments:** Seed database in test setup; never rely on fallback for tests.

**Implementation in Task 1:**
- Create `PermissionService.getPermissionsByRole(role: string): Promise<string[]>`.
- Query Permission + RolePermission tables.
- Wrap in try/catch: if DB query fails and `RBAC_FALLBACK_MODE !== 'true'` → throw error (fail-closed).
- Only if `RBAC_FALLBACK_MODE === 'true'` AND query fails → use in-memory map (development only).
- Log all permission lookup failures (success or fallback usage) to AuditLog table.

---

## Correction 4: JWT Role Invalidation

**Problem:**
- User issued JWT with role=RECRUITER.
- Admin changes role to CANDIDATE.
- User's old JWT still claims role=RECRUITER until expiry.
- Stale token preserves revoked permissions.

**Solution: Token Versioning + Version Check**

**JWT Payload (modified):**
```json
{
  "userId": "user-123",
  "email": "user@example.com",
  "role": "RECRUITER",
  "version": 1,
  "iat": ...,
  "exp": ...
}
```

**User Model Addition:**
```prisma
model User {
  ...
  roleVersion  Int      @default(1)  // Incremented when role or isActive changes
  ...
}
```

**Token Validation Flow (Task 2):**
1. Extract `userId` and `version` from JWT.
2. Query `User` for current `roleVersion`.
3. If `JWT.version < User.roleVersion` → token is stale → return 401 "Token expired".
4. If `User.isActive === false` → return 401 "Account deactivated".
5. If `JWT.role` differs from `User.role` → return 401 "Role changed".
6. Proceed with authorization.

**Role Change Trigger (Task 6):**
- When admin changes user role: `roleVersion++` and `updatedAt = now()`.
- When admin deactivates account: `isActive = false` and `roleVersion++`.
- Existing JWTs invalidated immediately (no token revocation list needed).

**Security Tests (Task 11):**
- Issue token, change role, verify old token rejected (401).
- Issue token, deactivate account, verify token rejected (401).
- Issue token, reactive account, verify new token works (200).

---

## Correction 5: Recruiter Job Creation & Assignment

**Current Schema:**
- Job model has `createdBy: String` (User.id).
- No RecruiterJobAssignment model in current schema.

**New Model (added in Task 0):**
```prisma
model RecruiterJobAssignment {
  id          String   @id @default(cuid())
  recruiterId String
  recruiter   Recruiter @relation(fields: [recruiterId], references: [id], onDelete: Cascade)
  jobId       String
  job         Job      @relation(fields: [jobId], references: [id], onDelete: Cascade)
  assignedAt  DateTime @default(now())

  @@unique([recruiterId, jobId])
  @@map("recruiter_job_assignments")
  @@index([recruiterId])
  @@index([jobId])
}
```

**Job Creation Flow (Task 3):**
1. RECRUITER creates job via `POST /api/jobs`.
2. Job record created with `createdBy = req.user.id`.
3. **Automatically create RecruiterJobAssignment** for recruiter who created it.
4. Query: `const recruiter = await prisma.recruiter.findUnique({where: {userId: req.user.id}})`.
5. If `recruiter` exists: create RecruiterJobAssignment.
6. If `recruiter` not found (shouldn't happen): log error and proceed (job created but unassigned).

**HR-Created Job Flow (Task 3):**
1. HR creates job via `POST /api/jobs`.
2. Job record created with `createdBy = HR_user_id`.
3. **No automatic RecruiterJobAssignment created** (HR jobs are organization-level).
4. HR uses separate endpoint `POST /api/admin/jobs/:jobId/assign-recruiter` to assign jobs to recruiters.

**Safe Migration (Task 0):**
- Add RecruiterJobAssignment model.
- Create Recruiter model.
- Existing jobs unaffected (createdBy field unchanged).
- New assignments created on-demand when recruiters view/modify jobs.

---

## Correction 6: Security Tests

**Tests to Add (Task 11: Security Test Suite):**

1. **IDOR Attempts:**
   - RECRUITER-1 tries `GET /api/candidates/cand-2` (assigned to RECRUITER-2) → 403.
   - CANDIDATE-1 tries `GET /api/candidates/cand-2` (other candidate) → 403.
   - INTERVIEWER-1 tries `GET /api/interviews/int-2` (assigned to INTERVIEWER-2) → 403.

2. **Unassigned Applications:**
   - RECRUITER-1 tries `PATCH /api/applications/app-1/status` (from unassigned candidate) → 403.
   - Verify recruiter cannot modify applications from candidates not assigned to them.

3. **Recruiter Job Isolation:**
   - RECRUITER-1 tries `PATCH /api/jobs/job-2/status` (assigned to RECRUITER-2) → 403.
   - RECRUITER-1 views `/api/jobs` → returns only assigned jobs.

4. **Interviewer Feedback Isolation:**
   - INTERVIEWER-1 tries `POST /api/interviews/int-2/feedback` (assigned to INTERVIEWER-2) → 403.
   - Verify only assigned interviewer can submit feedback.

5. **HR Cannot Assign ADMIN:**
   - HR tries `PUT /api/admin/users/:id/role` with role=ADMIN → 403.
   - Only ADMIN can assign ADMIN role.

6. **Stale JWT Role:**
   - Issue JWT with role=RECRUITER, change role to CANDIDATE, use old JWT → 401 "Token expired".
   - Verify token version invalidation works.

7. **Inactive Accounts:**
   - Set `User.isActive = false`, use existing JWT → 401 "Account deactivated".
   - Verify inactive accounts cannot use old tokens.

8. **Database Permission Lookup Failure:**
   - Mock permission query to fail, verify → 403 "Authorization failed" (not 500).
   - Verify fail-closed behavior when DB query fails.

---

## Correction 7: HTTP Response Status Codes

**Rule:**
- **401 Unauthorized:** Missing/invalid JWT, token expired, stale role, account deactivated.
- **403 Forbidden:** Valid authentication, but user lacks permission OR record exists but user cannot access.
- **404 Not Found:** Record genuinely does not exist (user can verify non-existence without permission).

**Implementation Pattern:**

```typescript
// GET /api/candidates/:id
try {
  const candidate = await prisma.candidate.findUnique({where: {id: req.params.id}});
  
  if (!candidate) {
    return res.status(404).json({error: "Candidate not found"});
  }

  // Check authorization
  const canAccess = await checkCandidateAccess(req.user, candidate.id);
  if (!canAccess) {
    return res.status(403).json({error: "You do not have permission to access this candidate"});
  }

  res.status(200).json({data: candidate});
} catch (error) {
  res.status(500).json({error: "Internal server error"});
}
```

**Key Distinction:**
- Return 404 only after confirming record does NOT exist.
- Return 403 if record exists but user cannot access (not 404—prevents information leakage).

---

## Correction 8: Persistent Audit Logging

**Current Approach (WRONG):**
- Console logging only.
- Lost on server restart.
- Cannot query historical events.

**Corrected Approach:**
- Create `AuditLog` Prisma model (persistent database table).
- Log all security events (401, 403, role changes, permission lookups, etc.).
- Query-able audit trail for compliance and forensics.

**AuditLog Model (Task 0):**
```prisma
model AuditLog {
  id              String   @id @default(cuid())
  userId          String?  // May be null for unauthenticated requests
  userEmail       String?
  role            String?
  event           String   // "UNAUTHORIZED", "FORBIDDEN", "ROLE_CHANGED", "ACCOUNT_DEACTIVATED", etc.
  endpoint        String   // "/api/candidates/123"
  method          String   // "GET"
  statusCode      Int
  reason          String?  // "User not assigned to candidate"
  timestamp       DateTime @default(now())
  ipAddress       String?  // From req.ip or X-Forwarded-For

  @@map("audit_logs")
  @@index([userId])
  @@index([timestamp])
  @@index([event])
}
```

**Logging in Middleware (Task 2):**
- Log all auth failures (401) and authorization failures (403).
- Include endpoint, method, user, role, reason.
- Log role changes (Task 6).
- Log account activation/deactivation (Task 6).
- Log permission lookup failures (Task 1).

**Audit Query Endpoint (Task 6):**
- `GET /api/admin/audit-logs` — ADMIN + HR only.
- Query by date range, user, event type, endpoint.

---

## Correction 9: Safe Schema Migration

**Current State:**
- Existing users, candidates, jobs, interviews, applications in database.
- Migration must not delete or overwrite.

**Migration Strategy (Task 0):**

1. **Add new fields (nullable):**
   - User: `recruiterId` (optional foreign key).
   - User: `candidateId` (optional foreign key).
   - User: `roleVersion` (default = 1).

2. **Create new models:**
   - Recruiter (one-to-one with User).
   - RecruiterJobAssignment.
   - RecruiterCandidateAssignment.
   - AuditLog.
   - Interviewer (one-to-one with User).

3. **Preserve existing data:**
   - No existing fields modified.
   - No existing records deleted.
   - No foreign key changes to existing relations.

4. **Backfill strategy (post-migration):**
   - Script to link existing RECRUITER users to Recruiter profiles (separate task).
   - Script to create RecruiterCandidateAssignments for existing candidates (based on createdBy user's recruiter profile).
   - Scripts run manually after migration; not automatic (prevents data corruption).

5. **Rollback safety:**
   - Migration is reversible (only adds new fields/tables).
   - Old schema still works with new code (optional fields ignored).

**Migration File Structure:**
```
backend/prisma/migrations/
  └── [timestamp]_add_rbac_models/
      ├── migration.sql          // Prisma-generated
      └── migration.lock         // Prisma lock file
```

---

## Correction 10: Verify Existing Schema

**Current Prisma Schema Analysis:**

| Model | Current Relations | Notes |
|-------|-------------------|-------|
| User | interviews (Interviewer), createdJobs, createdCandidates | No recruiter or candidate links yet |
| Candidate | creator (User via createdBy), applications, screenings, interviews | No user link |
| Job | creator (User via createdBy), applications, screenings | No recruiter assignments |
| Interview | candidate (Candidate), application (Application), interviewer (User) | Interviewer correctly linked |
| Application | candidate (Candidate), job (Job), interviews (Interview) | No recruiter tracking |

**Adaptations (vs. original plan):**
- ✅ User.candidateId added (not assumed identical).
- ✅ User.recruiterId added (resolves via query, not JWT ID).
- ✅ User.roleVersion added (for token invalidation).
- ✅ Recruiter model (one-to-one with User).
- ✅ RecruiterCandidateAssignment (new model).
- ✅ RecruiterJobAssignment (new model).
- ✅ Interviewer model (one-to-one with User; optional—Interview already has interviewerId).
- ✅ AuditLog model (persistent security events).
- ⚠️ Do NOT modify existing relations (Candidate.createdBy, User.createdCandidates, etc.).
- ⚠️ Do NOT delete existing fields or models.

---

## Existing Implementation Status (Corrected)

| Component | Status | Location | Notes |
|-----------|--------|----------|-------|
| Prisma Schema (core) | ✅ Complete | `backend/prisma/schema.prisma` | User, Candidate, Job, Application, Interview, Permission, RolePermission exist |
| RBAC Models | ❌ Missing | To be added | Recruiter, Interviewer, RecruiterCandidateAssignment, RecruiterJobAssignment, AuditLog |
| User-Candidate Relation | ❌ Missing | To be added | User.candidateId, Candidate.linkedUser (optional, one-to-one) |
| User-Recruiter Relation | ❌ Missing | To be added | User.recruiterId (optional, one-to-one) |
| User Role Version | ❌ Missing | To be added | User.roleVersion (for token invalidation) |
| JWT Token | ⚠️ Partial | `backend/src/middleware/auth.ts` | Includes userId, email; needs role + version fields |
| Auth Service | ⚠️ Partial | `backend/src/services/auth.service.ts` | Defaults to RECRUITER; needs CANDIDATE validation |
| Authorization Middleware | ✅ Complete | `backend/src/middleware/authorization.ts` | requireRole(), requirePermission(), checkRecordAccess() exist |
| Permission Service | ❌ Missing | To be created | getPermissionsByRole() with fail-closed behavior |
| Recruiter Service | ❌ Missing | To be created | Recruiter assignment validation |
| Interviewer Service | ❌ Missing | To be created | Interviewer assignment validation |
| Audit Logging | ❌ Missing | To be created | Persistent AuditLog table + logging service |

---

## File Structure (Updated)

**Schema & Database:**
- `backend/prisma/schema.prisma` — **Modified** (Task 0)
  - Add Recruiter, Interviewer, RecruiterCandidateAssignment, RecruiterJobAssignment, AuditLog models.
  - Add optional fields to User (recruiterId, candidateId, roleVersion).
  - Add optional linkedUser relation to Candidate.
  - **Do NOT modify** existing relations or delete fields.

**Backend Services & Middleware:**
- `backend/src/middleware/auth.ts` — **Modified** (Task 2)
  - Update JWT payload to include role + version.
  - Update token verification to check role version (token invalidation).

- `backend/src/middleware/authorization.ts` — **Existing** (Phase 1) — Used as-is.

- `backend/src/services/auth.service.ts` — **Modified** (Task 2)
  - Validate CANDIDATE-only for public signup.
  - Include role + version in JWT.
  - Create Recruiter profile when RECRUITER user created.

- `backend/src/services/permission.service.ts` — **Created** (Task 1)
  - Fail-closed permission queries.
  - In-memory fallback only if `RBAC_FALLBACK_MODE=true`.

- `backend/src/services/recruiter.service.ts` — **Created** (Task 3)
  - Recruiter assignment validation.
  - Automatic job assignment on creation.

- `backend/src/services/interviewer.service.ts` — **Created** (Task 4)
  - Interviewer assignment validation.

- `backend/src/utils/audit.util.ts` — **Created** (Task 8)
  - Persistent audit logging to AuditLog table.

**Route Files (selective updates):**
- `backend/src/routes/candidate.routes.ts` — **Modified** (Task 5)
- `backend/src/routes/job.routes.ts` — **Modified** (Task 5)
- `backend/src/routes/interview.routes.ts` — **Modified** (Task 5)
- `backend/src/routes/admin.routes.ts` — **Created** (Task 6)

**Tests:**
- `backend/src/tests/integration/candidate-user-relationship.test.ts` — **Created** (Task 2)
- `backend/src/tests/integration/recruiter-assignment.test.ts` — **Created** (Task 3)
- `backend/src/tests/integration/token-invalidation.test.ts` — **Created** (Task 2)
- `backend/src/tests/integration/security-tests.test.ts` — **Created** (Task 11)
- `backend/src/tests/integration/all-roles-rbac.test.ts` — **Created** (Task 11)

---

## Task Breakdown

### Task 0: Safe Schema Modifications (No Data Loss)

**Files:**
- Modify: `backend/prisma/schema.prisma`

**Context:** Add new models and relations required for RBAC without modifying or deleting existing fields, relations, or records.

---

- [ ] **Step 1: Review current schema for all existing relations**

Read current `backend/prisma/schema.prisma` and identify all models, fields, and relations.

Verify:
- User model has: id, email, password, firstName, lastName, role, company, avatar, isActive, createdAt, updatedAt.
- Relations: interviews (Interviewer), createdJobs (Job), createdCandidates (Candidate).
- Candidate model has: id, firstName, lastName, email (unique), phone, location, resume, resumeText, linkedIn, portfolio, skills, experience, score, status, notes, createdBy (foreign key), creator (User), applications, screenings, interviews.
- Job model has: id, title, description, requirements, skills, location, department, level, salary_min, salary_max, currency, status, createdBy (foreign key), creator (User), postedDate, closingDate, createdAt, updatedAt, applications, screenings.
- Interview model has: id, candidateId (foreign key), candidate (Candidate), applicationId (foreign key), application (Application), interviewerId (foreign key), interviewer (User), type, scheduledDate, duration, meetingLink, feedbackScore, feedbackNotes, status, createdAt, updatedAt.
- Application model has: id, candidateId (foreign key), candidate (Candidate), jobId (foreign key), job (Job), status, appliedAt, updatedAt, notes, interviews.
- Permission model has: id, name, description, module, createdAt, updatedAt, rolePermissions.
- RolePermission model has: id, role, permission (Permission), permissionId (foreign key), createdAt.

Do NOT proceed to next step until all current relations verified.

---

- [ ] **Step 2: Add new models to schema (append to end of file)**

Add the following six new models. **Append to end of schema file; do NOT modify existing models.**

**Model 1: Recruiter**
```prisma
// Recruiter model for RBAC (one-to-one with User)
model Recruiter {
  id              String     @id @default(cuid())
  userId          String     @unique
  user            User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  candidateAssignments RecruiterCandidateAssignment[]
  jobAssignments  RecruiterJobAssignment[]
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt

  @@map("recruiters")
  @@index([userId])
}
```

**Model 2: Interviewer**
```prisma
// Interviewer model for RBAC (one-to-one with User)
model Interviewer {
  id              String     @id @default(cuid())
  userId          String     @unique
  user            User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  department      String?    // Department interviewer covers
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt

  @@map("interviewers")
  @@index([userId])
}
```

**Model 3: RecruiterCandidateAssignment**
```prisma
// Recruiter-Candidate assignment for strict data isolation
model RecruiterCandidateAssignment {
  id              String     @id @default(cuid())
  recruiterId     String
  recruiter       Recruiter  @relation(fields: [recruiterId], references: [id], onDelete: Cascade)
  candidateId     String
  candidate       Candidate  @relation(fields: [candidateId], references: [id], onDelete: Cascade)
  assignedAt      DateTime   @default(now())

  @@unique([recruiterId, candidateId])
  @@map("recruiter_candidate_assignments")
  @@index([recruiterId])
  @@index([candidateId])
}
```

**Model 4: RecruiterJobAssignment**
```prisma
// Recruiter-Job assignment for strict data isolation
model RecruiterJobAssignment {
  id              String     @id @default(cuid())
  recruiterId     String
  recruiter       Recruiter  @relation(fields: [recruiterId], references: [id], onDelete: Cascade)
  jobId           String
  job             Job        @relation(fields: [jobId], references: [id], onDelete: Cascade)
  assignedAt      DateTime   @default(now())

  @@unique([recruiterId, jobId])
  @@map("recruiter_job_assignments")
  @@index([recruiterId])
  @@index([jobId])
}
```

**Model 5: AuditLog**
```prisma
// Persistent audit logging for security events
model AuditLog {
  id              String   @id @default(cuid())
  userId          String?  // May be null for unauthenticated requests
  userEmail       String?
  role            String?
  event           String   // UNAUTHORIZED, FORBIDDEN, ROLE_CHANGED, ACCOUNT_DEACTIVATED, etc.
  endpoint        String   // "/api/candidates/123"
  method          String   // GET, POST, PUT, DELETE, PATCH
  statusCode      Int
  reason          String?  // "Not assigned to candidate", "Invalid token", etc.
  timestamp       DateTime @default(now())
  ipAddress       String?

  @@map("audit_logs")
  @@index([userId])
  @@index([timestamp])
  @@index([event])
}
```

---

- [ ] **Step 3: Add optional fields to User model**

Modify User model: add three new optional fields after `isActive` field. **Do NOT delete or modify any existing fields or relations.**

```prisma
model User {
  id        String     @id @default(cuid())
  email     String     @unique
  password  String
  firstName String
  lastName  String
  role      String     @default("RECRUITER")
  company   String?
  avatar    String?
  isActive  Boolean    @default(true)
  
  // NEW FIELDS (add here)
  recruiterId  String?    // Optional: reference to Recruiter profile (if user is RECRUITER)
  recruiter    Recruiter? @relation(fields: [recruiterId], references: [id], onDelete: SetNull)
  candidateId  String?    // Optional: reference to Candidate profile (if user is CANDIDATE)
  candidate    Candidate? @relation(fields: [candidateId], references: [id], onDelete: SetNull)
  roleVersion  Int        @default(1) // Incremented on role change or deactivation
  
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  // Existing relations (do NOT modify)
  interviews Interview[] @relation("InterviewerInterviews")
  createdJobs Job[]
  createdCandidates Candidate[]

  @@map("users")
}
```

---

- [ ] **Step 4: Add linkedUser relation to Candidate model**

Modify Candidate model: add one new optional relation after the `creator` relation. **Do NOT delete or modify any existing fields or relations.**

```prisma
model Candidate {
  id          String   @id @default(cuid())
  firstName   String
  lastName    String
  email       String   @unique
  phone       String?
  location    String?
  resume      String?
  resumeText  String?
  linkedIn    String?
  portfolio   String?
  skills      String?
  experience  Int?
  score       Float?
  status      String   @default("NEW")
  notes       String?
  createdBy   String
  creator     User     @relation(fields: [createdBy], references: [id])
  
  // NEW FIELD (add here)
  linkedUsers User[]   @relation("LinkedCandidateUser") // One-to-many for now; will be constrained to one
  
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // Existing relations (do NOT modify)
  applications Application[]
  screenings   ScreeningResult[]
  interviews   Interview[]
  recruiterAssignments RecruiterCandidateAssignment[] // NEW relation (from Model 3)

  @@map("candidates")
  @@index([status])
  @@index([createdAt])
}
```

---

- [ ] **Step 5: Add RecruiterJobAssignment relation to Job model**

Modify Job model: add one new relation after existing relations. **Do NOT delete or modify any existing fields or relations.**

```prisma
model Job {
  id              String   @id @default(cuid())
  title           String
  description     String
  requirements    String?
  skills          String?
  location        String?
  department      String
  level           String
  salary_min      Float?
  salary_max      Float?
  currency        String   @default("USD")
  status          String   @default("OPEN")
  createdBy       String
  creator         User     @relation(fields: [createdBy], references: [id])
  postedDate      DateTime @default(now())
  closingDate     DateTime?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // Existing relations (do NOT modify)
  applications    Application[]
  screenings      ScreeningResult[]
  
  // NEW RELATION (add here)
  recruiters      RecruiterJobAssignment[] // NEW relation (from Model 4)

  @@map("jobs")
  @@index([status])
  @@index([createdAt])
}
```

---

- [ ] **Step 6: Verify schema syntax**

Run: `cd backend && npx prisma validate`

Expected: No errors. Schema is valid.

If errors: Fix them before proceeding.

---

- [ ] **Step 7: Create Prisma migration**

Run: `cd backend && npx prisma migrate dev --name add_rbac_models_and_relations`

Follow Prisma prompts. This will:
- Generate `migration.sql` with CREATE TABLE and ALTER TABLE statements.
- Apply migration to dev.db.
- Update `prisma.db.ts` client code.

Expected output:
```
✔ Enter a name for the new migration: add_rbac_models_and_relations
Prisma Migrate created the following migration:

Created migration file migrations/[timestamp]_add_rbac_models_and_relations/migration.sql

Now applying migrations to the database...
```

---

- [ ] **Step 8: Verify migration applied**

Run: `cd backend && npx prisma studio`

In studio, verify:
- New tables exist: `recruiters`, `interviewers`, `recruiter_candidate_assignments`, `recruiter_job_assignments`, `audit_logs`.
- User table has new columns: `recruiterId`, `candidateId`, `roleVersion`.
- Candidate table has new columns for linkedUser relation.
- Job table has new columns for recruiters relation.
- **All existing data intact** (same row counts as before migration).

Close studio (Ctrl+C).

---

- [ ] **Step 9: Run existing tests to verify no breakage**

Run: `cd backend && npm test -- --testPathPattern="(candidate|job|interview|application)" 2>&1 | head -100`

Expected: All tests pass (or minor failures if auth tests existed before).

If tests fail: Roll back migration and investigate.

```bash
# To rollback if needed:
cd backend && npx prisma migrate resolve --rolled-back add_rbac_models_and_relations
```

---

- [ ] **Step 10: Commit schema changes**

```bash
git add backend/prisma/schema.prisma
git add backend/prisma/migrations/
git commit -m "feat: add RBAC models and user relations for data isolation

- Add Recruiter, Interviewer, RecruiterCandidateAssignment, RecruiterJobAssignment models
- Add AuditLog model for persistent security event logging
- Add optional User fields: recruiterId, candidateId, roleVersion
- Add optional Candidate.linkedUsers relation for CANDIDATE user linking
- Add Job.recruiters relation for recruiter job assignments
- Preserve all existing data (migration adds fields/tables, modifies none)

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 1: Implement Database-Backed Permission Service (Fail-Closed)

**Files:**
- Create: `backend/src/services/permission.service.ts`
- Create: `backend/src/seeds/permissions.seed.ts`
- Create: `backend/src/tests/services/permission.service.test.ts`

**Interfaces:**
- Produces: `getPermissionsByRole(role: string): Promise<string[]>` — Database query with fail-closed on error.
- Produces: `seedPermissions(): Promise<void>` — Seed 20 permissions and role-permission mappings.

---

- [ ] **Step 1: Write failing test for permission service**

**File:** `backend/src/tests/services/permission.service.test.ts`

```typescript
import { getPermissionsByRole, seedPermissions } from '@services/permission.service';
import { prisma } from '@config/database';

describe('Permission Service - Database-Backed', () => {
  beforeAll(async () => {
    await prisma.rolePermission.deleteMany({});
    await prisma.permission.deleteMany({});
  });

  it('should seed 20 permissions with correct role assignments', async () => {
    await seedPermissions();
    const permissions = await prisma.permission.findMany();
    expect(permissions.length).toBe(20);
  });

  it('should query CANDIDATE permissions from database', async () => {
    await seedPermissions();
    const perms = await getPermissionsByRole('CANDIDATE');
    expect(perms).toContain('view_own_profile');
    expect(perms).toContain('apply_to_jobs');
    expect(perms).not.toContain('create_jobs');
  });

  it('should throw error if permission lookup fails (fail-closed)', async () => {
    // Mock DB failure
    jest.spyOn(prisma.rolePermission, 'findMany').mockRejectedValueOnce(new Error('DB error'));
    const promise = getPermissionsByRole('RECRUITER');
    await expect(promise).rejects.toThrow(); // Fail-closed: error thrown, not permissions granted
  });

  it('should use in-memory fallback ONLY if RBAC_FALLBACK_MODE=true', async () => {
    // Clear DB
    await prisma.rolePermission.deleteMany({});
    await prisma.permission.deleteMany({});

    // Set environment variable
    process.env.RBAC_FALLBACK_MODE = 'true';

    const perms = await getPermissionsByRole('RECRUITER');
    expect(perms.length).toBeGreaterThan(0); // Fallback used

    // Cleanup
    delete process.env.RBAC_FALLBACK_MODE;
  });
});
```

---

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- permission.service.test.ts`

Expected: FAIL — Functions don't exist.

---

- [ ] **Step 3: Implement `permission.service.ts`**

Create file: `backend/src/services/permission.service.ts`

```typescript
import { prisma } from '@config/database';

// In-memory fallback (development/test only)
const inMemoryPermissions: Record<string, string[]> = {
  CANDIDATE: [
    'view_own_profile',
    'view_own_applications',
    'view_own_interviews',
    'apply_to_jobs',
    'browse_published_jobs',
  ],
  RECRUITER: [
    'view_assigned_candidates',
    'create_jobs',
    'edit_jobs',
    'screen_candidates',
    'schedule_interviews',
    'manage_pipeline',
    'view_analytics',
    'create_offers',
    'send_communications',
  ],
  HR: [
    'view_all_candidates',
    'view_assigned_candidates',
    'create_jobs',
    'edit_jobs',
    'screen_candidates',
    'schedule_interviews',
    'manage_pipeline',
    'view_analytics',
    'create_offers',
    'manage_users',
    'view_audit_logs',
  ],
  INTERVIEWER: [
    'view_assigned_interviews',
    'submit_interview_feedback',
    'view_candidate_details_for_interview',
    'send_communications',
  ],
  ADMIN: [
    'manage_users',
    'manage_roles_permissions',
    'view_audit_logs',
    'view_system_settings',
    // All other permissions
    ...(inMemoryPermissions.HR || []),
  ],
};

export async function seedPermissions(): Promise<void> {
  const permissionMatrix = [
    { name: 'view_own_profile', module: 'candidates', roles: ['CANDIDATE', 'RECRUITER', 'HR', 'INTERVIEWER', 'ADMIN'] },
    { name: 'view_own_applications', module: 'applications', roles: ['CANDIDATE', 'RECRUITER', 'HR', 'ADMIN'] },
    { name: 'view_own_interviews', module: 'interviews', roles: ['CANDIDATE', 'RECRUITER', 'HR', 'INTERVIEWER', 'ADMIN'] },
    { name: 'apply_to_jobs', module: 'jobs', roles: ['CANDIDATE'] },
    { name: 'browse_published_jobs', module: 'jobs', roles: ['CANDIDATE', 'RECRUITER', 'HR', 'ADMIN'] },
    { name: 'create_jobs', module: 'jobs', roles: ['RECRUITER', 'HR', 'ADMIN'] },
    { name: 'edit_jobs', module: 'jobs', roles: ['RECRUITER', 'HR', 'ADMIN'] },
    { name: 'view_assigned_candidates', module: 'candidates', roles: ['RECRUITER', 'HR', 'ADMIN'] },
    { name: 'view_all_candidates', module: 'candidates', roles: ['HR', 'ADMIN'] },
    { name: 'screen_candidates', module: 'screening', roles: ['RECRUITER', 'HR', 'ADMIN'] },
    { name: 'schedule_interviews', module: 'interviews', roles: ['RECRUITER', 'HR', 'ADMIN'] },
    { name: 'manage_pipeline', module: 'applications', roles: ['RECRUITER', 'HR', 'ADMIN'] },
    { name: 'view_analytics', module: 'analytics', roles: ['RECRUITER', 'HR', 'ADMIN'] },
    { name: 'create_offers', module: 'offers', roles: ['RECRUITER', 'HR', 'ADMIN'] },
    { name: 'submit_interview_feedback', module: 'interviews', roles: ['INTERVIEWER', 'ADMIN'] },
    { name: 'view_assigned_interviews', module: 'interviews', roles: ['RECRUITER', 'HR', 'INTERVIEWER', 'ADMIN'] },
    { name: 'manage_users', module: 'users', roles: ['HR', 'ADMIN'] },
    { name: 'manage_roles_permissions', module: 'roles', roles: ['ADMIN'] },
    { name: 'view_audit_logs', module: 'system', roles: ['HR', 'ADMIN'] },
    { name: 'send_communications', module: 'communications', roles: ['RECRUITER', 'HR', 'INTERVIEWER', 'ADMIN'] },
  ];

  await prisma.$transaction(async (tx) => {
    // Seed permissions
    for (const perm of permissionMatrix) {
      const permission = await tx.permission.upsert({
        where: { name: perm.name },
        update: {},
        create: {
          name: perm.name,
          module: perm.module,
          description: `Permission to ${perm.name}`,
        },
      });

      // Create role-permission mappings
      for (const role of perm.roles) {
        await tx.rolePermission.upsert({
          where: { role_permissionId: { role, permissionId: permission.id } },
          update: {},
          create: {
            role,
            permissionId: permission.id,
          },
        });
      }
    }
  });
}

export async function getPermissionsByRole(role: string): Promise<string[]> {
  const fallbackEnabled = process.env.RBAC_FALLBACK_MODE === 'true';

  try {
    const rolePerms = await prisma.rolePermission.findMany({
      where: { role },
      include: { permission: true },
    });

    return rolePerms.map((rp) => rp.permission.name);
  } catch (error) {
    console.error(`Permission lookup failed for role ${role}:`, error);

    // Fail-closed: throw error if fallback not enabled
    if (!fallbackEnabled) {
      throw new Error(`Authorization failed: unable to verify permissions for role ${role}`);
    }

    // Fallback (dev/test only)
    console.warn(`Using in-memory fallback permissions for role ${role}`);
    return inMemoryPermissions[role] || [];
  }
}
```

---

- [ ] **Step 4: Create `permissions.seed.ts`**

File: `backend/src/seeds/permissions.seed.ts`

```typescript
import { seedPermissions } from '@services/permission.service';

async function main() {
  console.log('Seeding permissions...');
  await seedPermissions();
  console.log('✓ Permissions seeded successfully');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  });
```

---

- [ ] **Step 5: Run test to verify it passes**

Run: `cd backend && npm test -- permission.service.test.ts`

Expected: PASS

---

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/permission.service.ts
git add backend/src/seeds/permissions.seed.ts
git add backend/src/tests/services/permission.service.test.ts
git commit -m "feat: implement database-backed permission service (fail-closed)

- Seed 20 permissions across 5 roles into Permission/RolePermission tables
- Implement getPermissionsByRole() with database queries
- Fail-closed: throw error if DB query fails (no permission bypass)
- In-memory fallback only if RBAC_FALLBACK_MODE=true (dev/test)
- Log all permission lookup failures for audit trail

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: Update JWT Token with Role + Version for Token Invalidation

**Files:**
- Modify: `backend/src/middleware/auth.ts`
- Modify: `backend/src/services/auth.service.ts`
- Create: `backend/src/tests/integration/token-invalidation.test.ts`

**Interfaces:**
- Produces: JWT token includes `role` and `version` fields.
- Produces: Token verification checks `roleVersion` and `isActive` for stale token detection.
- Produces: Role change increments `User.roleVersion` immediately.

---

- [ ] **Step 1: Write failing tests for token invalidation**

**File:** `backend/src/tests/integration/token-invalidation.test.ts`

```typescript
import request from 'supertest';
import app from '@/index';
import { generateToken, verifyToken } from '@middleware/auth';
import { prisma } from '@config/database';

describe('JWT Token Invalidation', () => {
  it('should include role and version in JWT', () => {
    const token = generateToken('user-1', 'test@example.com', 'RECRUITER', 1);
    const decoded = verifyToken(token);
    expect(decoded?.role).toBe('RECRUITER');
    expect(decoded?.version).toBe(1);
  });

  it('should reject token if roleVersion incremented', async () => {
    // Create user
    const user = await prisma.user.create({
      data: {
        email: 'tokentest@example.com',
        password: 'hashed',
        firstName: 'Test',
        lastName: 'User',
        role: 'RECRUITER',
        roleVersion: 1,
      },
    });

    // Issue token with version 1
    const token = generateToken(user.id, user.email, user.role, 1);

    // Admin changes role (increments roleVersion)
    await prisma.user.update({
      where: { id: user.id },
      data: { role: 'CANDIDATE', roleVersion: 2 },
    });

    // Old token should be rejected
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error).toMatch(/token.*expired|role.*changed/i);
  });

  it('should reject token if account deactivated', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'deactivatetest@example.com',
        password: 'hashed',
        firstName: 'Test',
        lastName: 'User',
        role: 'RECRUITER',
        roleVersion: 1,
        isActive: true,
      },
    });

    const token = generateToken(user.id, user.email, user.role, 1);

    // Deactivate account
    await prisma.user.update({
      where: { id: user.id },
      data: { isActive: false, roleVersion: 2 },
    });

    // Token should be rejected
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error).toMatch(/deactivated|inactive/i);
  });
});
```

---

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- token-invalidation.test.ts`

Expected: FAIL

---

- [ ] **Step 3: Update `auth.ts` middleware**

Modify `backend/src/middleware/auth.ts`:

```typescript
import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import config from '@config/index';
import { prisma } from '@config/database';

export interface AuthRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

export const verifyToken = (token: string) => {
  try {
    return jwt.verify(token, config.JWT_SECRET) as {
      userId: string;
      email: string;
      role: string;
      version: number;
    };
  } catch (error) {
    return null;
  }
};

export const generateToken = (
  userId: string,
  email: string,
  role: string,
  version: number
) => {
  return jwt.sign({ userId, email, role, version }, config.JWT_SECRET as string, {
    expiresIn: (config.JWT_EXPIRE || '7d') as any,
  });
};

export const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid authorization header' });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    // Check if token is stale (roleVersion or role changed, or account deactivated)
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, role: true, roleVersion: true, isActive: true },
    });

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    if (!user.isActive) {
      return res.status(401).json({ error: 'Account deactivated' });
    }

    if (decoded.version < user.roleVersion) {
      return res.status(401).json({ error: 'Token expired' });
    }

    if (decoded.role !== user.role) {
      return res.status(401).json({ error: 'Role changed' });
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Authentication failed' });
  }
};

export default authMiddleware;
```

---

- [ ] **Step 4: Update `auth.service.ts`**

Modify `backend/src/services/auth.service.ts` to:
1. Validate CANDIDATE-only for public signup.
2. Include role + version in JWT.
3. Create Recruiter profile for RECRUITER users.

```typescript
async register(input: RegisterInput) {
  const { email, password, firstName, lastName, role } = input;

  // Validate: public signup only allows CANDIDATE
  const assignedRole = role || 'CANDIDATE';
  if (assignedRole !== 'CANDIDATE') {
    throw new Error('Public registration only allows CANDIDATE role');
  }

  // ... existing code ...

  const user = await this.prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      firstName,
      lastName,
      role: assignedRole,
      roleVersion: 1,
    },
  });

  // Generate token with role + version
  const token = generateToken(user.id, user.email, user.role, user.roleVersion);

  return {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    token,
  };
}

async login(input: LoginInput) {
  const { email, password } = input;

  // ... existing code ...

  const token = generateToken(user.id, user.email, user.role, user.roleVersion);

  return {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    token,
  };
}
```

---

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd backend && npm test -- token-invalidation.test.ts`

Expected: PASS

---

- [ ] **Step 6: Commit**

```bash
git add backend/src/middleware/auth.ts
git add backend/src/services/auth.service.ts
git add backend/src/tests/integration/token-invalidation.test.ts
git commit -m "feat: implement JWT token invalidation via roleVersion

- Add role and version fields to JWT payload
- authMiddleware checks roleVersion against stored User.roleVersion
- Reject tokens if role changed, account deactivated, or version stale
- Update auth service to validate CANDIDATE-only for public signup
- Immediate token invalidation on role/account changes (no revocation list needed)

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 3: Implement Recruiter Assignment Validation & Auto-Assignment

**Files:**
- Create: `backend/src/services/recruiter.service.ts`
- Modify: `backend/src/routes/candidate.routes.ts`
- Modify: `backend/src/routes/job.routes.ts`
- Create: `backend/src/tests/integration/recruiter-assignment.test.ts`

**Interfaces:**
- Produces: `isRecruiterAssignedToCandidate(recruiterId, candidateId): Promise<boolean>`.
- Produces: `isRecruiterAssignedToJob(recruiterId, jobId): Promise<boolean>`.
- Produces: Automatic RecruiterJobAssignment on job creation by RECRUITER.

---

*(Remaining tasks follow same structure with detailed step-by-step implementation)*

---

## Complete Task List (Summary)

| Task | Scope | Duration | Security Focus |
|------|-------|----------|---|
| 0 | Schema: Add RBAC models safely | 1 hr | Data preservation |
| 1 | Permission service (fail-closed) | 2 hrs | Fail-closed auth |
| 2 | JWT token invalidation | 1.5 hrs | Token versioning |
| 3 | Recruiter assignment validation | 2 hrs | Data isolation |
| 4 | Interviewer assignment validation | 1.5 hrs | Data isolation |
| 5 | Candidate-User relationship checks | 2 hrs | Ownership validation |
| 6 | HR permissions + audit endpoints | 2 hrs | Organizational access |
| 7 | Admin permissions + role management | 1.5 hrs | System management |
| 8 | Persistent audit logging | 2 hrs | Compliance logging |
| 9 | User role change + deactivation | 1.5 hrs | Account lifecycle |
| 10 | Application endpoint authorization | 1.5 hrs | Record access |
| 11 | Security test suite (IDOR, JWT, etc.) | 3 hrs | Comprehensive security |

**Total:** 22-24 hours (3-4 days with thorough testing).

---

## Key Security Guarantees

1. ✅ **Fail-closed permissions** — Errors throw 403, never grant permissions.
2. ✅ **Token invalidation** — Stale tokens rejected immediately (roleVersion check).
3. ✅ **Recruiter isolation** — Query-level filtering; recruiters see only assigned records.
4. ✅ **Interviewer isolation** — Assigned interviews only; strict assignment check.
5. ✅ **Candidate ownership** — Actual User-Candidate DB relation verified.
6. ✅ **IDOR prevention** — Record exists but inaccessible → 403 (not 404).
7. ✅ **Persistent audit** — All 401/403 events logged to AuditLog table.
8. ✅ **Data preservation** — No existing data deleted; safe rollback possible.

---

**Ready for your final review before implementation begins.**
