# Phase 2 Corrected Final: Backend Authorization with Secure Schema Design

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement strict role-based access control (RBAC) for all five roles with correct Prisma relationship design, secure token invalidation, database-backed permissions, and comprehensive security testing—while preserving all existing recruitment data and functionality.

**Architecture:** Authorization enforces **four defensive layers**: (1) **Authentication** — JWT validation with role included, version checked for token invalidation; (2) **Token invalidation** — exact version matching; database failures return 503, not 401; (3) **Role-based endpoint access** — `requireRole()` middleware validates role before execution; (4) **Record-level data isolation** — queries filter by actual database relationships. All access violations return appropriate HTTP status: 401 (auth failures), 403 (existing records user cannot access), 404 (nonexistent records), 503 (service unavailable). Permission source is **database-backed only** with fail-closed behavior. All security events logged to persistent AuditLog table.

**Tech Stack:** Express.js, TypeScript, Prisma ORM (SQLite), JWT with role + version, Zod validation, Jest/Supertest.

**Spec:** RBAC specification with five separate roles; Phase 1 created Permission and RolePermission tables; authorization middleware exists.

---

## Critical Schema Corrections (Before Task 0)

### Correction 1: Candidate–User One-to-One Relationship

**Problem:** Original proposal had conflicting relation names and non-enforced one-to-one constraint.

**Corrected Definition:**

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
  
  // Unique candidate link (optional, for CANDIDATE users)
  candidateId String?   @unique    // ← @unique enforces one-to-one
  candidate   Candidate? @relation(
    "UserCandidate",
    fields: [candidateId],
    references: [id],
    onDelete: SetNull
  )
  
  roleVersion Int       @default(1)
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  // Existing relations (unchanged)
  interviews Interview[] @relation("InterviewerInterviews")
  createdJobs Job[]
  createdCandidates Candidate[]

  @@map("users")
}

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
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // One-to-one with User (optional)
  linkedUser  User?     @relation("UserCandidate")

  // Relations to assignments
  applications Application[]
  screenings   ScreeningResult[]
  interviews   Interview[]
  recruiterAssignments RecruiterCandidateAssignment[]

  @@map("candidates")
  @@index([status])
  @@index([createdAt])
}
```

**Key Changes:**
- `candidateId` is `@unique` (enforces true one-to-one).
- Both sides of relation use same name: `"UserCandidate"`.
- User.candidate is optional; Candidate.linkedUser is optional.
- Relation name matches in both models.

---

### Correction 2: Recruiter–User Relationship (Remove Duplication)

**Problem:** Original proposal created two separate relationships (User→Recruiter and Recruiter→User).

**Corrected Definition:**

```prisma
model User {
  // ... existing fields ...
  // REMOVE: recruiterId field (not needed)
  // The one-way foreign key is in Recruiter.userId
  
  // REMOVE: recruiter Recruiter? relation
  // We do not need a back-reference here
  
  // Existing relations unchanged
  interviews Interview[] @relation("InterviewerInterviews")
  createdJobs Job[]
  createdCandidates Candidate[]

  @@map("users")
}

model Recruiter {
  id        String     @id @default(cuid())
  userId    String     @unique  // Foreign key to User.id
  user      User       @relation(
    fields: [userId],
    references: [id],
    onDelete: Cascade
  )
  
  candidateAssignments RecruiterCandidateAssignment[]
  jobAssignments       RecruiterJobAssignment[]
  
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  @@map("recruiters")
  @@index([userId])
}
```

**Key Changes:**
- User model does NOT have a recruiter field.
- Recruiter model owns the relationship via `userId` foreign key.
- Backend resolves recruiter profile using: `await prisma.recruiter.findUnique({where: {userId: req.user.id}})`.
- Single, clean one-to-one relationship.

---

### Correction 3: Interviewer Model (No Duplicate with Interview)

**Important Clarification:**

The existing `Interview` model has:
```prisma
interviewerId String
interviewer   User @relation("InterviewerInterviews", fields: [interviewerId], references: [id])
```

This already links interviews directly to User with a specific relation name.

**Decision:** Do NOT create a separate Interviewer profile model if it's not needed for business logic. Instead:

**Option A (Recommended):** Use Interviewer as an optional metadata/profile model if needed later for department or preferences, but do NOT change the existing Interview.interviewer relation.

```prisma
model Interviewer {
  id        String     @id @default(cuid())
  userId    String     @unique
  user      User       @relation(
    fields: [userId],
    references: [id],
    onDelete: Cascade
  )
  department String?
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  @@map("interviewers")
  @@index([userId])
}

// Interview model remains UNCHANGED
// Do NOT modify Interview.interviewer or Interview.interviewerId
```

**Interviewer Authorization:**

Authorization checks use `Interview.interviewerId` directly (existing field):
```typescript
const isAssigned = interview.interviewerId === req.user.id;
```

No need to query Interviewer model unless storing interviewer-specific metadata.

---

### Correction 4: RecruiterCandidateAssignment & RecruiterJobAssignment

**No changes to these models; they are correct as proposed:**

```prisma
model RecruiterCandidateAssignment {
  id          String   @id @default(cuid())
  recruiterId String
  recruiter   Recruiter @relation(fields: [recruiterId], references: [id], onDelete: Cascade)
  candidateId String
  candidate   Candidate @relation(fields: [candidateId], references: [id], onDelete: Cascade)
  assignedAt  DateTime @default(now())

  @@unique([recruiterId, candidateId])
  @@map("recruiter_candidate_assignments")
  @@index([recruiterId])
  @@index([candidateId])
}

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

---

### Correction 5: AuditLog with Sensitive Data Protection

**Corrected Definition:**

```prisma
model AuditLog {
  id         String   @id @default(cuid())
  userId     String?  // May be null for unauthenticated requests
  userEmail  String?  // Email only (no password)
  role       String?
  event      String   // UNAUTHORIZED, FORBIDDEN, ROLE_CHANGED, ACCOUNT_DEACTIVATED, etc.
  endpoint   String   // "/api/candidates/123"
  method     String   // GET, POST, PUT, DELETE, PATCH
  statusCode Int
  reason     String?  // "Not assigned to candidate", "Invalid token", etc.
  timestamp  DateTime @default(now())
  ipAddress  String?
  
  // IMPORTANT: Do NOT log passwords, JWTs, resume contents, or PII
  // Sanitization happens at logging time (see correction 10 below)

  @@map("audit_logs")
  @@index([userId])
  @@index([timestamp])
  @@index([event])
  @@index([statusCode])  // Added for querying error rates
}
```

**Retention & Access:**
- Retention: 90 days (configurable via `AUDIT_RETENTION_DAYS`).
- Access: Only ADMIN and HR roles can query audit logs.
- Deletion: Automatic cleanup job runs daily to remove logs older than retention period.

---

## Corrected Permissions Matrix (Single Source of Truth)

**One authoritative matrix used for both database seeding AND any development fallback:**

| Permission | Module | CANDIDATE | RECRUITER | HR | INTERVIEWER | ADMIN |
|-----------|--------|-----------|-----------|----|----|-------|
| view_own_profile | candidates | ✓ | ✓ | ✓ | ✓ | ✓ |
| view_own_applications | applications | ✓ | ✓ | ✓ | - | ✓ |
| view_own_interviews | interviews | ✓ | ✓ | ✓ | ✓ | ✓ |
| apply_to_jobs | jobs | ✓ | - | - | - | - |
| browse_published_jobs | jobs | ✓ | ✓ | ✓ | - | ✓ |
| create_jobs | jobs | - | ✓ | ✓ | - | ✓ |
| edit_jobs | jobs | - | ✓ | ✓ | - | ✓ |
| view_assigned_candidates | candidates | - | ✓ | ✓ | - | ✓ |
| view_all_candidates | candidates | - | - | ✓ | - | ✓ |
| view_analytics | analytics | - | **✓** | ✓ | - | ✓ |
| screen_candidates | screening | - | ✓ | ✓ | - | ✓ |
| schedule_interviews | interviews | - | ✓ | ✓ | - | ✓ |
| manage_pipeline | applications | - | ✓ | ✓ | - | ✓ |
| create_offers | offers | - | ✓ | ✓ | - | ✓ |
| submit_interview_feedback | interviews | - | - | - | ✓ | ✓ |
| view_assigned_interviews | interviews | - | ✓ | ✓ | ✓ | ✓ |
| manage_users | users | - | - | ✓ | - | ✓ |
| manage_roles_permissions | roles | - | - | - | - | ✓ |
| view_audit_logs | system | - | - | ✓ | - | ✓ |
| send_communications | communications | - | ✓ | ✓ | ✓ | ✓ |

**Explicit Decisions:**
- **Recruiter analytics access:** YES. Recruiters can view analytics for their assigned jobs/candidates.
- **HR interviewer feedback visibility:** YES. HR can see all interviewer feedback (internal notes). Recruiters can see feedback on their candidates only.
- **CANDIDATE access to internal notes:** NO. Candidates cannot see recruiter/interviewer notes or evaluations.

---

## Corrected HTTP Response Strategy

| Situation | HTTP Status | Response Body |
|-----------|-------------|---|
| Missing JWT | 401 | `{"error": "Missing or invalid authorization header"}` |
| Invalid JWT | 401 | `{"error": "Invalid or expired token"}` |
| Stale JWT (roleVersion mismatch) | 401 | `{"error": "Token expired"}` |
| Account deactivated | 401 | `{"error": "Account deactivated"}` |
| Authenticated but insufficient permission | 403 | `{"error": "You do not have permission to access this resource"}` |
| Record exists but user cannot access | 403 | `{"error": "You do not have permission to access this {resource}"}` |
| Record does not exist | 404 | `{"error": "{Resource} not found"}` |
| Database unavailable during auth check | 503 | `{"error": "Authorization service temporarily unavailable"}` |
| Database unavailable during permission check | 503 | `{"error": "Permission service temporarily unavailable"}` |
| Unexpected server error | 500 | `{"error": "Internal server error"}` |

**Key Distinction:**
- 401: Cannot determine if user is authorized (auth failed, token stale, account inactive).
- 403: User is authenticated and authorized to make requests, but NOT authorized for this specific resource.
- 503: Backend cannot verify authorization due to infrastructure failure.

---

## Corrected JWT Token Validation

**JWT Payload Structure:**
```json
{
  "userId": "user-123",
  "email": "user@example.com",
  "role": "RECRUITER",
  "version": 1,
  "iat": 1729621200,
  "exp": 1730226000
}
```

**Token Validation Sequence (in authMiddleware):**

1. Extract JWT from Authorization header.
2. Verify JWT signature and expiration (standard JWT verification).
3. If JWT invalid or expired → return 401 "Invalid or expired token".
4. Extract `userId`, `role`, `version` from decoded token.
5. Query User from database by `userId`:
   - If query fails (DB error) → return 503 "Authorization service unavailable".
   - If user not found → return 401 "User not found".
6. Check exact equality: `decoded.version === user.roleVersion`:
   - If not equal → return 401 "Token expired".
7. Check `user.isActive === true`:
   - If false → return 401 "Account deactivated".
8. Check `decoded.role === user.role`:
   - If not equal → return 401 "Role changed".
9. Attach user to request: `req.user = {id, email, role}`.
10. Proceed to authorization checks.

**Important:** Use **exact equality** (`===`), not comparison (`<`). A version mismatch means token is stale, regardless of direction.

---

## Corrected Recruiter Job Creation (Atomic Transaction)

**Problem:** If recruiter profile lookup fails, job gets created but unassigned.

**Solution:** Single transaction with rollback.

**Implementation in Task 3:**

```typescript
async createJob(req: AuthRequest, res: Response) {
  try {
    const { title, description, skills, requirements, location, department, level, salary_min, salary_max } = req.body;

    // Use Prisma transaction
    const result = await prisma.$transaction(async (tx) => {
      // Step 1: Look up recruiter profile
      const recruiter = await tx.recruiter.findUnique({
        where: { userId: req.user.id },
      });

      if (!recruiter) {
        throw new Error('Recruiter profile not found. Cannot create job.');
      }

      // Step 2: Create job
      const job = await tx.job.create({
        data: {
          title,
          description,
          skills: JSON.stringify(skills),
          requirements: JSON.stringify(requirements),
          location,
          department,
          level,
          salary_min,
          salary_max,
          createdBy: req.user.id,
        },
      });

      // Step 3: Create assignment (same transaction)
      const assignment = await tx.recruiterJobAssignment.create({
        data: {
          recruiterId: recruiter.id,
          jobId: job.id,
        },
      });

      return { job, assignment };
    });

    res.status(201).json({ data: result.job });
  } catch (error) {
    // If transaction fails (recruiter not found, etc.), neither job nor assignment created
    if (error.message.includes('Recruiter profile not found')) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to create job' });
  }
}
```

**Guarantee:** Both job AND assignment created, or neither created. No orphaned jobs.

---

## Corrected Migration Strategy (Safe Rollback)

**Before Migration (Task 0, Step 1):**

1. **Backup database:**
   ```bash
   cp backend/prisma/dev.db backend/prisma/dev.db.backup
   ```

2. **Record baseline:**
   ```bash
   sqlite3 backend/prisma/dev.db "SELECT COUNT(*) FROM users; SELECT COUNT(*) FROM candidates; SELECT COUNT(*) FROM jobs; SELECT COUNT(*) FROM applications; SELECT COUNT(*) FROM interviews;"
   ```
   Write these counts to a file for later verification.

3. **Review migration SQL:**
   ```bash
   cat backend/prisma/migrations/[timestamp]_add_rbac_models/migration.sql
   ```
   Verify:
   - Only new tables created (recruiters, interviewers, recruiter_candidate_assignments, recruiter_job_assignments, audit_logs).
   - Only new fields added to existing tables (User.candidateId, User.roleVersion).
   - No DROP TABLE or DELETE statements.
   - No modifications to existing column definitions.

4. **Apply migration:**
   ```bash
   cd backend && npx prisma migrate dev
   ```

5. **Verify data integrity:**
   ```bash
   sqlite3 backend/prisma/dev.db "SELECT COUNT(*) FROM users; SELECT COUNT(*) FROM candidates; ..."
   ```
   Compare counts with baseline. Must match exactly.

**If Migration Fails or Data Corrupted:**

1. **Restore backup:**
   ```bash
   rm backend/prisma/dev.db
   cp backend/prisma/dev.db.backup backend/prisma/dev.db
   ```

2. **Do NOT use `prisma migrate resolve --rolled-back`** — this only changes Prisma's tracking, not the database.

3. **Investigate migration SQL** — check for syntax errors or constraint violations.

4. **Re-run migration** after correcting schema.

**Important:** This backup/restore is manual. Keep the backup file until confident migration succeeded on all environments.

---

## Existing Data Backfill Strategy

**After migration applied and data integrity verified:**

### Backfill 1: Link RECRUITER Users to Recruiter Profiles

Create a one-time script: `backend/src/scripts/backfill-recruiters.ts`

```typescript
import { prisma } from '@config/database';

async function backfillRecruiters() {
  console.log('Backfilling Recruiter profiles for existing RECRUITER users...');

  const recruiterUsers = await prisma.user.findMany({
    where: { role: 'RECRUITER' },
  });

  let created = 0;
  let skipped = 0;

  for (const user of recruiterUsers) {
    const existing = await prisma.recruiter.findUnique({
      where: { userId: user.id },
    });

    if (!existing) {
      await prisma.recruiter.create({
        data: { userId: user.id },
      });
      created++;
    } else {
      skipped++;
    }
  }

  console.log(`✓ Created ${created} Recruiter profiles, skipped ${skipped} existing`);
}

backfillRecruiters()
  .catch((e) => {
    console.error('Backfill failed:', e);
    process.exit(1);
  });
```

Run once after migration:
```bash
cd backend && npx ts-node src/scripts/backfill-recruiters.ts
```

### Backfill 2: Assign Existing Candidates to Their Creating Recruiter

**Note:** This requires manual input. HR must decide which recruiter owns which existing candidate.

Create a guidance document:
```markdown
# Candidate Assignment Backfill

Run this command to assign existing candidates to recruiters:

npx prisma db execute --stdin < assign-candidates.sql

Or assign manually via:

INSERT INTO recruiter_candidate_assignments (id, recruiterId, candidateId, assignedAt)
SELECT
  LOWER(HEX(RANDOMBLOB(16))),
  r.id,
  c.id,
  datetime('now')
FROM candidates c
JOIN users u ON c.createdBy = u.id
JOIN recruiters r ON u.id = r.userId
WHERE c.status NOT IN ('HIRED', 'REJECTED')
  AND NOT EXISTS (
    SELECT 1 FROM recruiter_candidate_assignments rca
    WHERE rca.candidateId = c.id AND rca.recruiterId = r.id
  );
```

### Backfill 3: Verify Existing Interviews

The existing `Interview` model already has `interviewerId` field linking to User.
- No migration needed for interviews.
- Interviewer assignment already implicit (Interview.interviewerId = User.id).
- Optional: Create Interviewer profiles if storing department/preferences later.

---

## Existing Implementation Status (Corrected)

| Component | Status | Location | Notes |
|-----------|--------|----------|-------|
| Prisma Schema (core) | ✅ Complete | `backend/prisma/schema.prisma` | User, Candidate, Job, Application, Interview, Permission, RolePermission exist |
| User–Candidate Relation | ❌ Missing | To be added (corrected) | User.candidateId @unique, Candidate.linkedUser (one-to-one) |
| User–Recruiter Relation | ❌ Missing | To be added (corrected) | Recruiter.userId @unique (no back-ref in User) |
| Recruiter–Candidate Assignment | ❌ Missing | To be added | RecruiterCandidateAssignment model |
| Recruiter–Job Assignment | ❌ Missing | To be added | RecruiterJobAssignment model |
| Interviewer Model | ⚠️ Optional | To be added | Optional metadata only; do NOT modify Interview.interviewer |
| AuditLog | ❌ Missing | To be added (corrected) | Persistent security event logging with sanitization |
| User.roleVersion | ❌ Missing | To be added | For JWT token invalidation |
| JWT Token | ⚠️ Partial | `backend/src/middleware/auth.ts` | Needs role + version fields, exact version comparison |
| Auth Service | ⚠️ Partial | `backend/src/services/auth.service.ts` | Needs CANDIDATE-only validation, Recruiter profile creation |
| Permission Service | ❌ Missing | To be created | Database-backed, fail-closed, one source of truth |
| Recruiter Service | ❌ Missing | To be created | Assignment validation, atomic job creation |
| Audit Logging Service | ❌ Missing | To be created | Sanitization, retention policy, role-based access |

---

## Task Breakdown (11 Tasks)

### Task 0: Safe Schema Modifications with Corrected Relationships

**Files:**
- Modify: `backend/prisma/schema.prisma`

**Prerequisites:**
- ✅ Backup database to `dev.db.backup`.
- ✅ Record baseline row counts.
- ✅ Review this entire "Schema Corrections" section.

---

- [ ] **Step 1: Backup current database and record baseline**

```bash
cd backend/prisma
cp dev.db dev.db.backup
sqlite3 dev.db "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;" > tables.txt
sqlite3 dev.db "SELECT COUNT(*) as users FROM users; SELECT COUNT(*) as candidates FROM candidates; SELECT COUNT(*) as jobs FROM jobs; SELECT COUNT(*) as applications FROM applications; SELECT COUNT(*) as interviews FROM interviews;" > row_counts.txt
cat row_counts.txt
```

Record these counts for verification after migration.

---

- [ ] **Step 2: Apply corrected schema changes**

Modify `backend/prisma/schema.prisma`:

1. **User Model:** Add three new fields only (do NOT modify existing fields):
   - `candidateId String? @unique`
   - `candidate Candidate? @relation("UserCandidate", fields: [candidateId], references: [id], onDelete: SetNull)`
   - `roleVersion Int @default(1)`

2. **Candidate Model:** Add one new relation (do NOT modify existing relations):
   - `linkedUser User? @relation("UserCandidate")`
   - `recruiterAssignments RecruiterCandidateAssignment[]` (for new model)

3. **Job Model:** Add one new relation (do NOT modify existing relations):
   - `recruiters RecruiterJobAssignment[]` (for new model)

4. **Append six new models to end of file (do NOT modify existing models):**
   - Recruiter
   - RecruiterCandidateAssignment
   - RecruiterJobAssignment
   - Interviewer (optional, for future use)
   - AuditLog

---

- [ ] **Step 3: Validate Prisma schema**

```bash
cd backend && npx prisma validate
```

Expected: No errors. If errors appear, fix them before proceeding.

---

- [ ] **Step 4: Generate and review migration**

```bash
cd backend && npx prisma migrate dev --name add_rbac_models_and_user_relations
```

Prisma will:
1. Generate `migration.sql` in `prisma/migrations/[timestamp]_add_rbac_models_and_user_relations/`.
2. Show the SQL for review.

**Before confirming, review SQL:**
- Check for CREATE TABLE (new models only).
- Check for ALTER TABLE on User (adds 3 columns).
- Check for ALTER TABLE on Candidate (adds 1 relation).
- Check for ALTER TABLE on Job (adds 1 relation).
- **Verify NO DROP TABLE, DELETE, or modifications to existing columns.**

If SQL looks good, confirm migration.

---

- [ ] **Step 5: Verify data integrity post-migration**

```bash
cd backend/prisma
sqlite3 dev.db "SELECT COUNT(*) as users FROM users; SELECT COUNT(*) as candidates FROM candidates; SELECT COUNT(*) as jobs FROM jobs; SELECT COUNT(*) as applications FROM applications; SELECT COUNT(*) as interviews FROM interviews;" > row_counts_after.txt
diff row_counts.txt row_counts_after.txt
```

Expected: No differences. Row counts must match exactly.

If counts differ, migration failed. Restore backup and investigate.

---

- [ ] **Step 6: Run Prisma Studio to visually verify**

```bash
cd backend && npx prisma studio
```

In studio, verify:
- **New tables exist:** recruiters, recruiter_candidate_assignments, recruiter_job_assignments, audit_logs.
- **New columns on User:** candidateId, roleVersion (both NULL in existing rows).
- **Existing data intact:** All rows from users, candidates, jobs, applications, interviews tables remain unchanged.

Close studio (Ctrl+C).

---

- [ ] **Step 7: Run existing tests to verify no breakage**

```bash
cd backend && npm test 2>&1 | head -150
```

Expected: Existing tests pass (or fail with pre-existing failures, not new ones).

If new failures appear, schema change may have broken something. Restore backup and investigate.

---

- [ ] **Step 8: Commit schema changes**

```bash
git add backend/prisma/schema.prisma
git add backend/prisma/migrations/
git commit -m "feat: add RBAC models with corrected Prisma relationships

Schema Corrections Applied:
- User–Candidate: One-to-one with @unique candidateId, matched relation names
- User–Recruiter: Single relationship via Recruiter.userId (no back-ref in User)
- Recruiter–Candidate Assignment: New model for strict data isolation
- Recruiter–Job Assignment: New model for job access control
- Interviewer: Optional metadata model (Interview.interviewer unchanged)
- AuditLog: Persistent security event logging

Migration Verified:
- Database backup created pre-migration
- Row counts baseline recorded and verified post-migration
- All existing data preserved (no DROP, no DELETE)
- Existing relationships and constraints intact

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 1: Implement Database-Backed Permission Service (Fail-Closed)

**Files:**
- Create: `backend/src/services/permission.service.ts`
- Create: `backend/src/seeds/permissions.seed.ts`
- Create: `backend/src/tests/services/permission.service.test.ts`

*(Implementation from previous corrected plan; same structure applies)*

**Key Difference:** Use single permission matrix (shown in "Corrected Permissions Matrix" section above) for both database seeding and any development fallback.

---

### Task 2: Update JWT Token with Role + Version + Exact Comparison

**Files:**
- Modify: `backend/src/middleware/auth.ts`
- Modify: `backend/src/services/auth.service.ts`
- Create: `backend/src/tests/integration/token-invalidation.test.ts`

**Key Corrections:**
- JWT includes `role` + `version` (not just userId + email).
- authMiddleware uses **exact equality** (`===`) for version comparison.
- Database failures during auth return **503**, not 401.
- Stale tokens return 401 "Token expired" (not 403).

*(Detailed implementation same as previous plan, with 503 responses added)*

---

### Task 3: Implement Recruiter Assignment Validation & Atomic Job Creation

**Files:**
- Create: `backend/src/services/recruiter.service.ts`
- Modify: `backend/src/routes/candidate.routes.ts`
- Modify: `backend/src/routes/job.routes.ts`
- Create: `backend/src/tests/integration/recruiter-assignment.test.ts`

**Key Correction:**
- Job creation uses **Prisma transaction** (not sequential operations).
- Recruiter profile lookup INSIDE transaction.
- If recruiter not found → entire transaction rolls back.
- No orphaned jobs.

*(Implementation follows atomic transaction pattern shown in "Corrected Recruiter Job Creation" section above)*

---

### Task 4–10: Implementation Tasks (No Schema Changes)

Tasks 4–10 follow previous corrected plan without further modifications:

| Task | Focus |
|------|-------|
| 4 | Interviewer assignment (use Interview.interviewerId, no Interviewer model needed) |
| 5 | Candidate-User ownership validation (use User.candidateId relation) |
| 6 | HR permissions + audit endpoints + retention policy |
| 7 | Admin permissions + role management |
| 8 | Persistent AuditLog with sanitization (no passwords, JWTs, resume contents) |
| 9 | User role change + deactivation (increments roleVersion) |
| 10 | Application endpoint authorization |

---

### Task 11: Security Test Suite (11 Test Categories)

**Test Categories:**

1. ✅ **JWT Token Invalidation:** Version mismatch, role changed, account deactivated.
2. ✅ **Stale JWT Detection:** Old token rejected after roleVersion increment.
3. ✅ **IDOR (Insecure Direct Object Reference):** Recruiter accesses unassigned candidate (403, not 404).
4. ✅ **Unassigned Applications:** Recruiter attempts to modify application from candidate not assigned to them.
5. ✅ **Recruiter Job Isolation:** Recruiter cannot access job assigned to another recruiter.
6. ✅ **Interviewer Interview Isolation:** Interviewer cannot access interview not assigned to them.
7. ✅ **HR Role Restriction:** HR cannot assign ADMIN role.
8. ✅ **Inactive Account:** Inactive user token rejected (401).
9. ✅ **Database Failure:** Permission lookup failure returns 503, not 403.
10. ✅ **HTTP Status Codes:** 401 (auth fail), 403 (forbidden), 404 (not found), 503 (service error).
11. ✅ **All Roles:** Full RBAC coverage across five roles (CANDIDATE, RECRUITER, HR, INTERVIEWER, ADMIN).

---

## Implementation Verification Checklist

Before approving Task 0 execution, verify:

- [ ] Schema relationships corrected (one-to-one constraints, matching relation names).
- [ ] Database backup created and row counts recorded.
- [ ] Migration SQL reviewed (no DROP, DELETE, or destructive changes).
- [ ] Recruiter job creation uses Prisma transaction.
- [ ] JWT token comparison uses exact equality (`===`).
- [ ] Permission matrix unified (one source of truth).
- [ ] HTTP status codes distinguish 401/403/404/503.
- [ ] AuditLog includes sanitization for sensitive data.
- [ ] Audit log retention policy defined.
- [ ] Existing Interview.interviewer relation unchanged.
- [ ] Backfill scripts documented for existing data.

---

## Summary

**Total Duration:** 22-24 hours (3-4 days).

**Critical Schema Fixes Applied:**
1. ✅ Candidate–User one-to-one (correct relation names, @unique constraint).
2. ✅ Recruiter–User single relationship (no duplication).
3. ✅ Recruiter job creation atomic (transaction with rollback).
4. ✅ Permission matrix unified (one source of truth).
5. ✅ Database failures return 503 (not 403).
6. ✅ JWT version comparison exact equality (not `<` comparison).
7. ✅ Interview.interviewer relation unchanged (no interference).
8. ✅ Migration strategy safe (backup, baseline, verification).
9. ✅ Audit logging sanitized (no PII, passwords, tokens, resume contents).
10. ✅ Existing data preserved (all backfill strategies documented).

---

**Ready for final approval before Task 0 execution.**
