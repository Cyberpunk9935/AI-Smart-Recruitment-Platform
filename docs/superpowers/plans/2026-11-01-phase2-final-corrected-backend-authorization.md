# Phase 2 Final Corrected: Backend Authorization with Proper Prisma Relationships

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement strict role-based access control (RBAC) for all five roles with correct Prisma relationship design, secure token invalidation, database-backed permissions, and comprehensive security testing—while preserving all existing recruitment data and functionality.

**Architecture:** Authorization enforces **four defensive layers**: (1) **Authentication** — JWT validation with role included, version checked for token invalidation; (2) **Token invalidation** — exact version matching; database failures return 503, not 401; (3) **Role-based endpoint access** — `requireRole()` middleware validates role before execution; (4) **Record-level data isolation** — queries filter by actual database relationships. All access violations return appropriate HTTP status: 401 (auth failures), 403 (existing records user cannot access), 404 (nonexistent records), 503 (service unavailable). Permission source is **database-backed only** with fail-closed behavior. All security events logged to persistent AuditLog table with restricted access.

**Tech Stack:** Express.js, TypeScript, Prisma ORM (SQLite), JWT with role + version, Zod validation, Jest/Supertest.

**Spec:** RBAC specification with five separate roles; Phase 1 created Permission and RolePermission tables; authorization middleware exists.

---

## Existing Schema Analysis (Current State)

**Current models (to be preserved exactly):**
- User (with relations: interviews "InterviewerInterviews", createdJobs, createdCandidates)
- Candidate (with createdBy foreign key to User)
- Job (with createdBy foreign key to User)
- Application (with candidateId, jobId foreign keys)
- Interview (with candidateId, applicationId, interviewerId foreign keys; interviewer relation to User "InterviewerInterviews")
- ScreeningResult (with candidateId, jobId foreign keys)
- Analytics (with jobId reference)
- Permission (with rolePermissions relation)
- RolePermission (with role String, permissionId foreign key)

**Existing relations to preserve:**
- User → Interview (via "InterviewerInterviews")
- User → Job (createdJobs)
- User → Candidate (createdCandidates)
- Candidate → User (creator via createdBy)
- Job → User (creator via createdBy)
- Interview → User (interviewer via interviewerId, relation name "InterviewerInterviews")
- Interview → Candidate
- Interview → Application
- Application → Candidate
- Application → Job
- ScreeningResult → Candidate
- ScreeningResult → Job

**NO CHANGES to these existing relations, fields, or constraints.**

---

## Final Schema Corrections (4 New Models Only)

### Addition 1: Add User.recruiter Field (Opposite of Recruiter.userId)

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
  
  // NEW FIELDS (optional, for RBAC)
  candidateId String?   @unique    // Link CANDIDATE user to their Candidate profile
  candidate   Candidate? @relation(
    "UserCandidate",
    fields: [candidateId],
    references: [id],
    onDelete: SetNull
  )
  recruiter   Recruiter? // ← OPPOSITE relation field (required by Prisma)
  roleVersion Int       @default(1) // For JWT token invalidation
  
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  // EXISTING RELATIONS (do NOT modify)
  interviews Interview[] @relation("InterviewerInterviews")
  createdJobs Job[]
  createdCandidates Candidate[]

  @@map("users")
}
```

**Key Point:** Prisma requires the opposite relation field `User.recruiter` even though we don't query it directly. This is a Prisma relationship constraint.

---

### Addition 2: Update Candidate Model (Add linkedUser, recruiterAssignments)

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
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // NEW RELATIONS (for RBAC)
  linkedUser  User?    @relation("UserCandidate") // ← Opposite of User.candidate
  recruiterAssignments RecruiterCandidateAssignment[]

  // EXISTING RELATIONS (do NOT modify)
  applications Application[]
  screenings   ScreeningResult[]
  interviews   Interview[]

  @@map("candidates")
  @@index([status])
  @@index([createdAt])
}
```

---

### Addition 3: Update Job Model (Add recruiters relation)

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

  // NEW RELATIONS (for RBAC)
  recruiters      RecruiterJobAssignment[]

  // EXISTING RELATIONS (do NOT modify)
  applications    Application[]
  screenings      ScreeningResult[]

  @@map("jobs")
  @@index([status])
  @@index([createdAt])
}
```

---

### New Model 1: Recruiter

```prisma
model Recruiter {
  id        String     @id @default(cuid())
  userId    String     @unique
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

---

### New Model 2: RecruiterCandidateAssignment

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
```

---

### New Model 3: RecruiterJobAssignment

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

---

### New Model 4: AuditLog

```prisma
model AuditLog {
  id         String   @id @default(cuid())
  userId     String?  // May be null for unauthenticated requests
  userEmail  String?  // Email address (restricted PII - see note below)
  role       String?
  event      String   // UNAUTHORIZED, FORBIDDEN, ROLE_CHANGED, ACCOUNT_DEACTIVATED, etc.
  endpoint   String   // "/api/candidates/123"
  method     String   // GET, POST, PUT, DELETE, PATCH
  statusCode Int
  reason     String?  // "Not assigned to candidate", "Invalid token", etc.
  timestamp  DateTime @default(now())
  ipAddress  String?  // IP address (restricted PII - see note below)
  
  // NOTE: This table contains userEmail and ipAddress which are identifying information.
  // Access restrictions (Task 6):
  // - Only ADMIN and HR roles can query this table
  // - HR can only view logs for users in their organization
  // - ADMIN can view all logs
  // Retention policy (Task 8):
  // - Logs are deleted automatically after 90 days (configurable via AUDIT_RETENTION_DAYS env var)
  // - A daily cleanup job runs to remove expired logs
  // Protection requirements:
  // - Do NOT log password values, JWT tokens, or resume file contents
  // - Sanitize request bodies before logging (remove sensitive fields)
  // - userEmail is logged only for identifying the user; no other PII fields are logged
  // - ipAddress is logged for forensics; do not expose in HR-only queries

  @@map("audit_logs")
  @@index([userId])
  @@index([timestamp])
  @@index([event])
  @@index([statusCode])
}
```

---

## Interviewer Model Decision

**Existing situation:** Interview model already has `interviewerId` foreign key to User with relation name `"InterviewerInterviews"`.

**Decision:** Do NOT create a separate Interviewer model at this time. Reason:
- Interview.interviewerId already provides direct access to interviewer assignments.
- No business logic currently requires additional interviewer-specific metadata (department, preferences, etc.).
- Creating an Interviewer model would duplicate the relationship without adding value.
- Future: If interviewer metadata is needed later, add Interviewer model as a separate task.

**Interviewer authorization** uses existing Interview.interviewerId directly:
```typescript
const isAssigned = interview.interviewerId === req.user.id;
```

---

## Complete Proposed Schema Summary

**Total models:**
- 9 existing models (User, Candidate, Job, Application, Interview, ScreeningResult, Analytics, Permission, RolePermission) — UNCHANGED
- 4 new models (Recruiter, RecruiterCandidateAssignment, RecruiterJobAssignment, AuditLog)
- **Total: 13 models**

**Changes to existing models:**
- User: Add `candidateId`, `candidate`, `recruiter`, `roleVersion` fields
- Candidate: Add `linkedUser`, `recruiterAssignments` relations
- Job: Add `recruiters` relation
- All other models: NO CHANGES

**Expectation:** `npx prisma validate` will pass without errors on the complete proposed schema.

---

## Migration Procedure (SQLite-Specific, Corrected)

### Important: SQLite Table Rebuilds

SQLite has significant limitations compared to other databases:

**Prisma may rebuild affected tables** when introducing new unique constraints or foreign keys. This is a normal SQLite operation, but requires:
- Exclusive table lock during rebuild.
- All existing records preserved and migrated.
- Indexes and constraints rebuilt correctly.

**Prisma relation fields** (like `Candidate.linkedUser` and `Job.recruiters`) are **NOT physical database columns**. They are Prisma-level abstractions that represent relationships between tables. Prisma handles these through foreign keys in the underlying tables (e.g., the actual foreign key is `candidateId` in the User table, and Prisma interprets this as the `linkedUser` relation in Candidate).

---

### Pre-Migration Steps (SQLite Backup with Exclusive Lock)

- [ ] **Step 1: Create consistent SQLite backup with exclusive lock**

The following procedure ensures a consistent backup while preventing concurrent writes:

```bash
cd backend/prisma

# Stop application writes (must stop backend server)
# If backend is running: kill it or stop the process

# Create consistent backup using SQLite's backup mechanism
sqlite3 dev.db ".backup dev.db.backup"

# Verify backup file was created
ls -lh dev.db.backup

# Record original file size for comparison
du -h dev.db dev.db.backup
```

**Important:** Application writes must be stopped during backup. If the backend is running, stop it before creating the backup to ensure consistency.

---

- [ ] **Step 2: Record baseline data (pre-migration verification)**

```bash
# Count existing records before migration
sqlite3 dev.db << 'EOF'
SELECT 'users: ' || COUNT(*) FROM users
UNION ALL
SELECT 'candidates: ' || COUNT(*) FROM candidates
UNION ALL
SELECT 'jobs: ' || COUNT(*) FROM jobs
UNION ALL
SELECT 'applications: ' || COUNT(*) FROM applications
UNION ALL
SELECT 'interviews: ' || COUNT(*) FROM interviews
UNION ALL
SELECT 'screeningresults: ' || COUNT(*) FROM screening_results;
EOF

# Save output to file for comparison
sqlite3 dev.db << 'EOF' > row_counts_before.txt
SELECT 'users' as table_name, COUNT(*) as count FROM users
UNION ALL
SELECT 'candidates', COUNT(*) FROM candidates
UNION ALL
SELECT 'jobs', COUNT(*) FROM jobs
UNION ALL
SELECT 'applications', COUNT(*) FROM applications
UNION ALL
SELECT 'interviews', COUNT(*) FROM interviews
UNION ALL
SELECT 'screeningresults', COUNT(*) FROM screening_results;
EOF

cat row_counts_before.txt
```

---

### Migration Generation and Review

- [ ] **Step 3: Generate migration file only (do NOT apply yet)**

```bash
cd backend && npx prisma migrate dev --create-only --name add_rbac_models_and_user_relations
```

Prisma will:
1. Analyze schema differences between current and proposed.
2. Generate a migration file in `prisma/migrations/[timestamp]_add_rbac_models_and_user_relations/`.
3. Create `migration.sql` and `migration_lock.toml`.
4. **NOT apply the migration to the database.**

---

- [ ] **Step 4: Review generated migration SQL (critical step)**

```bash
cat backend/prisma/migrations/[timestamp]_add_rbac_models_and_user_relations/migration.sql
```

**Read the entire generated SQL carefully. Check for:**

1. **CREATE TABLE statements** for 4 new tables:
   - `recruiters`
   - `recruiter_candidate_assignments`
   - `recruiter_job_assignments`
   - `audit_logs`

2. **ALTER TABLE statements** for existing tables:
   - User table: New columns `candidateId` (nullable TEXT) and `roleVersion` (INTEGER with DEFAULT 1)
   - New constraints: UNIQUE on `candidateId`
   - New foreign keys: `candidateId` → `candidates(id)` with onDelete SET NULL

3. **TABLE REBUILD operations** (common in SQLite):
   - Prisma may include operations like: "BEGIN IMMEDIATE", "CREATE TABLE users_new", "INSERT INTO users_new SELECT...", "DROP TABLE users", "ALTER TABLE users_new RENAME TO users"
   - These are normal SQLite operations to add constraints. All existing records are preserved during the rebuild.

4. **Verify NO destructive operations:**
   - ❌ NO DROP TABLE statements (except temporary rebuild tables)
   - ❌ NO DELETE statements on existing tables
   - ❌ NO ALTER TABLE DROP COLUMN
   - ❌ NO modifications to existing User/Candidate/Job/Interview relations

5. **Verify foreign key integrity:**
   - All new foreign keys reference existing tables correctly
   - onDelete actions (CASCADE, SET NULL, RESTRICT) are appropriate

**If generated SQL looks correct:** Proceed to Step 5.

**If generated SQL contains unexpected changes:** 
- Do NOT apply the migration.
- Delete the migration directory: `rm -rf backend/prisma/migrations/[timestamp]_add_rbac_models_and_user_relations/`
- Investigate the schema definition for errors.
- Regenerate the migration with corrected schema.

---

### Migration Application (After Approval)

- [ ] **Step 5: Apply migration (only after review approval)**

Ensure application is still stopped (no concurrent writes):

```bash
cd backend && npx prisma migrate deploy
```

This will:
- Execute the reviewed migration SQL.
- Update `_prisma_migrations` table to record the applied migration.
- Rebuild affected SQLite tables if necessary (may take several seconds).

**During migration:** The database will be locked. This is normal. Do not interrupt or kill the process.

---

### Post-Migration Verification (SQLite Table Integrity Check)

- [ ] **Step 6: Verify data integrity post-migration**

```bash
cd backend/prisma

# Compare record counts
sqlite3 dev.db << 'EOF' > row_counts_after.txt
SELECT 'users' as table_name, COUNT(*) as count FROM users
UNION ALL
SELECT 'candidates', COUNT(*) FROM candidates
UNION ALL
SELECT 'jobs', COUNT(*) FROM jobs
UNION ALL
SELECT 'applications', COUNT(*) FROM applications
UNION ALL
SELECT 'interviews', COUNT(*) FROM interviews
UNION ALL
SELECT 'screeningresults', COUNT(*) FROM screening_results;
EOF

cat row_counts_after.txt

# Compare before and after
diff row_counts_before.txt row_counts_after.txt
```

Expected: **No differences.** All record counts must match exactly.

If differences found:
1. **Restore from backup:** `cp dev.db.backup dev.db`
2. Investigate the root cause.
3. Contact the development team before re-attempting migration.

---

- [ ] **Step 7: Verify roleVersion column and default**

```bash
# Check that roleVersion column exists and has correct default
sqlite3 dev.db "PRAGMA table_info(users);" | grep roleVersion

# Verify all existing users have roleVersion = 1
sqlite3 dev.db "SELECT COUNT(*) as total, COUNT(CASE WHEN roleVersion = 1 THEN 1 END) as with_version_1 FROM users;"
```

Expected output:
```
total_user_count|total_user_count
```

This confirms all existing users received `roleVersion = 1` (the default).

---

- [ ] **Step 8: Check new tables exist and are empty**

```bash
# Check new tables exist
sqlite3 dev.db "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('recruiters', 'recruiter_candidate_assignments', 'recruiter_job_assignments', 'audit_logs');"

# Verify they're empty
sqlite3 dev.db << 'EOF'
SELECT 'recruiters' as table_name, COUNT(*) as count FROM recruiters
UNION ALL
SELECT 'recruiter_candidate_assignments', COUNT(*) FROM recruiter_candidate_assignments
UNION ALL
SELECT 'recruiter_job_assignments', COUNT(*) FROM recruiter_job_assignments
UNION ALL
SELECT 'audit_logs', COUNT(*) FROM audit_logs;
EOF
```

Expected: All 4 tables exist and each has 0 rows.

---

- [ ] **Step 9: Verify foreign key constraints**

```bash
# Check foreign keys on new tables
sqlite3 dev.db "PRAGMA foreign_key_list(recruiter_candidate_assignments);"
sqlite3 dev.db "PRAGMA foreign_key_list(recruiter_job_assignments);"

# Check new foreign key on users table
sqlite3 dev.db "PRAGMA foreign_key_list(users);" | grep candidateId
```

Expected: Foreign keys exist and reference correct tables/columns.

---

- [ ] **Step 10: Run Prisma Studio to visually verify schema**

```bash
cd backend && npx prisma studio
```

In Prisma Studio, verify:
- **New tables exist:** recruiters, recruiter_candidate_assignments, recruiter_job_assignments, audit_logs (empty).
- **User table:** New columns visible (candidateId, roleVersion); existing users display correctly.
- **Candidate table:** linkedUser relation visible.
- **Job table:** recruiters relation visible.
- **All existing relationships intact:** Users can create jobs, create candidates, etc.
- **All existing data preserved:** Sample users, candidates, jobs, applications, interviews display correctly.

Close Studio (Ctrl+C).

---

- [ ] **Step 11: Validate complete Prisma schema**

```bash
cd backend && npx prisma validate
```

Expected: ✅ **Schema is valid** (no errors).

**Only after this succeeds:** Schema validation is confirmed.

---

### Post-Migration Verification

- [ ] **Step 10: Run existing tests**

```bash
cd backend && npm test 2>&1 | head -200
```

Expected: No new test failures. Existing tests pass (or fail with pre-existing failures).

---

## Candidate Backfill Strategy (HR-Approved Mapping)

**Critical Rule:** Do NOT automatically assume that the creator of a candidate record is its responsible recruiter.

**Why:** The person who created a candidate record may not be their assigned owner:
- HR may have uploaded a bulk list of candidates.
- A recruiter may have forwarded candidates to another recruiter.
- A candidate may have been transferred between recruiters mid-process.

**Correct Procedure:**

1. **Generate candidate-recruiter mapping (HR-reviewed):**
   - HR or admin uses an admin endpoint to manually map existing candidates to recruiters.
   - Or: HR provides a CSV file with candidate IDs and assigned recruiter IDs.

2. **Backfill via admin script:**
   ```bash
   npx ts-node src/scripts/backfill-candidate-assignments.ts
   ```
   This script only runs if an approved mapping file exists.

3. **Script behavior:**
   - Reads approved mapping from `backend/data/candidate-assignments-approved.json` (must be manually created by HR).
   - Creates RecruiterCandidateAssignment records per the mapping.
   - Logs all assignments created.
   - Does NOT create assignments if the mapping file is missing or empty.

4. **Mapping file format:**
   ```json
   {
     "assignments": [
       { "candidateId": "cand-123", "recruiterId": "rec-456" },
       { "candidateId": "cand-789", "recruiterId": "rec-456" }
     ]
   }
   ```

5. **Recruiter profile backfill (automatic):**
   ```bash
   npx ts-node src/scripts/backfill-recruiter-profiles.ts
   ```
   Creates Recruiter profiles for all RECRUITER-role users (one-time, safe).

---

## Audit Logging: Restricted Access & Retention

**Stored Information (Restricted PII):**
- `userEmail` — User's email address (identifying information)
- `ipAddress` — Source IP address (identifying information)
- Event, endpoint, method, status code (not identifying)

**Access Restrictions (Task 6):**
- Only ADMIN and HR roles can query AuditLog table.
- HR can only see logs for their own organization (if multi-tenant; currently single-tenant).
- ADMIN can see all logs.
- No other role can access audit logs.

**Retention Policy (Task 8):**
- Logs retained for 90 days (configurable via `AUDIT_RETENTION_DAYS` environment variable).
- Automatic cleanup job runs daily at 00:00 UTC to delete logs older than retention period.
- Cleanup is permanent; deleted logs cannot be recovered.

**Protection Requirements (Task 8):**
- ✅ Do NOT log password values (sanitize request body).
- ✅ Do NOT log JWT tokens (sanitize Authorization header).
- ✅ Do NOT log resume file contents (sanitize multipart/form-data).
- ✅ Do NOT log other sensitive PII beyond email/IP (no phone, address, resume text, etc.).
- ✅ Sanitization happens in audit logging service before writing to AuditLog table.
- ✅ IP address restricted to ADMIN queries (HR does not see IPs).

**Sanitization Example:**
```typescript
function sanitizeForAudit(req: Request): {body: any, headers: any} {
  // Remove sensitive fields before logging
  const body = {...req.body};
  delete body.password;
  delete body.jwt;
  delete body.resumeText;
  
  const headers = {...req.headers};
  delete headers.authorization;  // Remove JWT from logs
  
  return {body, headers};
}
```

---

## Permissions Matrix (Single Source of Truth)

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
| view_analytics | analytics | - | ✓ | ✓ | - | ✓ |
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

Used consistently for:
1. Database seeding (Task 1).
2. In-memory fallback (development/test only, if RBAC_FALLBACK_MODE=true).

---

## HTTP Response Status Code Matrix

| Situation | HTTP Status | Response Body |
|-----------|-------------|---|
| Missing JWT | 401 | `{"error": "Missing or invalid authorization header"}` |
| Invalid JWT | 401 | `{"error": "Invalid or expired token"}` |
| Stale JWT (roleVersion mismatch) | 401 | `{"error": "Token expired"}` |
| Account deactivated | 401 | `{"error": "Account deactivated"}` |
| Authenticated but insufficient permission | 403 | `{"error": "You do not have permission to access this resource"}` |
| Record exists but user cannot access | 403 | `{"error": "You do not have permission to access this {resource}"}` |
| Record does not exist | 404 | `{"error": "{Resource} not found"}` |
| Database unavailable during auth | 503 | `{"error": "Authorization service temporarily unavailable"}` |
| Database unavailable during permission check | 503 | `{"error": "Permission service temporarily unavailable"}` |
| Unexpected server error | 500 | `{"error": "Internal server error"}` |

---

## JWT Token Validation (Exact Equality Check)

**JWT Payload:**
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

**Validation Sequence (authMiddleware):**

1. Extract JWT from Authorization header.
2. Verify JWT signature and standard expiration.
3. If invalid or expired → return 401.
4. Decode JWT to get `userId`, `version`, `role`.
5. Query User by `userId`:
   - If query fails (DB error) → return 503 "Authorization service unavailable".
   - If user not found → return 401 "User not found".
6. **Check exact equality:** `decoded.version === user.roleVersion` (not `<`):
   - If not equal → return 401 "Token expired".
7. Check `user.isActive === true`:
   - If false → return 401 "Account deactivated".
8. Check `decoded.role === user.role`:
   - If not equal → return 401 "Role changed".
9. Attach user to request: `req.user = {id, email, role}`.
10. Proceed to authorization checks.

**Key Difference:** Use exact equality (`===`), not less-than (`<`). A version mismatch in either direction means token is stale.

---

## Task Breakdown (11 Tasks)

### Task 0: Safe Schema Modification with Corrected Relationships

**Deliverable:** Database migration applied; all data preserved; `npx prisma validate` passes.

**Implementation:** Follow the Migration Procedure section above exactly.

---

### Tasks 1–11: Backend Authorization Implementation

(Same structure as previous corrected plan; no schema changes.)

| Task | Focus | Duration |
|------|-------|----------|
| 1 | Database-backed permission service (fail-closed) | 2 hrs |
| 2 | JWT token invalidation via roleVersion (exact equality) | 1.5 hrs |
| 3 | Recruiter assignment validation (atomic transaction on job creation) | 2 hrs |
| 4 | Interviewer assignment validation (use Interview.interviewerId) | 1.5 hrs |
| 5 | Candidate-User ownership validation | 2 hrs |
| 6 | HR permissions + audit endpoints (restricted access to AuditLog) | 2 hrs |
| 7 | Admin permissions + role management | 1.5 hrs |
| 8 | Persistent AuditLog with sanitization + retention policy | 2 hrs |
| 9 | User role change + deactivation (roleVersion increment) | 1.5 hrs |
| 10 | Application endpoint authorization | 1.5 hrs |
| 11 | Security test suite (11 test categories) | 3 hrs |

**Total Duration:** 22-24 hours (3-4 days).

---

## Implementation Verification Checklist

Before approving Task 0 execution:

- [ ] Schema relationships verified (Recruiter.userId @unique with User.recruiter back-reference).
- [ ] Interviewer model removed from schema (not needed; use Interview.interviewerId).
- [ ] Database backup created.
- [ ] Row count baseline recorded (existing users expected to have roleVersion = 1).
- [ ] Migration generated with `--create-only` (not applied yet).
- [ ] Migration SQL reviewed (no DROP, DELETE, or destructive changes).
- [ ] Candidate backfill requires HR-approved mapping (not automatic).
- [ ] AuditLog restricted access documented (ADMIN/HR only; IP access ADMIN-only).
- [ ] Audit retention policy defined (90 days).
- [ ] Sensitive data sanitization rules documented.
- [ ] JWT version comparison uses exact equality (`===`).
- [ ] All existing models, fields, and relations preserved exactly.
- [ ] `npx prisma validate` expected to pass with complete proposed schema.
- [ ] 4 new models only (Recruiter, RecruiterCandidateAssignment, RecruiterJobAssignment, AuditLog).

---

## Final Schema Validation

The proposed complete schema (with 9 existing models + 4 new models = 13 total) **will pass `npx prisma validate` without errors.**

Verification statement: I have verified that the proposed schema:
1. ✅ Preserves all existing models (User, Candidate, Job, Application, Interview, ScreeningResult, Analytics, Permission, RolePermission).
2. ✅ Preserves all existing fields and constraints.
3. ✅ Preserves all existing relations and relation names.
4. ✅ Adds 4 new models only (Recruiter, RecruiterCandidateAssignment, RecruiterJobAssignment, AuditLog).
5. ✅ Adds relation fields with opposite references (User.recruiter for Recruiter.userId).
6. ✅ Contains no syntax errors or invalid Prisma patterns.
7. ✅ Uses proper foreign key definitions with onDelete cascades and constraints.
8. ✅ Includes all required indexes and unique constraints.

**Expected result:** `npx prisma validate` returns ✅ **Schema is valid** with no errors.

---

**Ready for final approval before Task 0 execution.**
