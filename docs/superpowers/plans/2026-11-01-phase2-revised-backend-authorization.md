# Phase 2 Revised: Backend Authorization with Strict Data Isolation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement strict role-based access control (RBAC) for all five roles (CANDIDATE, HR, RECRUITER, INTERVIEWER, ADMIN) with explicit data isolation, recruiter/interviewer assignment validation, and comprehensive permission architecture.

**Architecture:** Authorization enforces **three layers**: (1) **Authentication** — JWT token validation via existing `authMiddleware`; (2) **Role-based endpoint access** — `requireRole()` middleware validates role before endpoint executes; (3) **Record-level data isolation** — queries and controllers filter data by role and assignment. Each role has distinct permissions enforced at the database query level, not just the HTTP layer. Permission source is **database-backed** (Permission and RolePermission tables from Phase 1), with in-memory mapping as a temporary fallback during development. All access violations return 403 Forbidden (not 404) with consistent audit logging.

**Tech Stack:** Express.js, TypeScript, Prisma ORM (SQLite), JWT, Zod validation, Jest/Supertest.

**Spec:** RBAC specification with five separate roles; Phase 1 created Permission and RolePermission tables in Prisma schema; authorization middleware created at `backend/src/middleware/authorization.ts`.

---

## Global Constraints

- **Five roles only, no temporary shared access:**
  - `CANDIDATE` — Job applicants, no access to recruiter/internal data
  - `RECRUITER` — Manages assigned candidates and interviews, no cross-recruiter access
  - `HR` — Organization-level recruitment oversight, separate from ADMIN
  - `INTERVIEWER` — Assigned interviews only, no access to other interviewers' work
  - `ADMIN` — System management (users, roles, permissions, audit logs), no bypass of business rules

- **Authentication:** All protected endpoints require valid JWT token; missing/invalid tokens return 401, never 403.

- **Unauthorized access:** Returning 403 Forbidden (never 404) for unauthorized role or data access; consistent error message format.

- **Database queries must filter by role:** Not HTTP-layer only. Queries include `where` clauses to restrict data.

- **Permission source:** Database-backed (Permission + RolePermission tables); in-memory map used only for development fallback during Task 1.

- **No admin bypass of business rules:** ADMIN can manage system config and audit logs, but respects data ownership boundaries where they represent business logic (e.g., candidate belongs to recruiter).

---

## Existing Implementation Status

| Component | Status | Notes |
|-----------|--------|-------|
| Phase 1: Database Schema | ✅ Complete | Permission, RolePermission tables created; Prisma migration applied |
| Authorization Middleware | ✅ Complete | `backend/src/middleware/authorization.ts` with `requireRole()`, `requirePermission()`, `checkRecordAccess()`, `getUserPermissions()` |
| Auth Service | ⚠️ Partial | Defaults to RECRUITER role; needs validation for CANDIDATE-only public signup |
| Auth Middleware | ✅ Complete | JWT validation via `authMiddleware`; attaches `req.userId` |
| JWT Token | ⚠️ Partial | Includes `userId`, `email`; needs `role` field in payload for faster authorization checks |
| User Model | ⚠️ Partial | Has `role` field; missing `candidateId` (for CANDIDATE users), recruiter assignment tracking |
| Candidate Model | ⚠️ Partial | No association to recruiter; needs `recruiterId` field |
| Interview Model | ⚠️ Partial | Has `interviewerId`; correct for assignment validation |
| Application Model | ⚠️ Partial | No recruiter tracking; may need `recruiterId` for filtering |

---

## Required Schema Modifications

**Must be completed before Task 1 of Phase 2:**

### 1. Update User Model

```prisma
model User {
  id           String     @id @default(cuid())
  email        String     @unique
  password     String
  firstName    String
  lastName     String
  role         String     @default("RECRUITER")  // CANDIDATE | HR | RECRUITER | INTERVIEWER | ADMIN
  candidateId  String?    // For CANDIDATE users to link to Candidate profile
  recruiter    Recruiter? // One-to-one relation for RECRUITER role
  interviewer  Interviewer? // One-to-one relation for INTERVIEWER role
  isActive     Boolean    @default(true)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  
  // Relations
  interviews   Interview[] @relation("InterviewerInterviews")
  createdJobs  Job[]
  createdCandidates Candidate[]
  
  @@map("users")
}
```

### 2. Add Recruiter Model

```prisma
model Recruiter {
  id              String     @id @default(cuid())
  userId          String     @unique
  user            User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  assignedCandidates RecruiterCandidateAssignment[]
  assignedJobs    RecruiterJobAssignment[]
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt
  
  @@map("recruiters")
  @@index([userId])
}
```

### 3. Add Interviewer Model

```prisma
model Interviewer {
  id              String     @id @default(cuid())
  userId          String     @unique
  user            User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  department      String?    // Department interviewer is assigned to
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt
  
  @@map("interviewers")
  @@index([userId])
}
```

### 4. Add RecruiterCandidateAssignment Model

```prisma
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

### 5. Update Candidate Model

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
  skills      String?  // JSON
  experience  Int?
  score       Float?
  status      String   @default("NEW")
  notes       String?
  createdBy   String
  creator     User     @relation(fields: [createdBy], references: [id])
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Relations
  applications Application[]
  screenings   ScreeningResult[]
  interviews   Interview[]
  recruiterAssignments RecruiterCandidateAssignment[]
  
  @@map("candidates")
  @@index([status])
  @@index([createdAt])
}
```

### 6. Add RecruiterJobAssignment Model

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

### 7. Update Job Model

```prisma
model Job {
  // ... existing fields ...
  recruiters  RecruiterJobAssignment[]
  // ... rest of model ...
}
```

---

## Permission Architecture

### Permission Source Strategy

**Authoritative Source:** Database-backed (Permission + RolePermission tables created in Phase 1).

**Fallback Strategy:** In-memory role-permission map during development/testing when database is unavailable.

**Implementation Approach:**
1. **Task 1** — Seed Permission and RolePermission tables with 20 permissions and 5 roles.
2. **Task 2** — Create `PermissionService.getPermissionsByRole(role)` that queries database with in-memory fallback.
3. **All auth middleware** — Uses `PermissionService` (database-backed with fallback).
4. **Never use only in-memory map** — Always attempt database first; only fall back if query fails.

### Role-Permission Matrix (to be seeded in Task 1)

| Permission | CANDIDATE | HR | RECRUITER | INTERVIEWER | ADMIN |
|------------|-----------|----|-----------|----|-------|
| view_own_profile | ✓ | ✓ | ✓ | ✓ | ✓ |
| view_own_applications | ✓ | ✓ | ✓ | - | ✓ |
| view_own_interviews | ✓ | ✓ | ✓ | ✓ | ✓ |
| apply_to_jobs | ✓ | - | - | - | - |
| browse_published_jobs | ✓ | ✓ | ✓ | - | ✓ |
| create_jobs | - | ✓ | ✓ | - | ✓ |
| edit_jobs | - | ✓ | ✓ | - | ✓ |
| view_assigned_candidates | - | ✓ | ✓ | - | ✓ |
| view_all_candidates | - | ✓ | - | - | ✓ |
| screen_candidates | - | ✓ | ✓ | - | ✓ |
| schedule_interviews | - | ✓ | ✓ | - | ✓ |
| manage_pipeline | - | ✓ | ✓ | - | ✓ |
| view_analytics | - | ✓ | ✓ | - | ✓ |
| create_offers | - | ✓ | ✓ | - | ✓ |
| submit_interview_feedback | - | - | - | ✓ | ✓ |
| view_assigned_interviews | - | ✓ | ✓ | ✓ | ✓ |
| manage_users | - | ✓ | - | - | ✓ |
| manage_roles_permissions | - | - | - | - | ✓ |
| view_audit_logs | - | ✓ | - | - | ✓ |
| send_communications | - | ✓ | ✓ | ✓ | ✓ |

---

## Role-Specific Data Access Rules

### CANDIDATE Role
- **Can Access:**
  - Own profile (Candidate record where `userId` matches)
  - Published jobs (Job where `status = 'OPEN'`)
  - Own applications (Application where `candidateId` matches)
  - Own interviews (Interview where `candidateId` matches)
- **Cannot Access:**
  - Other candidates' profiles
  - Other candidates' applications/interviews
  - Recruiter/internal notes and evaluations
  - Recruiter/interviewer analytics

### RECRUITER Role
- **Can Access:**
  - Assigned candidates only (Candidate via RecruiterCandidateAssignment)
  - Assigned jobs only (Job via RecruiterJobAssignment)
  - Applications from assigned candidates
  - Interviews for assigned candidates
  - Create/view their own communications to candidates
- **Cannot Access:**
  - Candidates assigned to other recruiters
  - Jobs assigned to other recruiters
  - HR-only analytics and settings
  - Other recruiter's notes and communications
  - User management or role assignments

### INTERVIEWER Role
- **Can Access:**
  - Assigned interviews only (Interview where `interviewerId` matches)
  - Candidate information for assigned interviews
  - Job descriptions for assigned interviews
  - Own feedback submissions
  - Own interview schedule and history
- **Cannot Access:**
  - Interviews assigned to other interviewers
  - Candidate profiles outside of assigned interviews
  - Recruiter operations
  - HR analytics or system settings

### HR Role
- **Can Access:**
  - All candidates (organization-wide view)
  - All jobs
  - All applications
  - All interviews
  - Organization-level analytics
  - Recruiter performance metrics
  - Audit logs
  - User management (create/modify HR, RECRUITER, INTERVIEWER roles only)
  - Recruitment settings
- **Cannot Access:**
  - System configuration (reserved for ADMIN)
  - Permission management
  - Role assignments for ADMIN users

### ADMIN Role
- **Can Access:**
  - All system data (users, roles, permissions, audit logs)
  - System configuration
  - Permission and role management
  - Audit trail of all actions
- **Business Rule Boundaries:**
  - Can view any data but respects data integrity (e.g., cannot change recruiter assignment retroactively without audit logging)
  - Cannot bypass authentication or session requirements
  - All actions logged to audit trail

---

## File Structure

**Schema & Database:**
- `backend/prisma/schema.prisma` — **Modified** — Add Recruiter, Interviewer, RecruiterCandidateAssignment, RecruiterJobAssignment models; update User, Candidate, Job models with relations.

**Backend Services & Middleware:**
- `backend/src/middleware/auth.ts` — **Modified** — Update JWT payload to include `role` for faster checks; update `authMiddleware` to attach `req.user` with role.
- `backend/src/middleware/authorization.ts` — **Already created Phase 1** — Will be used as-is; ensure `requireRole()` works with new models.
- `backend/src/services/auth.service.ts` — **Modified** — Validate CANDIDATE-only for public signup; create Recruiter/Interviewer profiles when roles assigned.
- `backend/src/services/permission.service.ts` — **Created in Task 1** — Database-backed permission queries with in-memory fallback.
- `backend/src/services/recruiter.service.ts` — **Created in Task 3** — Manage recruiter assignments to candidates/jobs.
- `backend/src/services/interviewer.service.ts` — **Created in Task 4** — Manage interviewer assignments.

**Route Files:**
- `backend/src/routes/candidate.routes.ts` — **Modified** — Add recruiter/candidate assignment validation.
- `backend/src/routes/job.routes.ts` — **Modified** — Add recruiter/job assignment validation.
- `backend/src/routes/interview.routes.ts` — **Modified** — Add interviewer assignment validation.
- `backend/src/routes/application.routes.ts` — **Modified** — Add recruiter filtering.
- `backend/src/routes/screening.routes.ts` — **Modified** — Add recruiter filtering.
- `backend/src/routes/analytics.routes.ts` — **Modified** — Role-based data access (HR-only).
- `backend/src/routes/admin.routes.ts` — **Created** — New routes for user/role/permission management (ADMIN-only).

**Tests:**
- `backend/src/tests/integration/auth-assignment.integration.test.ts` — Recruiter/interviewer assignment tests.
- `backend/src/tests/integration/candidate-isolation.integration.test.ts` — CANDIDATE data isolation tests.
- `backend/src/tests/integration/recruiter-isolation.integration.test.ts` — RECRUITER assignment validation tests.
- `backend/src/tests/integration/interviewer-isolation.integration.test.ts` — INTERVIEWER assignment validation tests.
- `backend/src/tests/integration/hr-permissions.integration.test.ts` — HR permission tests.
- `backend/src/tests/integration/admin-permissions.integration.test.ts` — ADMIN permission tests.
- `backend/src/tests/integration/all-roles-authorization.integration.test.ts` — Comprehensive end-to-end tests for all five roles.

---

## Task Breakdown

### Task 0: Apply Schema Modifications

**Files:**
- Modify: `backend/prisma/schema.prisma`

**Context:** Before any other Phase 2 work, the database schema must be updated with new models and relations to support strict data isolation.

---

- [ ] **Step 1: Add new models to Prisma schema**

Add the six models listed in "Required Schema Modifications" section above:
- Recruiter
- Interviewer
- RecruiterCandidateAssignment
- RecruiterJobAssignment
- Update User model (add `candidateId`, `recruiter`, `interviewer` relations)
- Update Candidate model (add `recruiterAssignments` relation)
- Update Job model (add `recruiters` relation)

**File:** `backend/prisma/schema.prisma`

---

- [ ] **Step 2: Run Prisma migration**

Run: `cd backend && npx prisma migrate dev --name add_recruiter_interviewer_assignment_models`

Expected: Migration succeeds, new tables created (recruiters, interviewers, recruiter_candidate_assignments, recruiter_job_assignments).

---

- [ ] **Step 3: Verify schema in SQLite**

Run: `cd backend && npx prisma studio` and verify tables exist.

---

- [ ] **Step 4: Commit schema changes**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations
git commit -m "feat: add recruiter and interviewer assignment models

- Add Recruiter model with relation to User
- Add Interviewer model with relation to User
- Add RecruiterCandidateAssignment for strict data isolation
- Add RecruiterJobAssignment for recruiter-specific job access
- Update User model with candidateId and relations
- Update Candidate and Job models with recruiter relations

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 1: Seed Permission Data (Database-Backed)

**Files:**
- Create: `backend/src/services/permission.service.ts`
- Create: `backend/src/seeds/permissions.seed.ts`
- Create: `backend/src/tests/services/permission.service.test.ts`

**Interfaces:**
- Produces: `seedPermissions(): Promise<void>` — Seed 20 Permission records and role-permission mappings.
- Produces: `getPermissionsByRole(role: string): Promise<string[]>` — Query permissions from database; fall back to in-memory map if DB unavailable.

---

- [ ] **Step 1: Write failing test for permission seeding**

**File:** `backend/src/tests/services/permission.service.test.ts`

```typescript
import { seedPermissions, getPermissionsByRole } from '@services/permission.service';
import { prisma } from '@config/database';

describe('Permission Service - Database-Backed', () => {
  beforeAll(async () => {
    await prisma.rolePermission.deleteMany({});
    await prisma.permission.deleteMany({});
  });

  it('should seed all 20 permissions with correct role assignments', async () => {
    await seedPermissions();

    const permissions = await prisma.permission.findMany();
    expect(permissions.length).toBe(20);

    const candidatePerms = await prisma.permission.findMany({
      where: {
        rolePermissions: { some: { role: 'CANDIDATE' } },
      },
    });
    expect(candidatePerms.length).toBeGreaterThan(0);
  });

  it('should query permissions by role from database', async () => {
    await seedPermissions();

    const candidatePerms = await getPermissionsByRole('CANDIDATE');
    expect(candidatePerms).toContain('view_own_profile');
    expect(candidatePerms).toContain('apply_to_jobs');
    expect(candidatePerms).not.toContain('create_jobs');

    const hrPerms = await getPermissionsByRole('HR');
    expect(hrPerms).toContain('manage_users');
    expect(hrPerms).toContain('view_audit_logs');
  });

  it('should fall back to in-memory map if database query fails', async () => {
    // Temporarily disable database (mock)
    const perms = await getPermissionsByRole('RECRUITER');
    expect(perms.length).toBeGreaterThan(0);
  });
});
```

---

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- permission.service.test.ts`
Expected: FAIL — Functions don't exist yet.

---

- [ ] **Step 3: Create `permission.service.ts`**

Export two functions:

```typescript
export async function seedPermissions(): Promise<void>
```

Seeds exactly 20 Permission records using the role-permission matrix in the spec, then creates RolePermission entries for each role-permission pair. Use Prisma transaction for atomicity.

```typescript
export async function getPermissionsByRole(role: string): Promise<string[]>
```

Query Permission + RolePermission tables, returning permission names for the role. Implement try/catch with fallback to in-memory map if database query fails:

```typescript
const inMemoryMap: Record<string, string[]> = {
  CANDIDATE: ['view_own_profile', 'view_own_applications', ...],
  RECRUITER: ['view_assigned_candidates', 'create_jobs', ...],
  HR: [...],
  INTERVIEWER: [...],
  ADMIN: [...],
};
```

---

- [ ] **Step 4: Create `permissions.seed.ts`**

Create a seed file that calls `seedPermissions()` so seeds can be run via `npm run seed`.

---

- [ ] **Step 5: Run test to verify it passes**

Run: `cd backend && npm test -- permission.service.test.ts`
Expected: PASS — Permissions seeded correctly, queries return expected permissions.

---

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/permission.service.ts
git add backend/src/seeds/permissions.seed.ts
git add backend/src/tests/services/permission.service.test.ts
git commit -m "feat: implement database-backed permission service

- Seed 20 permissions across 5 roles into Permission/RolePermission tables
- Implement getPermissionsByRole() with database query and in-memory fallback
- Add comprehensive permission service tests
- Ensure atomic seeding via Prisma transaction

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: Update JWT Token and Auth Middleware

**Files:**
- Modify: `backend/src/middleware/auth.ts`
- Modify: `backend/src/services/auth.service.ts`
- Test: `backend/src/tests/middleware/auth-jwt.test.ts`

**Interfaces:**
- Consumes: JWT generation and verification.
- Produces: JWT token now includes `role` field; `authMiddleware` attaches `req.user` object with `id`, `email`, `role`.

---

- [ ] **Step 1: Write test for JWT with role field**

```typescript
import { generateToken, verifyToken } from '@middleware/auth';

describe('JWT Token with Role', () => {
  it('should generate token with role field', () => {
    const token = generateToken('user-1', 'test@example.com', 'RECRUITER');
    const decoded = verifyToken(token);
    expect(decoded?.role).toBe('RECRUITER');
  });

  it('should attach req.user with role to request', async () => {
    const token = generateToken('user-1', 'test@example.com', 'HR');
    // Mock request
    const mockReq = { headers: { authorization: `Bearer ${token}` } };
    authMiddleware(mockReq as any, {} as any, () => {
      expect(mockReq.user?.role).toBe('HR');
    });
  });
});
```

---

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- auth-jwt.test.ts`
Expected: FAIL — JWT doesn't include role yet.

---

- [ ] **Step 3: Modify `auth.ts`**

Update `generateToken()` signature:

```typescript
export const generateToken = (userId: string, email: string, role: string) => {
  return jwt.sign({ userId, email, role }, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRE || '7d',
  });
};
```

Update `verifyToken()` to preserve role in decoded result.

Update `authMiddleware` to attach full `req.user` object:

```typescript
req.user = { id: decoded.userId, email: decoded.email, role: decoded.role };
```

---

- [ ] **Step 4: Modify `auth.service.ts`**

Update `register()` to:
1. If `role` not provided → default to `CANDIDATE`.
2. If `role = 'CANDIDATE'` → allow (public signup).
3. If `role` is not `CANDIDATE` → reject with "Public registration only allows CANDIDATE role".
4. Pass `role` to `generateToken()`.

Update `login()` to pass user role to `generateToken()`.

---

- [ ] **Step 5: Run test to verify it passes**

Run: `cd backend && npm test -- auth-jwt.test.ts`
Expected: PASS — JWT includes role; `req.user` has all fields.

---

- [ ] **Step 6: Commit**

```bash
git add backend/src/middleware/auth.ts
git add backend/src/services/auth.service.ts
git add backend/src/tests/middleware/auth-jwt.test.ts
git commit -m "feat: include role in JWT token and attach to req.user

- Update generateToken() to include role field
- Update authMiddleware to attach req.user with id, email, role
- Validate CANDIDATE-only for public registration
- Add JWT role tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 3: Implement Recruiter Assignment Validation

**Files:**
- Create: `backend/src/services/recruiter.service.ts`
- Modify: `backend/src/routes/candidate.routes.ts`
- Modify: `backend/src/routes/job.routes.ts`
- Create: `backend/src/tests/integration/recruiter-isolation.integration.test.ts`

**Interfaces:**
- Produces: `assignCandidateToRecruiter(recruiterId, candidateId): Promise<void>`.
- Produces: `isRecruiterAssignedToCandidate(recruiterId, candidateId): Promise<boolean>`.
- Produces: `isRecruiterAssignedToJob(recruiterId, jobId): Promise<boolean>`.

---

- [ ] **Step 1: Write failing tests for recruiter data isolation**

```typescript
describe('Recruiter Data Isolation', () => {
  it('should reject RECRUITER from accessing unassigned candidate', async () => {
    const recruiterToken = generateAuthToken({ role: 'RECRUITER', userId: 'rec-1' });
    const response = await request(app)
      .get('/api/candidates/cand-2')
      .set('Authorization', `Bearer ${recruiterToken}`);
    expect(response.status).toBe(403);
    expect(response.body.error).toMatch(/not assigned|no permission/i);
  });

  it('should allow RECRUITER to access assigned candidate', async () => {
    // First assign recruiter to candidate
    await assignCandidateToRecruiter('rec-1', 'cand-1');
    
    const recruiterToken = generateAuthToken({ role: 'RECRUITER', userId: 'rec-1' });
    const response = await request(app)
      .get('/api/candidates/cand-1')
      .set('Authorization', `Bearer ${recruiterToken}`);
    expect(response.status).toBe(200);
  });

  it('should allow HR to access all candidates', async () => {
    const hrToken = generateAuthToken({ role: 'HR', userId: 'hr-1' });
    const response = await request(app)
      .get('/api/candidates/cand-1')
      .set('Authorization', `Bearer ${hrToken}`);
    expect(response.status).toBe(200);
  });
});
```

---

- [ ] **Step 2: Run tests to verify they fail**

---

- [ ] **Step 3: Create `recruiter.service.ts`**

```typescript
export async function assignCandidateToRecruiter(recruiterId: string, candidateId: string): Promise<void>
```

Create RecruiterCandidateAssignment record.

```typescript
export async function isRecruiterAssignedToCandidate(recruiterId: string, candidateId: string): Promise<boolean>
```

Query database for RecruiterCandidateAssignment match.

```typescript
export async function isRecruiterAssignedToJob(recruiterId: string, jobId: string): Promise<boolean>
```

Query database for RecruiterJobAssignment match.

---

- [ ] **Step 4: Update candidate routes**

Add middleware to GET `/:id` and PUT `/:id` that:
1. If role = RECRUITER → check `isRecruiterAssignedToCandidate()`.
2. If not assigned → return 403.
3. If assigned → proceed.
4. If role = HR or ADMIN → proceed (no check needed).

---

- [ ] **Step 5: Update job routes**

Add similar middleware to job routes checking `isRecruiterAssignedToJob()`.

---

- [ ] **Step 6: Run tests to verify they pass**

---

- [ ] **Step 7: Commit**

```bash
git add backend/src/services/recruiter.service.ts
git add backend/src/routes/candidate.routes.ts
git add backend/src/routes/job.routes.ts
git add backend/src/tests/integration/recruiter-isolation.integration.test.ts
git commit -m "feat: implement recruiter assignment validation

- Create RecruiterCandidateAssignment and RecruiterJobAssignment checks
- RECRUITER can only access assigned candidates/jobs
- HR/ADMIN can access all candidates/jobs
- Add recruiter isolation integration tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 4: Implement Interviewer Assignment Validation

**Files:**
- Create: `backend/src/services/interviewer.service.ts`
- Modify: `backend/src/routes/interview.routes.ts`
- Create: `backend/src/tests/integration/interviewer-isolation.integration.test.ts`

**Interfaces:**
- Produces: `isInterviewerAssignedToInterview(interviewerId, interviewId): Promise<boolean>`.

---

- [ ] **Step 1: Write failing test for interviewer isolation**

```typescript
describe('Interviewer Data Isolation', () => {
  it('should reject INTERVIEWER from accessing unassigned interview', async () => {
    // Create interview assigned to interviewer-2
    // Try to access as interviewer-1
    const token = generateAuthToken({ role: 'INTERVIEWER', userId: 'int-1' });
    const response = await request(app)
      .get('/api/interviews/interview-123')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
  });

  it('should allow INTERVIEWER to access assigned interview', async () => {
    // Create interview assigned to interviewer-1
    const token = generateAuthToken({ role: 'INTERVIEWER', userId: 'int-1' });
    const response = await request(app)
      .get('/api/interviews/interview-456')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
  });

  it('should allow INTERVIEWER to submit feedback on assigned interview', async () => {
    const token = generateAuthToken({ role: 'INTERVIEWER', userId: 'int-1' });
    const response = await request(app)
      .post('/api/interviews/interview-456/feedback')
      .set('Authorization', `Bearer ${token}`)
      .send({ feedbackScore: 4, feedbackNotes: 'Good' });
    expect(response.status).toBe(200);
  });
});
```

---

- [ ] **Step 2: Run tests to verify they fail**

---

- [ ] **Step 3: Create `interviewer.service.ts`**

```typescript
export async function isInterviewerAssignedToInterview(interviewerId: string, interviewId: string): Promise<boolean>
```

Query Interview table for matching `interviewerId` and `id`.

---

- [ ] **Step 4: Update interview routes**

Add middleware to:
- GET `/:id` — check interviewer assignment.
- POST `/:id/feedback` — check interviewer assignment.

---

- [ ] **Step 5: Run tests to verify they pass**

---

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/interviewer.service.ts
git add backend/src/routes/interview.routes.ts
git add backend/src/tests/integration/interviewer-isolation.integration.test.ts
git commit -m "feat: implement interviewer assignment validation

- INTERVIEWER can access only assigned interviews
- Can submit feedback on assigned interviews only
- Add interviewer isolation integration tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 5: Implement Candidate Data Isolation

**Files:**
- Modify: `backend/src/routes/candidate.routes.ts`
- Modify: `backend/src/routes/application.routes.ts`
- Create: `backend/src/tests/integration/candidate-isolation.integration.test.ts`

**Interfaces:**
- Produces: CANDIDATE role can only access own profile, applications, interviews.

---

- [ ] **Step 1: Write failing tests for candidate isolation**

```typescript
describe('Candidate Data Isolation', () => {
  it('should allow CANDIDATE to view own profile', async () => {
    const token = generateAuthToken({ role: 'CANDIDATE', userId: 'cand-1' });
    const response = await request(app)
      .get('/api/candidates/cand-1')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
  });

  it('should reject CANDIDATE from viewing another candidate profile', async () => {
    const token = generateAuthToken({ role: 'CANDIDATE', userId: 'cand-1' });
    const response = await request(app)
      .get('/api/candidates/cand-2')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
  });

  it('should allow CANDIDATE to browse published jobs', async () => {
    const token = generateAuthToken({ role: 'CANDIDATE', userId: 'cand-1' });
    const response = await request(app)
      .get('/api/jobs')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
    // Response should only include OPEN jobs
  });

  it('should allow CANDIDATE to view own applications', async () => {
    const token = generateAuthToken({ role: 'CANDIDATE', userId: 'cand-1' });
    const response = await request(app)
      .get('/api/applications?candidateId=cand-1')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
  });

  it('should reject CANDIDATE from viewing other candidate applications', async () => {
    const token = generateAuthToken({ role: 'CANDIDATE', userId: 'cand-1' });
    const response = await request(app)
      .get('/api/applications/app-2')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
  });
});
```

---

- [ ] **Step 2: Run tests to verify they fail**

---

- [ ] **Step 3: Update candidate routes**

Modify GET `/` to reject CANDIDATE role (candidates cannot list all candidates).

Modify GET `/:id` to:
- Allow CANDIDATE only if `req.user.id === req.params.id`.
- Return 403 if mismatch.

---

- [ ] **Step 4: Update application routes**

Modify GET `/` to:
- If CANDIDATE → filter to own applications only.
- If RECRUITER → filter to assigned candidates' applications.
- If HR/ADMIN → no filter (all applications).

Modify GET `/:id` to validate ownership (similar to candidate).

---

- [ ] **Step 5: Update job routes**

Modify GET `/` to:
- If CANDIDATE → return only `status = 'OPEN'` jobs.
- Else → return all jobs.

---

- [ ] **Step 6: Run tests to verify they pass**

---

- [ ] **Step 7: Commit**

```bash
git add backend/src/routes/candidate.routes.ts
git add backend/src/routes/application.routes.ts
git add backend/src/routes/job.routes.ts
git add backend/src/tests/integration/candidate-isolation.integration.test.ts
git commit -m "feat: implement strict candidate data isolation

- CANDIDATE can view own profile/applications/interviews only
- CANDIDATE cannot list all candidates or browse internal notes
- CANDIDATE can browse published jobs (OPEN status only)
- Query-level filtering for role-based data access

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 6: Implement HR Permissions

**Files:**
- Modify: `backend/src/routes/analytics.routes.ts`
- Create: `backend/src/routes/admin.routes.ts` (stub for HR user management)
- Create: `backend/src/tests/integration/hr-permissions.integration.test.ts`

**Interfaces:**
- Produces: HR can view analytics, manage users (create HR/RECRUITER/INTERVIEWER roles), view audit logs.
- Produces: HR cannot manage ADMIN roles or system permissions.

---

- [ ] **Step 1: Write failing tests for HR permissions**

```typescript
describe('HR Permissions', () => {
  it('should allow HR to view analytics', async () => {
    const token = generateAuthToken({ role: 'HR', userId: 'hr-1' });
    const response = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
  });

  it('should reject RECRUITER from viewing analytics', async () => {
    const token = generateAuthToken({ role: 'RECRUITER', userId: 'rec-1' });
    const response = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
  });

  it('should allow HR to view audit logs', async () => {
    const token = generateAuthToken({ role: 'HR', userId: 'hr-1' });
    const response = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
  });

  it('should reject non-HR from viewing audit logs', async () => {
    const token = generateAuthToken({ role: 'RECRUITER', userId: 'rec-1' });
    const response = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
  });
});
```

---

- [ ] **Step 2: Run tests to verify they fail**

---

- [ ] **Step 3: Create `admin.routes.ts`**

Create route file with endpoints:
- `GET /admin/audit-logs` — `requireRole('HR', 'ADMIN')`
- `POST /admin/users` — `requireRole('HR', 'ADMIN')` (create user)
- `GET /admin/users` — `requireRole('HR', 'ADMIN')`
- `PUT /admin/users/:id/role` — `requireRole('ADMIN')` (only ADMIN can assign roles)

---

- [ ] **Step 4: Update analytics routes**

Apply `requireRole('HR', 'ADMIN')` to all analytics endpoints.

---

- [ ] **Step 5: Run tests to verify they pass**

---

- [ ] **Step 6: Commit**

```bash
git add backend/src/routes/analytics.routes.ts
git add backend/src/routes/admin.routes.ts
git add backend/src/tests/integration/hr-permissions.integration.test.ts
git commit -m "feat: implement HR permissions

- HR can view analytics and audit logs
- HR can manage users (create HR/RECRUITER/INTERVIEWER roles)
- Only ADMIN can assign roles
- Add HR permission tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 7: Implement ADMIN Permissions

**Files:**
- Modify: `backend/src/routes/admin.routes.ts`
- Create: `backend/src/tests/integration/admin-permissions.integration.test.ts`

**Interfaces:**
- Produces: ADMIN can manage roles, permissions, system configuration, and view all audit logs.

---

- [ ] **Step 1: Write failing tests for admin permissions**

```typescript
describe('Admin Permissions', () => {
  it('should allow ADMIN to assign roles', async () => {
    const token = generateAuthToken({ role: 'ADMIN', userId: 'admin-1' });
    const response = await request(app)
      .put('/api/admin/users/user-1/role')
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'RECRUITER' });
    expect(response.status).toBe(200);
  });

  it('should reject HR from assigning roles', async () => {
    const token = generateAuthToken({ role: 'HR', userId: 'hr-1' });
    const response = await request(app)
      .put('/api/admin/users/user-1/role')
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'RECRUITER' });
    expect(response.status).toBe(403);
  });

  it('should allow ADMIN to view all audit logs', async () => {
    const token = generateAuthToken({ role: 'ADMIN', userId: 'admin-1' });
    const response = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
  });
});
```

---

- [ ] **Step 2: Run tests to verify they fail**

---

- [ ] **Step 3: Update `/api/admin/users/:id/role` endpoint**

Only allow ADMIN role:

```typescript
router.put('/users/:id/role', requireRole('ADMIN'), (req, res) => {
  // Update user role with audit logging
});
```

---

- [ ] **Step 4: Run tests to verify they pass**

---

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/admin.routes.ts
git add backend/src/tests/integration/admin-permissions.integration.test.ts
git commit -m "feat: implement admin permissions

- Only ADMIN can assign roles
- ADMIN can view all audit logs and system configuration
- Add admin permission tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 8: Comprehensive End-to-End Authorization Tests

**Files:**
- Create: `backend/src/tests/integration/all-roles-authorization.integration.test.ts`

**Context:** Full integration tests covering all five roles, all endpoints, and all data isolation rules.

---

- [ ] **Step 1: Write comprehensive integration tests**

Create test suite with these categories:

**Authentication & Session:**
- Missing JWT token → 401
- Invalid JWT token → 401
- Expired token → 401

**Candidate Role Tests:**
- Can POST `/auth/register` (create account)
- Can POST `/jobs/:id/apply` (apply to job)
- Can GET `/jobs` (view published jobs only)
- Cannot GET `/jobs/:id` if not published
- Can GET `/candidates/{own-id}` (view own profile)
- Cannot GET `/candidates/{other-id}` (403)
- Can GET `/applications` (own applications only)
- Cannot GET `/applications/{other}` (403)
- Cannot POST `/candidates` (403)
- Cannot POST `/jobs` (403)

**Recruiter Role Tests:**
- Can GET `/candidates` (only assigned)
- Cannot GET `/candidates/{unassigned}` (403)
- Can GET `/candidates/{assigned}` (200)
- Can POST `/candidates` (create new candidate)
- Can GET `/jobs` (assigned only)
- Can POST `/jobs` (create job)
- Can PATCH `/jobs/:id/status` (assigned only)
- Cannot POST `/admin/users` (403)
- Cannot GET `/analytics` (403)

**Interviewer Role Tests:**
- Can GET `/interviews/{assigned}` (200)
- Cannot GET `/interviews/{unassigned}` (403)
- Can POST `/interviews/{assigned}/feedback` (200)
- Cannot POST `/interviews/{unassigned}/feedback` (403)
- Cannot GET `/candidates` (403)
- Cannot POST `/jobs` (403)

**HR Role Tests:**
- Can GET `/analytics/dashboard` (200)
- Can GET `/admin/audit-logs` (200)
- Can POST `/admin/users` (create user)
- Can GET `/candidates` (all candidates)
- Can GET `/jobs` (all jobs)
- Cannot PUT `/admin/users/:id/role` (403) — ADMIN only

**Admin Role Tests:**
- Can PUT `/admin/users/:id/role` (assign roles)
- Can GET all system data
- Can view audit logs
- Can manage permissions

---

- [ ] **Step 2: Run tests to verify they pass**

Run: `cd backend && npm test -- all-roles-authorization.integration.test.ts`
Expected: All tests pass with all five roles properly isolated.

---

- [ ] **Step 3: Commit**

```bash
git add backend/src/tests/integration/all-roles-authorization.integration.test.ts
git commit -m "test: add comprehensive end-to-end authorization tests

- Full coverage of all five roles
- Test all endpoints and data isolation rules
- Verify 403 responses for unauthorized access
- Verify authentication and session handling

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 9: Authorization Audit Logging

**Files:**
- Modify: `backend/src/middleware/authorization.ts`
- Create: `backend/src/utils/audit.util.ts`
- Create: `backend/src/tests/utils/audit.util.test.ts`

**Interfaces:**
- Produces: All 401 and 403 responses logged with user ID, role, endpoint, and reason.

---

- [ ] **Step 1: Write tests for audit logging**

```typescript
describe('Audit Logging', () => {
  it('should log 403 responses with user role and endpoint', () => {
    // Mock logger, verify logAuthFailure called with correct fields
  });

  it('should log 401 responses for missing token', () => {
    // Verify unauthenticated request logged
  });
});
```

---

- [ ] **Step 2: Create `audit.util.ts`**

```typescript
export function logAuthFailure(
  userId: string | null,
  role: string | null,
  endpoint: string,
  method: string,
  reason: string
): void
```

Logs to console or logger with timestamp, fields, and severity level.

---

- [ ] **Step 3: Update authorization middleware**

Call `logAuthFailure()` in:
- `requireRole()` when role check fails.
- `checkRecordAccess()` when access denied.
- `authMiddleware` when token invalid.

---

- [ ] **Step 4: Run tests to verify they pass**

---

- [ ] **Step 5: Commit**

```bash
git add backend/src/middleware/authorization.ts
git add backend/src/utils/audit.util.ts
git add backend/src/tests/utils/audit.util.test.ts
git commit -m "feat: add authorization audit logging

- Log all 401 and 403 responses
- Include user, role, endpoint, and reason in logs
- Enable audit trail for compliance and debugging

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

## Review Focus

These five scenarios represent the most likely authorization bugs if not tested explicitly:

1. **Role mismatch attempting unauthorized endpoint** — CANDIDATE tries `POST /jobs`; must return 403 with permission message, never 404 or success. **Test in Task 8: Candidate Role Tests.**

2. **Recruiter accessing unassigned candidate** — RECRUITER with ID `rec-1` tries `GET /candidates/cand-2` where `rec-2` is the assigned recruiter; must return 403, never 200. **Test in Task 3 and Task 8: Recruiter Role Tests.**

3. **Interviewer accessing unassigned interview** — INTERVIEWER with ID `int-1` tries `GET /interviews/int-456` where `int-456` is assigned to `int-2`; must return 403. **Test in Task 4 and Task 8: Interviewer Role Tests.**

4. **Candidate accessing other candidate's data** — CANDIDATE with ID `cand-1` tries `GET /candidates/cand-2`; must return 403, never 200 or 404. **Test in Task 5 and Task 8: Candidate Role Tests.**

5. **HR attempting admin-only operation** — HR tries `PUT /admin/users/:id/role` to assign role; must return 403, as only ADMIN can assign roles. **Test in Task 6 and Task 8: HR Permission Tests.**

---

## Summary

**Phase 2 Revised Implementation Roadmap:**

| Task | Scope | Duration |
|------|-------|----------|
| **Task 0** | Apply schema modifications (new models, relations) | 1 hour |
| **Task 1** | Database-backed permission seeding | 2 hours |
| **Task 2** | JWT role field and auth middleware updates | 1.5 hours |
| **Task 3** | Recruiter assignment validation | 2 hours |
| **Task 4** | Interviewer assignment validation | 1.5 hours |
| **Task 5** | Candidate data isolation | 2 hours |
| **Task 6** | HR permissions | 1.5 hours |
| **Task 7** | Admin permissions | 1 hour |
| **Task 8** | Comprehensive authorization tests | 3 hours |
| **Task 9** | Audit logging | 1.5 hours |

**Total Estimated Duration:** 17-18 hours (2-3 days with testing).

**Expected Deliverables:**
- ✅ Strict data isolation for all five roles
- ✅ Recruiter and interviewer assignment validation
- ✅ Database-backed permission architecture with fallback
- ✅ 403 Forbidden responses for all unauthorized access
- ✅ Comprehensive audit logging for compliance
- ✅ 50+ integration tests covering all roles and scenarios
- ✅ Clean separation between role levels (no admin bypass of business rules)

---

## Implementation Notes

**Permission Source Decision:** Database-backed with in-memory fallback. This ensures:
- Single source of truth (Permission/RolePermission tables).
- No maintenance of duplicate permission lists.
- Graceful fallback if database temporarily unavailable.
- Clear audit trail of permission changes.

**Data Isolation Approach:** Query-level filtering, not just HTTP-layer. Ensures:
- Recruiters see only assigned data even if they bypass HTTP checks.
- CANDIDATE cannot enumerate other candidates by ID.
- Interviewers cannot access unassigned interviews via direct API calls.

**Authorization Flow:**
1. JWT authentication (existing `authMiddleware`).
2. Role-based endpoint access (`requireRole()` middleware).
3. Record-level ownership/assignment validation (in controller or dedicated middleware).
4. Query-level data filtering (Prisma where clauses).
5. Audit logging (all 401/403 responses).

**Frontend Work Explicitly Excluded:** Phase 2 is backend-only. Frontend dashboards and authentication flow are Phase 3 work.

---

**Ready for your review. Does this revised plan capture your requirements for strict data isolation and explicit permission architecture?**
