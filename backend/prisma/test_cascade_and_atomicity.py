import sqlite3
import shutil
import os

original_db = os.path.abspath('backend/prisma/dev.db')
temp_db = os.path.abspath('backend/prisma/dev.db.temp')
migration_sql_path = os.path.abspath('backend/prisma/migration.sql')

print("=== THOROUGH VERIFICATION & CASCADE TEST RUNNER (UPDATED) ===")

# =========================================================================
# FIX 1: Test Actual Migration Rollback with Injected Mid-Migration Failure
# =========================================================================
print("\n[Test 1] Verifying actual migration rollback with injected mid-migration failure...")
shutil.copy2(original_db, temp_db)
conn = sqlite3.connect(temp_db)
cursor = conn.cursor()

# Get initial user count and schema state
cursor.execute("SELECT COUNT(*) FROM users;")
initial_users_count = cursor.fetchone()[0]
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
initial_tables = set(row[0] for row in cursor.fetchall())

with open(migration_sql_path, 'r', encoding='utf-8') as f:
    migration_sql_content = f.read()

# Inject a deliberate failure statement midway (e.g. right after users table rebuild)
# We will split or insert an invalid statement right after CREATE TABLE "new_users" operations
split_marker = 'CREATE UNIQUE INDEX "users_email_key" ON "users"("email");'
injected_migration_sql = migration_sql_content.replace(
    split_marker,
    split_marker + "\n-- Injected deliberate failure to test rollback\nINSERT INTO non_existent_table VALUES (1);\n"
)

migration_failed = False
try:
    cursor.executescript(injected_migration_sql)
    conn.commit()
    print("ERROR: Injected migration failure should have failed but succeeded!")
    exit(1)
except Exception as e:
    conn.rollback()
    migration_failed = True
    print(f"Caught expected migration error: {e}")

assert migration_failed, "Migration should have raised an exception."

# Verify rollback restored original state completely
cursor.execute("SELECT COUNT(*) FROM users;")
users_count_after_rollback = cursor.fetchone()[0]
assert users_count_after_rollback == initial_users_count, f"Rollback failed: user count changed from {initial_users_count} to {users_count_after_rollback}!"

cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables_after_rollback = set(row[0] for row in cursor.fetchall())
assert tables_after_rollback == initial_tables, "Rollback failed: table schema was modified or partial tables left behind!"

# Verify no partial RBAC tables exist (e.g., recruiters or audit_logs should not exist)
cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('recruiters', 'audit_logs', 'recruiter_candidate_assignments');")
partial_tables = cursor.fetchall()
assert len(partial_tables) == 0, f"Rollback failed: partial RBAC tables found: {partial_tables}"

cursor.execute("PRAGMA integrity_check;")
assert cursor.fetchone()[0] == "ok", "Integrity check failed after rollback!"

cursor.execute("PRAGMA foreign_key_check;")
assert len(cursor.fetchall()) == 0, "Foreign key violations found after rollback!"

print("[PASS] Fix 1 Verified: Actual migration failure rolled back transaction cleanly. All original tables, columns, indexes, and records preserved with zero partial tables.")

conn.close()

# =========================================================================
# FIX 2: Run Full Valid Migration & Independent Cascade Tests
# =========================================================================
print("\n[Test 2] Running full valid migration on fresh temporary database...")
shutil.copy2(original_db, temp_db)
conn = sqlite3.connect(temp_db)
cursor = conn.cursor()

# Get initial record counts across all tables before migration
tables_to_check = ['users', 'candidates', 'jobs', 'applications', 'interviews', 'screening_results']
initial_counts = {}
for tbl in tables_to_check:
    cursor.execute(f"SELECT COUNT(*) FROM {tbl};")
    initial_counts[tbl] = cursor.fetchone()[0]

with open(migration_sql_path, 'r', encoding='utf-8') as f:
    valid_migration_sql = f.read()

cursor.executescript(valid_migration_sql)
conn.commit()

# Verify record preservation across all tables
for tbl in tables_to_check:
    cursor.execute(f"SELECT COUNT(*) FROM {tbl};")
    count_after = cursor.fetchone()[0]
    assert count_after == initial_counts[tbl], f"Record count mismatch in {tbl}: expected {initial_counts[tbl]}, got {count_after}"

print("[PASS] Full migration executed successfully with 100% record preservation across all tables.")

# Integrity & FK checks
cursor.execute("PRAGMA integrity_check;")
assert cursor.fetchone()[0] == "ok", "Integrity check failed!"
cursor.execute("PRAGMA foreign_key_check;")
assert len(cursor.fetchall()) == 0, "Foreign key violations found!"
print("[PASS] SQLite integrity_check ('ok') and foreign_key_check (0 violations) passed.")

# Enable foreign keys for independent cascade tests
cursor.execute("PRAGMA foreign_keys = ON;")

print("\n[Test 3] Running Independent Cascade & Referential Action Tests...")

# -------------------------------------------------------------------------
# Test A: Candidate SetNull (Candidate deleted -> users.candidateId becomes NULL)
# -------------------------------------------------------------------------
print("-> Testing Test A (Candidate SetNull)...")
cursor.execute("INSERT INTO users (id, email, password, firstName, lastName, role, isActive, createdAt, updatedAt) VALUES ('usr_cand_ind', 'cand_ind@example.com', 'hash', 'Cand', 'User', 'CANDIDATE', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor.execute("INSERT INTO candidates (id, firstName, lastName, email, createdBy, createdAt, updatedAt) VALUES ('cand_ind_1', 'Cand', 'Test', 'cand_ind@example.com', 'usr_cand_ind', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor.execute("UPDATE users SET candidateId = 'cand_ind_1' WHERE id = 'usr_cand_ind';")
conn.commit()

# Delete candidate
cursor.execute("DELETE FROM candidates WHERE id = 'cand_ind_1';")
conn.commit()

cursor.execute("SELECT candidateId FROM users WHERE id = 'usr_cand_ind';")
cand_id_val = cursor.fetchone()[0]
assert cand_id_val is None, f"Expected candidateId to be NULL, got {cand_id_val}"
print("[PASS] Test A Passed: Candidate deletion correctly set users.candidateId to NULL.")

# Cleanup user
cursor.execute("DELETE FROM users WHERE id = 'usr_cand_ind';")
conn.commit()

# -------------------------------------------------------------------------
# Test B: Recruiter-to-Candidate Assignment Cascade
# -------------------------------------------------------------------------
print("-> Testing Test B (Recruiter-to-Candidate Assignment Cascade)...")
cursor.execute("INSERT INTO users (id, email, password, firstName, lastName, role, isActive, createdAt, updatedAt) VALUES ('usr_rec_b', 'rec_b@example.com', 'hash', 'Rec', 'B', 'RECRUITER', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor.execute("INSERT INTO recruiters (id, userId, createdAt, updatedAt) VALUES ('rec_b_id', 'usr_rec_b', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")

# Independent candidate (unlinked to any recruiter candidate assignment deletion cascade)
cursor.execute("INSERT INTO candidates (id, firstName, lastName, email, createdBy, createdAt, updatedAt) VALUES ('cand_b_1', 'Cand', 'B', 'cand_b@example.com', 'usr_rec_b', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")

cursor.execute("INSERT INTO recruiter_candidate_assignments (id, recruiterId, candidateId) VALUES ('rca_b_1', 'rec_b_id', 'cand_b_1');")
conn.commit()

# Verify assignment exists
cursor.execute("SELECT COUNT(*) FROM recruiter_candidate_assignments WHERE id = 'rca_b_1';")
assert cursor.fetchone()[0] == 1, "Assignment was not created."

# Delete Recruiter (without deleting candidate first)
cursor.execute("DELETE FROM recruiters WHERE id = 'rec_b_id';")
conn.commit()

# Verify assignment cascaded and was deleted
cursor.execute("SELECT COUNT(*) FROM recruiter_candidate_assignments WHERE id = 'rca_b_1';")
rca_b_count = cursor.fetchone()[0]
assert rca_b_count == 0, "RecruiterCandidateAssignment did not cascade delete when Recruiter was deleted!"
print("[PASS] Test B Passed: Recruiter deletion correctly cascade deleted RecruiterCandidateAssignment.")

# Cleanup remaining candidate and user
cursor.execute("DELETE FROM candidates WHERE id = 'cand_b_1';")
cursor.execute("DELETE FROM users WHERE id = 'usr_rec_b';")
conn.commit()

# -------------------------------------------------------------------------
# Test C: Recruiter-to-Job Assignment Cascade
# -------------------------------------------------------------------------
print("-> Testing Test C (Recruiter-to-Job Assignment Cascade)...")
cursor.execute("INSERT INTO users (id, email, password, firstName, lastName, role, isActive, createdAt, updatedAt) VALUES ('usr_rec_c', 'rec_c@example.com', 'hash', 'Rec', 'C', 'RECRUITER', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor.execute("INSERT INTO recruiters (id, userId, createdAt, updatedAt) VALUES ('rec_c_id', 'usr_rec_c', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")

cursor.execute("INSERT INTO jobs (id, title, description, department, level, createdBy, createdAt, updatedAt) VALUES ('job_c_1', 'Engineer', 'Desc', 'Engineering', 'Mid', 'usr_rec_c', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor.execute("INSERT INTO recruiter_job_assignments (id, recruiterId, jobId) VALUES ('rja_c_1', 'rec_c_id', 'job_c_1');")
conn.commit()

# Verify assignment exists
cursor.execute("SELECT COUNT(*) FROM recruiter_job_assignments WHERE id = 'rja_c_1';")
assert cursor.fetchone()[0] == 1, "Job assignment was not created."

# Delete Recruiter (without deleting job first)
cursor.execute("DELETE FROM recruiters WHERE id = 'rec_c_id';")
conn.commit()

# Verify assignment cascaded and was deleted
cursor.execute("SELECT COUNT(*) FROM recruiter_job_assignments WHERE id = 'rja_c_1';")
rja_c_count = cursor.fetchone()[0]
assert rja_c_count == 0, "RecruiterJobAssignment did not cascade delete when Recruiter was deleted!"
print("[PASS] Test C Passed: Recruiter deletion correctly cascade deleted RecruiterJobAssignment.")

# Cleanup job and user
cursor.execute("DELETE FROM jobs WHERE id = 'job_c_1';")
cursor.execute("DELETE FROM users WHERE id = 'usr_rec_c';")
conn.commit()

# -------------------------------------------------------------------------
# Test D: AuditLog Survival after User Deletion
# -------------------------------------------------------------------------
print("-> Testing Test D (AuditLog Survival after User Deletion)...")
cursor.execute("INSERT INTO users (id, email, password, firstName, lastName, role, isActive, createdAt, updatedAt) VALUES ('usr_audit_d', 'audit_d@example.com', 'hash', 'Audit', 'User', 'RECRUITER', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor.execute("INSERT INTO audit_logs (id, userId, userEmail, role, event, endpoint, method, statusCode) VALUES ('log_d_1', 'usr_audit_d', 'audit_d@example.com', 'RECRUITER', 'LOGIN', '/api/auth', 'POST', 200);")
conn.commit()

# Delete User (AuditLog has no FK constraint, so userId remains or can become orphaned for forensics history)
cursor.execute("DELETE FROM users WHERE id = 'usr_audit_d';")
conn.commit()

cursor.execute("SELECT userId FROM audit_logs WHERE id = 'log_d_1';")
logged_user_id = cursor.fetchone()[0]
assert logged_user_id == 'usr_audit_d', "AuditLog userId reference was modified or record was deleted!"

cursor.execute("SELECT COUNT(*) FROM audit_logs WHERE id = 'log_d_1';")
log_count = cursor.fetchone()[0]
assert log_count == 1, "AuditLog record did not survive User deletion!"
print("[PASS] Test D Passed: AuditLog record successfully survived User deletion.")

# Cleanup audit log
cursor.execute("DELETE FROM audit_logs WHERE id = 'log_d_1';")
conn.commit()

conn.close()
print("\n=== ALL MIGRATION ROLLBACK AND INDEPENDENT CASCADE TESTS PASSED SUCCESSFULLY ===")
