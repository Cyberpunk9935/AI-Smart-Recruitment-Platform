-- =========================================================================
-- MANUALLY CONSTRUCTED MIGRATION SQL FOR TASK 0 (TRANSACTION-CONTROLLED)
-- RBAC, Recruiter Assignments, & Audit Logging
-- Target: SQLite
-- Note: Transaction management and PRAGMA foreign_keys are managed entirely by the migration execution wrapper.
-- =========================================================================

-- =========================================================================
-- TABLE REBUILDING: "users" (Adding candidateId and roleVersion)
-- =========================================================================

CREATE TABLE "new_users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'RECRUITER',
    "company" TEXT,
    "avatar" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "candidateId" TEXT,
    "roleVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "users_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Copy existing records from users to new_users
INSERT INTO "new_users" (
    "id", "email", "password", "firstName", "lastName", "role", "company", "avatar", "isActive", "createdAt", "updatedAt"
)
SELECT
    "id", "email", "password", "firstName", "lastName", "role", "company", "avatar", "isActive", "createdAt", "updatedAt"
FROM "users";

-- Drop original users table
DROP TABLE "users";

-- Rename new_users to users
ALTER TABLE "new_users" RENAME TO "users";

-- Recreate unique indexes for users
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_candidateId_key" ON "users"("candidateId");

-- =========================================================================
-- NEW TABLES: RBAC & AUDIT LOGGING
-- =========================================================================

-- 1. Recruiter model (One-to-One with User)
CREATE TABLE "recruiters" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "recruiters_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "recruiters_userId_key" ON "recruiters"("userId");

-- 2. Recruiter-Candidate assignment model
CREATE TABLE "recruiter_candidate_assignments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recruiterId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "assignedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "recruiter_candidate_assignments_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "recruiters" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "recruiter_candidate_assignments_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "recruiter_candidate_assignments_recruiterId_candidateId_key" ON "recruiter_candidate_assignments"("recruiterId", "candidateId");
CREATE INDEX "recruiter_candidate_assignments_candidateId_idx" ON "recruiter_candidate_assignments"("candidateId");

-- 3. Recruiter-Job assignment model
CREATE TABLE "recruiter_job_assignments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recruiterId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "assignedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "recruiter_job_assignments_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "recruiters" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "recruiter_job_assignments_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "recruiter_job_assignments_recruiterId_jobId_key" ON "recruiter_job_assignments"("recruiterId", "jobId");
CREATE INDEX "recruiter_job_assignments_jobId_idx" ON "recruiter_job_assignments"("jobId");

-- 4. Audit Log model
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "userEmail" TEXT,
    "role" TEXT,
    "event" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL,
    "reason" TEXT,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT
);

CREATE INDEX "audit_logs_userId_idx" ON "audit_logs"("userId");
CREATE INDEX "audit_logs_timestamp_idx" ON "audit_logs"("timestamp");
CREATE INDEX "audit_logs_event_idx" ON "audit_logs"("event");
CREATE INDEX "audit_logs_statusCode_idx" ON "audit_logs"("statusCode");
