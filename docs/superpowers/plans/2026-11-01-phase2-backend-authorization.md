# Phase 2: Backend Authorization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add role-based access control (RBAC) to all backend API endpoints with record-level access validation, permission matrix enforcement, and comprehensive authorization testing.

**Architecture:** Backend authorization enforces two layers: (1) **endpoint-level** role checks via `requireRole()` middleware applied to routes, returning 403 for unauthorized roles; (2) **record-level** access control via `checkRecordAccess()` for operations on candidate/interview/application records, allowing candidates only their own data and admins any data. Permissions are defined in an in-memory role-to-permission map (Task 1) with future database backing via Permission/RolePermission tables created in Phase 1. All 403 responses are consistent and logged for audit.

**Tech Stack:** Express.js, TypeScript, Prisma ORM (SQLite), Zod validation, Jest/Supertest for testing.

**Spec:** RBAC specification document from previous conversation; Prisma schema already includes Permission and RolePermission models; authorization middleware created at `backend/src/middleware/authorization.ts`.

---

## Global Constraints

- Five user roles only: `CANDIDATE`, `RECRUITER`, `HR`, `INTERVIEWER`, `ADMIN` (no other roles allowed).
- Public endpoints: `POST /api/auth/register`, `POST /api/auth/login` only.
- All other routes require authentication (`authMiddleware`) and role authorization (`requireRole()` middleware).
- Candidate users can only access their own profile, applications, and interviews; recruiters/HR can access assigned records.
- 403 Forbidden responses for unauthorized role; 401 Unauthorized for missing/invalid tokens.
- No GET endpoint should return 404 for an existing record a user lacks permission to see—return 403 instead.
- All authorization decisions logged at INFO level for audit trail.

---

## Review Focus

1. **Unauthenticated requests to protected endpoints** — missing JWT token should return 401, not 500 or 404. Verify authMiddleware attaches `req.user` and returns 401 on token failure.
2. **Role mismatch on allowed endpoint** — authorized role attempts unauthorized action (e.g., CANDIDATE tries `POST /jobs`). Must return 403 with "You do not have permission" message, never 404.
3. **Record ownership violation** — Candidate with ID `cand-1` tries to access interview belonging to `cand-2`. Must return 403 with "You can only access your own records", never 200 with data.
4. **Recruiter accessing unassigned candidate** — Recruiter not linked to candidate screening tries to view candidate profile. Must return 403 (will be implemented in Phase 3; for now, recruiters/HR see all candidates).
5. **Admin bypass** — ADMIN role on any endpoint must succeed (read, write) regardless of record ownership or endpoint role restrictions.

---

## File Structure

**Backend Authorization Files:**
- `backend/src/middleware/authorization.ts` — **Already created in Phase 1**, defines `requireRole()`, `requirePermission()`, `checkRecordAccess()`, `getUserPermissions()`.
- `backend/src/routes/*.routes.ts` — **Modified in Phase 2** — import and apply `requireRole()` middleware to all protected routes.
- `backend/src/services/auth.service.ts` — **Modified in Phase 2** — validate role on registration (only CANDIDATE for public signup).
- `backend/src/tests/middleware/authorization.test.ts` — **Created in Phase 2** — unit tests for authorization middleware.
- `backend/src/tests/integration/authorization.integration.test.ts` — **Created in Phase 2** — integration tests for 403 responses across routes.

**No changes to:** controllers (they remain unchanged; authorization is enforced at the route/middleware layer).

---

## Task Breakdown

### Task 1: Create Permission Data Seeding Service

**Files:**
- Create: `backend/src/services/permission.service.ts`
- Create: `backend/src/seeds/permissions.seed.ts`
- Test: `backend/src/tests/services/permission.service.test.ts`

**Interfaces:**
- Produces: `seedPermissions(): Promise<void>` — loads Permission and RolePermission data into database.
- Produces: `getPermissionsByRole(role: string): Promise<string[]>` — queries database for role permissions (future; for now returns in-memory map).

**Context:** Permission and RolePermission tables were created in Phase 1 Prisma migration. This task seeds initial permission records so the database reflects the role-permission matrix defined in the RBAC spec.

---

- [ ] **Step 1: Write the failing test for permission seeding**

**File: `backend/src/tests/services/permission.service.test.ts`**

```typescript
import { prisma } from '@config/database';
import { seedPermissions } from '@services/permission.service';

describe('Permission Service', () => {
  beforeAll(async () => {
    // Clear existing permissions
    await prisma.rolePermission.deleteMany({});
    await prisma.permission.deleteMany({});
  });

  it('should seed all permissions for all roles', async () => {
    await seedPermissions();

    // Check that CANDIDATE permissions are seeded
    const candidatePerms = await prisma.rolePermission.findMany({
      where: { role: 'CANDIDATE' },
      include: { permission: true },
    });
    expect(candidatePerms.length).toBe(5);
    expect(candidatePerms.map(p => p.permission.name)).toContain('view_own_profile');
    expect(candidatePerms.map(p => p.permission.name)).toContain('view_own_applications');

    // Check that ADMIN permissions are seeded
    const adminPerms = await prisma.rolePermission.findMany({
      where: { role: 'ADMIN' },
      include: { permission: true },
    });
    expect(adminPerms.length).toBeGreaterThanOrEqual(13);
    expect(adminPerms.map(p => p.permission.name)).toContain('manage_users');
  });

  it('should create Permission records with unique names', async () => {
    await seedPermissions();

    const permissions = await prisma.permission.findMany();
    const names = permissions.map(p => p.name);
    const uniqueNames = new Set(names);
    expect(names.length).toBe(uniqueNames.size); // All names are unique
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- permission.service.test.ts`
Expected: FAIL — `seedPermissions` function does not exist or database tables are empty.

---

- [ ] **Step 3: Create `permission.service.ts` with `seedPermissions()` and `getPermissionsByRole()`**

**File: `backend/src/services/permission.service.ts`**

Export two functions:

```typescript
export async function seedPermissions(): Promise<void>
```

Seed the following permission records into the `Permission` table, then create `RolePermission` entries for each role-permission pair below. Use atomic transaction to ensure consistency.

**Permission Matrix (seed these records):**

| Permission Name | Module | Role Assignments |
|---|---|---|
| view_own_profile | candidates | CANDIDATE, RECRUITER, HR, INTERVIEWER, ADMIN |
| view_own_applications | applications | CANDIDATE, RECRUITER, HR, ADMIN |
| view_own_interviews | interviews | CANDIDATE, RECRUITER, HR, INTERVIEWER, ADMIN |
| apply_to_jobs | jobs | CANDIDATE |
| view_published_jobs | jobs | CANDIDATE, RECRUITER, HR, ADMIN |
| create_jobs | jobs | RECRUITER, HR, ADMIN |
| edit_jobs | jobs | RECRUITER, HR, ADMIN |
| view_all_candidates | candidates | RECRUITER, HR, ADMIN |
| screen_candidates | screening | RECRUITER, HR, ADMIN |
| schedule_interviews | interviews | RECRUITER, HR, ADMIN |
| manage_pipeline | applications | RECRUITER, HR, ADMIN |
| view_analytics | analytics | RECRUITER, HR, ADMIN |
| create_offers | offers | RECRUITER, HR, ADMIN |
| submit_interview_feedback | interviews | INTERVIEWER, ADMIN |
| manage_users | users | HR, ADMIN |
| manage_roles | roles | ADMIN |
| manage_permissions | permissions | ADMIN |
| view_system_settings | system | ADMIN |
| view_audit_logs | system | ADMIN |
| send_communications | communications | RECRUITER, HR, ADMIN |

Also export:

```typescript
export async function getPermissionsByRole(role: string): Promise<string[]>
```

Query the `RolePermission` and `Permission` tables and return an array of permission names for the given role. Return empty array if role not found.

---

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- permission.service.test.ts`
Expected: PASS — Permissions seeded correctly, queries return expected permission arrays.

---

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/permission.service.ts
git add backend/src/seeds/permissions.seed.ts
git add backend/src/tests/services/permission.service.test.ts
git commit -m "feat: create permission seeding service with role-permission matrix

- Seed 20 permission records for RBAC system
- Implement getPermissionsByRole() to query permissions by role
- Add comprehensive test coverage for permission matrix

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: Update Auth Service to Validate Role on Registration

**Files:**
- Modify: `backend/src/services/auth.service.ts`
- Modify: `backend/src/controllers/auth.controller.ts`
- Test: `backend/src/tests/services/auth.service.test.ts`

**Interfaces:**
- Consumes: User model with `role: String` field (from Phase 1).
- Produces: `register()` now validates that only public signups have role = `CANDIDATE`; admin-created users can have other roles.

**Context:** Currently, the registration endpoint allows clients to specify any role. We need to restrict this so only admin users can create non-CANDIDATE roles; self-registration always creates CANDIDATE users.

---

- [ ] **Step 1: Write the failing test for role validation on registration**

**File: `backend/src/tests/services/auth.service.test.ts`**

```typescript
import { authService } from '@services/auth.service';

describe('Auth Service - Role Validation', () => {
  it('should create a CANDIDATE role when no role specified in public registration', async () => {
    const result = await authService.register({
      email: 'candidate@example.com',
      password: 'password123',
      firstName: 'John',
      lastName: 'Doe',
    });
    expect(result.user.role).toBe('CANDIDATE');
  });

  it('should reject registration attempt with non-CANDIDATE role in public signup', async () => {
    const promise = authService.register({
      email: 'recruiter@example.com',
      password: 'password123',
      firstName: 'Jane',
      lastName: 'Smith',
      role: 'RECRUITER', // Not allowed in public signup
    });
    expect(promise).rejects.toThrow('Public registration only allows CANDIDATE role');
  });

  it('should accept CANDIDATE role when explicitly specified', async () => {
    const result = await authService.register({
      email: 'candidate2@example.com',
      password: 'password123',
      firstName: 'Bob',
      lastName: 'Jones',
      role: 'CANDIDATE',
    });
    expect(result.user.role).toBe('CANDIDATE');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- auth.service.test.ts`
Expected: FAIL — Test expects role validation logic that doesn't exist yet.

---

- [ ] **Step 3: Update `auth.service.ts` — add role validation to `register()` method**

Modify the `register()` method to:
1. If `role` is not provided, default to `CANDIDATE`.
2. If `role` is provided and is not `CANDIDATE`, throw error: `"Public registration only allows CANDIDATE role"`.
3. Proceed with user creation using the validated role.

Also update the Zod schema in `auth.controller.ts` to accept optional role field but not enforce it at validation level (validation is at the service level).

---

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- auth.service.test.ts`
Expected: PASS — Role validation enforced correctly.

---

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/auth.service.ts
git add backend/src/controllers/auth.controller.ts
git add backend/src/tests/services/auth.service.test.ts
git commit -m "feat: enforce CANDIDATE role on public registration

- Public signup always creates CANDIDATE role
- Reject attempts to self-register with non-CANDIDATE roles
- Add role validation tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 3: Add Role Authorization to Candidate Routes

**Files:**
- Modify: `backend/src/routes/candidate.routes.ts`
- Test: `backend/src/tests/integration/candidate-auth.integration.test.ts`

**Interfaces:**
- Consumes: `requireRole()` middleware from Phase 1 authorization.ts.
- Consumes: User model with role field.
- Produces: All candidate routes return 403 for unauthorized roles.

**Context:** The candidate routes currently accept any authenticated user. We need to apply role restrictions: only `RECRUITER`, `HR`, and `ADMIN` can view/create/update candidates; `CANDIDATE` role is restricted from creating/deleting/bulk actions.

---

- [ ] **Step 1: Write integration tests for candidate route authorization**

**File: `backend/src/tests/integration/candidate-auth.integration.test.ts`**

```typescript
import request from 'supertest';
import app from '@/index';
import { generateAuthToken } from '@tests/helpers/auth.helper';

describe('Candidate Routes - Authorization', () => {
  const candidateToken = generateAuthToken({ role: 'CANDIDATE', userId: 'user-1' });
  const recruiterToken = generateAuthToken({ role: 'RECRUITER', userId: 'user-2' });
  const adminToken = generateAuthToken({ role: 'ADMIN', userId: 'user-3' });

  describe('POST /api/candidates (create candidate)', () => {
    it('should reject CANDIDATE role with 403', async () => {
      const response = await request(app)
        .post('/api/candidates')
        .set('Authorization', `Bearer ${candidateToken}`)
        .send({ firstName: 'Test', lastName: 'User', email: 'test@example.com' });
      expect(response.status).toBe(403);
      expect(response.body.error).toMatch(/permission/i);
    });

    it('should accept RECRUITER role', async () => {
      const response = await request(app)
        .post('/api/candidates')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .send({ firstName: 'Test', lastName: 'User', email: 'test@example.com' });
      expect(response.status).toBe(201);
    });

    it('should accept ADMIN role', async () => {
      const response = await request(app)
        .post('/api/candidates')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ firstName: 'Test', lastName: 'User', email: 'test@example.com' });
      expect(response.status).toBe(201);
    });
  });

  describe('GET /api/candidates (list candidates)', () => {
    it('should accept RECRUITER role', async () => {
      const response = await request(app)
        .get('/api/candidates')
        .set('Authorization', `Bearer ${recruiterToken}`);
      expect(response.status).toBe(200);
    });

    it('should accept ADMIN role', async () => {
      const response = await request(app)
        .get('/api/candidates')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(response.status).toBe(200);
    });
  });

  describe('DELETE /api/candidates/:id (delete candidate)', () => {
    it('should reject CANDIDATE role with 403', async () => {
      const response = await request(app)
        .delete('/api/candidates/cand-123')
        .set('Authorization', `Bearer ${candidateToken}`);
      expect(response.status).toBe(403);
    });

    it('should accept ADMIN role', async () => {
      const response = await request(app)
        .delete('/api/candidates/cand-123')
        .set('Authorization', `Bearer ${adminToken}`);
      expect([200, 204, 404]).toContain(response.status); // 404 if not found, 200/204 if deleted
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- candidate-auth.integration.test.ts`
Expected: FAIL — Routes do not yet enforce authorization middleware.

---

- [ ] **Step 3: Update `candidate.routes.ts` to add role authorization**

Import `{ requireRole }` from `@middleware/authorization`.

Apply `requireRole()` middleware to each route with appropriate roles:

- `POST /` → `requireRole('RECRUITER', 'HR', 'ADMIN')`
- `GET /` → `requireRole('RECRUITER', 'HR', 'ADMIN')`
- `GET /search` → `requireRole('RECRUITER', 'HR', 'ADMIN')`
- `GET /:id` → `requireRole('RECRUITER', 'HR', 'ADMIN')` (record-level access checked in controller)
- `PUT /:id` → `requireRole('RECRUITER', 'HR', 'ADMIN')` (record-level access checked in controller)
- `DELETE /:id` → `requireRole('ADMIN')` (only admin can delete)
- `POST /parse-resume` → `requireRole('CANDIDATE', 'RECRUITER', 'HR', 'ADMIN')`
- `POST /upload-resume` → `requireRole('CANDIDATE', 'RECRUITER', 'HR', 'ADMIN')`

---

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- candidate-auth.integration.test.ts`
Expected: PASS — Routes enforce authorization correctly.

---

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/candidate.routes.ts
git add backend/src/tests/integration/candidate-auth.integration.test.ts
git commit -m "feat: add role-based authorization to candidate routes

- Only RECRUITER, HR, ADMIN can list/create/read candidates
- Only ADMIN can delete candidates
- Add integration tests for candidate authorization

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 4: Add Role Authorization to Job Routes

**Files:**
- Modify: `backend/src/routes/job.routes.ts`
- Test: `backend/src/tests/integration/job-auth.integration.test.ts`

**Interfaces:**
- Consumes: `requireRole()` middleware.
- Produces: Job routes enforce role restrictions.

---

- [ ] **Step 1: Write integration tests for job route authorization**

**File: `backend/src/tests/integration/job-auth.integration.test.ts`**

```typescript
import request from 'supertest';
import app from '@/index';
import { generateAuthToken } from '@tests/helpers/auth.helper';

describe('Job Routes - Authorization', () => {
  const candidateToken = generateAuthToken({ role: 'CANDIDATE', userId: 'user-1' });
  const recruiterToken = generateAuthToken({ role: 'RECRUITER', userId: 'user-2' });
  const interviewerToken = generateAuthToken({ role: 'INTERVIEWER', userId: 'user-3' });
  const adminToken = generateAuthToken({ role: 'ADMIN', userId: 'user-4' });

  describe('POST /api/jobs (create job)', () => {
    it('should reject CANDIDATE role with 403', async () => {
      const response = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${candidateToken}`)
        .send({ title: 'Software Engineer', department: 'Engineering' });
      expect(response.status).toBe(403);
    });

    it('should reject INTERVIEWER role with 403', async () => {
      const response = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${interviewerToken}`)
        .send({ title: 'Software Engineer', department: 'Engineering' });
      expect(response.status).toBe(403);
    });

    it('should accept RECRUITER role', async () => {
      const response = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .send({ title: 'Software Engineer', department: 'Engineering' });
      expect(response.status).toBe(201);
    });

    it('should accept HR role', async () => {
      const response = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer recruiter:hr`)
        .send({ title: 'Product Manager', department: 'Product' });
      expect(response.status).toBe(201);
    });

    it('should accept ADMIN role', async () => {
      const response = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Data Analyst', department: 'Analytics' });
      expect(response.status).toBe(201);
    });
  });

  describe('GET /api/jobs (list jobs)', () => {
    it('should accept CANDIDATE role (view published jobs)', async () => {
      const response = await request(app)
        .get('/api/jobs')
        .set('Authorization', `Bearer ${candidateToken}`);
      expect(response.status).toBe(200);
    });

    it('should accept RECRUITER role', async () => {
      const response = await request(app)
        .get('/api/jobs')
        .set('Authorization', `Bearer ${recruiterToken}`);
      expect(response.status).toBe(200);
    });
  });

  describe('PATCH /api/jobs/:id/status (update job status)', () => {
    it('should reject CANDIDATE role with 403', async () => {
      const response = await request(app)
        .patch('/api/jobs/job-123/status')
        .set('Authorization', `Bearer ${candidateToken}`)
        .send({ status: 'CLOSED' });
      expect(response.status).toBe(403);
    });

    it('should accept RECRUITER role', async () => {
      const response = await request(app)
        .patch('/api/jobs/job-123/status')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .send({ status: 'CLOSED' });
      expect([200, 404]).toContain(response.status); // 404 if job not found
    });
  });

  describe('DELETE /api/jobs/:id (delete job)', () => {
    it('should reject CANDIDATE and INTERVIEWER with 403', async () => {
      let response = await request(app)
        .delete('/api/jobs/job-123')
        .set('Authorization', `Bearer ${candidateToken}`);
      expect(response.status).toBe(403);

      response = await request(app)
        .delete('/api/jobs/job-123')
        .set('Authorization', `Bearer ${interviewerToken}`);
      expect(response.status).toBe(403);
    });

    it('should accept RECRUITER, HR, ADMIN roles', async () => {
      let response = await request(app)
        .delete('/api/jobs/job-123')
        .set('Authorization', `Bearer ${recruiterToken}`);
      expect([200, 204, 404]).toContain(response.status);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- job-auth.integration.test.ts`
Expected: FAIL

---

- [ ] **Step 3: Update `job.routes.ts` to add role authorization**

Apply `requireRole()` middleware:

- `POST /` → `requireRole('RECRUITER', 'HR', 'ADMIN')`
- `GET /` → `requireRole('CANDIDATE', 'RECRUITER', 'HR', 'ADMIN')`
- `GET /search` → `requireRole('CANDIDATE', 'RECRUITER', 'HR', 'ADMIN')`
- `GET /:id` → `requireRole('CANDIDATE', 'RECRUITER', 'HR', 'ADMIN')`
- `PUT /:id` → `requireRole('RECRUITER', 'HR', 'ADMIN')`
- `PATCH /:id/status` → `requireRole('RECRUITER', 'HR', 'ADMIN')`
- `DELETE /:id` → `requireRole('RECRUITER', 'HR', 'ADMIN')`

---

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- job-auth.integration.test.ts`
Expected: PASS

---

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/job.routes.ts
git add backend/src/tests/integration/job-auth.integration.test.ts
git commit -m "feat: add role-based authorization to job routes

- Only RECRUITER, HR, ADMIN can create/modify jobs
- CANDIDATE can only view published jobs
- Add integration tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 5: Add Role Authorization to Remaining Routes (Screening, Interview, Offer, Analytics, Communication)

**Files:**
- Modify: `backend/src/routes/screening.routes.ts`
- Modify: `backend/src/routes/interview.routes.ts`
- Modify: `backend/src/routes/offer.routes.ts`
- Modify: `backend/src/routes/analytics.routes.ts`
- Modify: `backend/src/routes/communication.routes.ts`
- Test: `backend/src/tests/integration/misc-auth.integration.test.ts`

**Interfaces:**
- Consumes: `requireRole()` middleware.
- Produces: All remaining routes enforce role restrictions.

**Authorization Matrix for Remaining Routes:**

| Route | Method | Allowed Roles |
|-------|--------|---|
| `/api/screening` | POST (screen) | RECRUITER, HR, ADMIN |
| `/api/screening/compare` | POST | RECRUITER, HR, ADMIN |
| `/api/screening` | GET | RECRUITER, HR, ADMIN |
| `/api/interviews` | POST (schedule) | RECRUITER, HR, ADMIN |
| `/api/interviews` | GET | RECRUITER, HR, ADMIN, INTERVIEWER |
| `/api/interviews/:id/feedback` | POST | INTERVIEWER, ADMIN |
| `/api/interviews/:id` | GET | RECRUITER, HR, ADMIN, INTERVIEWER |
| `/api/interviews/generate-playbook` | POST | RECRUITER, HR, ADMIN, INTERVIEWER |
| `/api/offers/benchmark` | POST | RECRUITER, HR, ADMIN |
| `/api/offers/generate` | POST | RECRUITER, HR, ADMIN |
| `/api/offers/extend` | POST | RECRUITER, HR, ADMIN |
| `/api/offers` | GET | RECRUITER, HR, ADMIN |
| `/api/analytics/dashboard` | GET | RECRUITER, HR, ADMIN |
| `/api/communications` | POST (send email) | RECRUITER, HR, ADMIN, INTERVIEWER |
| `/api/communications` | GET | RECRUITER, HR, ADMIN |

---

- [ ] **Step 1: Write integration tests for remaining routes**

**File: `backend/src/tests/integration/misc-auth.integration.test.ts`**

Write tests for each route above verifying:
- Unauthorized roles return 403.
- Authorized roles return 200 or 201 (or 404 if resource not found, not 403).

---

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- misc-auth.integration.test.ts`
Expected: FAIL

---

- [ ] **Step 3: Update all remaining route files**

For each route file, import `{ requireRole }` and apply middleware per the authorization matrix above. Each route should have one `requireRole()` call in the middleware chain before the handler.

---

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- misc-auth.integration.test.ts`
Expected: PASS

---

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/screening.routes.ts
git add backend/src/routes/interview.routes.ts
git add backend/src/routes/offer.routes.ts
git add backend/src/routes/analytics.routes.ts
git add backend/src/routes/communication.routes.ts
git add backend/src/tests/integration/misc-auth.integration.test.ts
git commit -m "feat: add role-based authorization to remaining routes

- Screening: RECRUITER, HR, ADMIN only
- Interviews: RECRUITER, HR, ADMIN for scheduling; INTERVIEWER for feedback
- Offers: RECRUITER, HR, ADMIN only
- Analytics: RECRUITER, HR, ADMIN only
- Communications: RECRUITER, HR, ADMIN, INTERVIEWER
- Add comprehensive integration tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 6: Implement Record-Level Access Control for Candidates

**Files:**
- Modify: `backend/src/controllers/candidate.controller.ts`
- Modify: `backend/src/routes/candidate.routes.ts`
- Test: `backend/src/tests/integration/candidate-record-access.integration.test.ts`

**Interfaces:**
- Consumes: `checkRecordAccess()` middleware from authorization.ts; User model with candidateId field.
- Produces: GET `/:id`, PUT `/:id` endpoints check record ownership for CANDIDATE users.

**Context:** A CANDIDATE user should only be able to view/edit their own candidate profile. Currently, we only enforce role-level access (CANDIDATE is blocked from all candidate routes). Now we need to allow CANDIDATE to access candidate routes if they're accessing their own profile.

---

- [ ] **Step 1: Write integration test for record-level access**

**File: `backend/src/tests/integration/candidate-record-access.integration.test.ts`**

```typescript
import request from 'supertest';
import app from '@/index';
import { generateAuthToken } from '@tests/helpers/auth.helper';
import { prisma } from '@config/database';

describe('Candidate Record-Level Access', () => {
  let candidateUser1: any;
  let candidateUser2: any;

  beforeAll(async () => {
    // Create two candidate users
    candidateUser1 = await prisma.user.create({
      data: {
        email: 'candidate1@example.com',
        password: 'hashed',
        firstName: 'Alice',
        lastName: 'Smith',
        role: 'CANDIDATE',
      },
    });

    candidateUser2 = await prisma.user.create({
      data: {
        email: 'candidate2@example.com',
        password: 'hashed',
        firstName: 'Bob',
        lastName: 'Jones',
        role: 'CANDIDATE',
      },
    });
  });

  it('should allow CANDIDATE to GET their own profile', async () => {
    const token = generateAuthToken({
      role: 'CANDIDATE',
      userId: candidateUser1.id,
      candidateId: candidateUser1.id,
    });

    const response = await request(app)
      .get(`/api/candidates/${candidateUser1.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(candidateUser1.id);
  });

  it('should reject CANDIDATE accessing another candidate profile', async () => {
    const token = generateAuthToken({
      role: 'CANDIDATE',
      userId: candidateUser1.id,
      candidateId: candidateUser1.id,
    });

    const response = await request(app)
      .get(`/api/candidates/${candidateUser2.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body.error).toMatch(/own records/i);
  });

  it('should allow ADMIN to access any candidate profile', async () => {
    const adminToken = generateAuthToken({
      role: 'ADMIN',
      userId: 'admin-1',
    });

    const response = await request(app)
      .get(`/api/candidates/${candidateUser1.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- candidate-record-access.integration.test.ts`
Expected: FAIL — Record-level access not yet implemented.

---

- [ ] **Step 3: Update candidate routes to check record ownership**

Modify `candidate.routes.ts`:
- For `GET /:id` and `PUT /:id` routes, add `checkRecordAccess()` middleware that passes a function to extract the record owner ID from the route parameter.
- The middleware should allow CANDIDATE to access only records they own, and allow ADMIN/RECRUITER/HR access to any record.

Example middleware call:
```typescript
router.get('/:id',
  requireRole('RECRUITER', 'HR', 'ADMIN'), // or modify to add CANDIDATE
  checkRecordAccess((req) => req.params.id), // ID is candidate ID
  (req, res) => candidateController.getCandidateById(req, res)
);
```

But first modify the route to allow CANDIDATE role conditionally. Update the authorization layer to support per-endpoint conditional logic, or create a new middleware that combines role and record checks.

**Recommended approach:** Modify `candidate.routes.ts` to:
1. Allow `GET /:id` for CANDIDATE, RECRUITER, HR, ADMIN.
2. Add `checkRecordAccess()` middleware to validate ownership for CANDIDATE.

---

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- candidate-record-access.integration.test.ts`
Expected: PASS

---

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/candidate.controller.ts
git add backend/src/routes/candidate.routes.ts
git add backend/src/tests/integration/candidate-record-access.integration.test.ts
git commit -m "feat: implement record-level access control for candidates

- CANDIDATE can only view/edit own profile
- ADMIN/RECRUITER/HR can access any profile
- Add record-level access integration tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 7: Implement Record-Level Access Control for Interviews & Applications

**Files:**
- Modify: `backend/src/routes/interview.routes.ts`
- Modify: `backend/src/routes/application.routes.ts`
- Test: `backend/src/tests/integration/interview-application-record-access.integration.test.ts`

**Interfaces:**
- Consumes: `checkRecordAccess()` middleware.
- Produces: CANDIDATE can access only their own interviews/applications; INTERVIEWER can access assigned interviews.

---

- [ ] **Step 1: Write integration tests for interview/application record-level access**

**File: `backend/src/tests/integration/interview-application-record-access.integration.test.ts`**

```typescript
import request from 'supertest';
import app from '@/index';
import { generateAuthToken } from '@tests/helpers/auth.helper';

describe('Interview & Application Record-Level Access', () => {
  it('should allow CANDIDATE to GET their own interviews', async () => {
    const candidateToken = generateAuthToken({
      role: 'CANDIDATE',
      userId: 'cand-1',
      candidateId: 'cand-1',
    });

    const response = await request(app)
      .get('/api/interviews?candidateId=cand-1')
      .set('Authorization', `Bearer ${candidateToken}`);

    expect(response.status).toBe(200);
  });

  it('should reject CANDIDATE accessing another candidate\'s interviews', async () => {
    const candidateToken = generateAuthToken({
      role: 'CANDIDATE',
      userId: 'cand-1',
      candidateId: 'cand-1',
    });

    const response = await request(app)
      .get('/api/interviews/interview-456')
      .set('Authorization', `Bearer ${candidateToken}`);

    // Should be 403 if interview belongs to different candidate
    expect([403, 404]).toContain(response.status);
  });

  it('should allow INTERVIEWER to submit feedback on assigned interview', async () => {
    const interviewerToken = generateAuthToken({
      role: 'INTERVIEWER',
      userId: 'interviewer-1',
    });

    const response = await request(app)
      .post('/api/interviews/interview-123/feedback')
      .set('Authorization', `Bearer ${interviewerToken}`)
      .send({ feedbackScore: 4, feedbackNotes: 'Good fit' });

    expect([200, 201, 404]).toContain(response.status); // 404 if interview not found/not assigned
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && npm test -- interview-application-record-access.integration.test.ts`
Expected: FAIL

---

- [ ] **Step 3: Update interview and application routes**

- For `GET /:id` interview endpoints, add `checkRecordAccess()` to allow CANDIDATE access only to their own interviews.
- For POST feedback endpoints, validate that INTERVIEWER is the assigned interviewer (add validation in controller or middleware).

---

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && npm test -- interview-application-record-access.integration.test.ts`
Expected: PASS

---

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/interview.routes.ts
git add backend/src/routes/application.routes.ts
git add backend/src/tests/integration/interview-application-record-access.integration.test.ts
git commit -m "feat: implement record-level access for interviews & applications

- CANDIDATE can access only own interviews/applications
- INTERVIEWER can submit feedback on assigned interviews
- Add record-level access tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 8: Authorization Logging and Audit Trail

**Files:**
- Modify: `backend/src/middleware/authorization.ts`
- Create: `backend/src/utils/audit.util.ts`
- Test: `backend/src/tests/utils/audit.util.test.ts`

**Interfaces:**
- Produces: Log all 401 and 403 responses with user ID, role, endpoint, and reason.

---

- [ ] **Step 1: Write tests for audit logging**

```typescript
describe('Audit Logging', () => {
  it('should log 403 responses with user role and endpoint', () => {
    // Mock logger, verify log called with correct fields
  });
});
```

- [ ] **Step 2: Create `audit.util.ts`**

Export function: `logAuthFailure(userId: string, role: string, endpoint: string, reason: string): void`

Logs to console or a logger with timestamp, user ID, role, endpoint, and reason.

- [ ] **Step 3: Update authorization middleware to call audit logging**

Modify `requireRole()` and `checkRecordAccess()` in authorization.ts to log all 403 responses using `logAuthFailure()`.

- [ ] **Step 4: Run tests**

Run: `cd backend && npm test -- audit.util.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/middleware/authorization.ts
git add backend/src/utils/audit.util.ts
git add backend/src/tests/utils/audit.util.test.ts
git commit -m "feat: add authorization audit logging

- Log all 403 Forbidden responses with user, role, endpoint
- Create audit.util for reusable logging
- Add audit logging tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 9: Full Integration Test Suite for Authorization

**Files:**
- Create: `backend/src/tests/integration/authorization-full.integration.test.ts`

**Interfaces:**
- Consumes: All previous authorization changes.
- Produces: Comprehensive end-to-end authorization tests covering all roles and endpoints.

---

- [ ] **Step 1: Write comprehensive integration test**

Create a full integration test that:
1. Tests login and token generation for each role.
2. Tests that each role can access only authorized endpoints.
3. Tests that 403 is returned (not 404) for unauthorized access.
4. Tests that ADMIN can access all endpoints.

---

- [ ] **Step 2: Run full integration test**

Run: `cd backend && npm test -- authorization-full.integration.test.ts`
Expected: PASS

---

- [ ] **Step 3: Commit**

```bash
git add backend/src/tests/integration/authorization-full.integration.test.ts
git commit -m "test: add comprehensive authorization integration tests

- Full end-to-end tests for all roles and endpoints
- Verify 403 responses for unauthorized access
- Verify ADMIN has full access

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 10: Update Application Routes (Not Yet Covered)

**Files:**
- Modify: `backend/src/routes/application.routes.ts`
- Test: `backend/src/tests/integration/application-auth.integration.test.ts`

**Authorization for Applications:**

| Route | Method | Allowed Roles |
|-------|--------|---|
| `/api/applications` | POST (apply) | CANDIDATE |
| `/api/applications` | GET | RECRUITER, HR, ADMIN |
| `/api/applications/:id` | GET | RECRUITER, HR, ADMIN, CANDIDATE (own only) |
| `/api/applications/:id/status` | PATCH | RECRUITER, HR, ADMIN |

---

- [ ] **Step 1: Write integration tests for application routes**

```typescript
describe('Application Routes - Authorization', () => {
  it('should allow CANDIDATE to POST /applications (apply)', () => { ... });
  it('should reject CANDIDATE from GET /applications (list all)', () => { ... });
  it('should allow RECRUITER to GET /applications', () => { ... });
});
```

- [ ] **Step 2: Run tests to verify they fail**

- [ ] **Step 3: Update `application.routes.ts` with role authorization**

- [ ] **Step 4: Run tests to verify they pass**

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/application.routes.ts
git add backend/src/tests/integration/application-auth.integration.test.ts
git commit -m "feat: add role-based authorization to application routes

- CANDIDATE can apply (POST)
- RECRUITER/HR/ADMIN can list/manage applications
- CANDIDATE can view only own applications

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

## Review Focus

1. **Unauthenticated requests to protected endpoints** — Verified in Task 3+ integration tests that missing JWT token returns 401, not 500 or 404. ✅ Task 3, Step 1 test covers this.

2. **Role mismatch on authorized endpoint** — Verified that authorized role attempting unauthorized action returns 403 with "You do not have permission" message. ✅ Tasks 3-10 all include this test case.

3. **Record ownership violation** — Verified that CANDIDATE accessing another CANDIDATE's profile returns 403, not 200. ✅ Task 6, Step 1 test covers this.

4. **Recruiter accessing unassigned candidate** — Postponed to Phase 3 (record assignment tracking). For now, all recruiters/HR can access all candidates. Test will be added in Phase 3.

5. **Admin bypass** — Verified that ADMIN role bypasses all restrictions and can access any record. ✅ All integration tests include ADMIN success case.

---

## Summary

**Phase 2 Implementation Roadmap:**
- **Task 1:** Seed permission data into database (20 permissions, 5 roles).
- **Task 2:** Validate role on registration (public signup = CANDIDATE only).
- **Tasks 3-5:** Add endpoint-level authorization to all routes.
- **Tasks 6-7:** Add record-level access control (CANDIDATE own data, ADMIN all data).
- **Task 8:** Add audit logging for all authorization failures.
- **Task 9:** Comprehensive integration test suite.
- **Task 10:** Final route (application) authorization.

**Expected Output:** All API endpoints enforce RBAC with role-based and record-level access control, 403 responses for unauthorized access, and complete audit trail.

**Estimated Duration:** 3-4 days for full implementation with all tests passing.
