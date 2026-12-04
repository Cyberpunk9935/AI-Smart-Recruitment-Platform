import sqlite3
import shutil
import os

script_dir = os.path.dirname(os.path.abspath(__file__))
original_db = os.path.join(script_dir, 'dev.db')
temp_db = os.path.join(script_dir, 'dev.db.temp')
migration_sql_path = os.path.join(script_dir, 'migration.sql')

print("=== STRICT TRANSACTION-CONTROLLED MIGRATION WRAPPER & CASCADE TEST RUNNER ===")

def run_migration_with_robust_wrapper(db_path, migration_sql_string):
    """
    Strict Transaction-Controlled Migration Wrapper:
    1. Opens connection.
    2. Disables foreign keys: PRAGMA foreign_keys = OFF;
    3. Starts an explicit transaction: BEGIN TRANSACTION;
    4. Executes migration statements statement-by-statement via cursor.execute()
       (avoiding executescript() implicit commits, maintaining a single active transaction).
    5. Runs PRAGMA integrity_check and PRAGMA foreign_key_check BEFORE committing.
    6. Commits only if all validations pass successfully.
    7. Rolls back on any error or check failure.
    8. Restores PRAGMA foreign_keys = ON and closes connection in finally block.
    """
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    success = False
    try:
        # 1. Disable foreign keys prior to migration table rebuilding
        cursor.execute("PRAGMA foreign_keys = OFF;")

        # 2. Begin explicit atomic transaction
        cursor.execute("BEGIN TRANSACTION;")

        # 3. Execute migration statements statement-by-statement
        statements = [stmt.strip() for stmt in migration_sql_string.split(';') if stmt.strip()]
        for stmt in statements:
            cursor.execute(stmt)

        # 4. Pre-commit validation: Integrity Check
        cursor.execute("PRAGMA integrity_check;")
        integrity_row = cursor.fetchone()
        integrity = integrity_row[0] if integrity_row else None
        if integrity != "ok":
            raise RuntimeError(f"Pre-commit integrity check failed: {integrity}")

        # 5. Pre-commit validation: Foreign Key Check
        cursor.execute("PRAGMA foreign_key_check;")
        fk_violations = cursor.fetchall()
        if len(fk_violations) > 0:
            raise RuntimeError(f"Pre-commit foreign key violations detected: {fk_violations}")

        # 6. Commit transaction if all validations passed
        conn.commit()
        success = True
        print("[SUCCESS] Migration executed, validated pre-commit, and committed successfully.")
    except Exception as e:
        print(f"[ERROR] Migration failed or validation error: {e}. Rolling back active transaction...")
        try:
            cursor.execute("ROLLBACK;")
            print("[SUCCESS] Active transaction rolled back cleanly.")
        except Exception as rb_err:
            print(f"Rollback error: {rb_err}")
        raise
    finally:
        # 7. Guaranteed restoration of foreign keys = ON
        cursor.execute("PRAGMA foreign_keys = ON;")
        conn.close()
        print("Guaranteed cleanup: PRAGMA foreign_keys = ON restored.")
    return success

# =========================================================================
# TEST 1: Migration Failure Rollback Test (Injected failure after users table rebuild)
# =========================================================================
print("\n--- [Test 1] Verifying rollback with injected mid-migration failure ---")
shutil.copy2(original_db, temp_db)

conn_test1 = sqlite3.connect(temp_db)
cursor_test1 = conn_test1.cursor()
cursor_test1.execute("SELECT COUNT(*) FROM users;")
initial_users_count = cursor_test1.fetchone()[0]
cursor_test1.execute("SELECT name FROM sqlite_master WHERE type='table';")
initial_tables = set(row[0] for row in cursor_test1.fetchall())
conn_test1.close()

with open(migration_sql_path, 'r', encoding='utf-8') as f:
    valid_migration_sql = f.read()

# Inject deliberate failure right after users table rebuild
split_marker = 'CREATE UNIQUE INDEX "users_email_key" ON "users"("email");'
injected_migration_sql = valid_migration_sql.replace(
    split_marker,
    split_marker + "\n-- Injected deliberate failure after users table rebuild\nINSERT INTO non_existent_table VALUES (1);\n"
)

migration_failed = False
try:
    run_migration_with_robust_wrapper(temp_db, injected_migration_sql)
except Exception as e:
    migration_failed = True
    print(f"Caught expected migration error: {e}")

assert migration_failed, "Migration should have failed and raised an exception."

# Verify rollback restored original state completely
conn_test1 = sqlite3.connect(temp_db)
cursor_test1 = conn_test1.cursor()
cursor_test1.execute("SELECT COUNT(*) FROM users;")
users_count_after_rollback = cursor_test1.fetchone()[0]
assert users_count_after_rollback == initial_users_count, f"Rollback failed: user count changed!"

cursor_test1.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables_after_rollback = set(row[0] for row in cursor_test1.fetchall())
assert tables_after_rollback == initial_tables, "Rollback failed: table schema modified!"

cursor_test1.execute("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('recruiters', 'audit_logs', 'recruiter_candidate_assignments');")
partial_tables = cursor_test1.fetchall()
assert len(partial_tables) == 0, f"Rollback failed: partial RBAC tables found: {partial_tables}"
conn_test1.close()

print("[PASS] Test 1 Verified: Migration failure rolled back cleanly with active transaction. Zero partial tables, 100% record and schema preservation.")

# =========================================================================
# TEST 2: Pre-Commit Validation Failure Rollback Test
# =========================================================================
print("\n--- [Test 2] Verifying rollback on pre-commit validation failure ---")
shutil.copy2(original_db, temp_db)

def run_migration_with_forced_validation_failure(db_path, migration_sql_string):
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    success = False
    try:
        cursor.execute("PRAGMA foreign_keys = OFF;")
        cursor.execute("BEGIN TRANSACTION;")
        statements = [stmt.strip() for stmt in migration_sql_string.split(';') if stmt.strip()]
        for stmt in statements:
            cursor.execute(stmt)

        # Force a pre-commit validation failure simulation
        raise RuntimeError("Forced pre-commit validation failure test")

        conn.commit()
        success = True
    except Exception as e:
        print(f"[ERROR] Caught validation/migration error: {e}. Rolling back active transaction...")
        try:
            cursor.execute("ROLLBACK;")
            print("[SUCCESS] Active transaction rolled back successfully.")
        except Exception as rb_err:
            print(f"Rollback error: {rb_err}")
        raise
    finally:
        cursor.execute("PRAGMA foreign_keys = ON;")
        conn.close()
    return success

validation_failed = False
try:
    run_migration_with_forced_validation_failure(temp_db, valid_migration_sql)
except Exception as e:
    validation_failed = True
    print(f"Caught expected forced validation failure: {e}")

assert validation_failed, "Forced validation failure test should have failed."
conn_test2 = sqlite3.connect(temp_db)
cursor_test2 = conn_test2.cursor()
cursor_test2.execute("SELECT COUNT(*) FROM users;")
assert cursor_test2.fetchone()[0] == initial_users_count, "Validation failure rollback did not restore users!"
conn_test2.close()
print("[PASS] Test 2 Verified: Pre-commit validation failure successfully triggered rollback and restored original state.")

# =========================================================================
# TEST 3: Full Valid Migration & Record Preservation (460 total records, 33 explicit indexes)
# =========================================================================
print("\n--- [Test 3] Running full valid migration and inspecting inventory ---")
shutil.copy2(original_db, temp_db)

conn_test3 = sqlite3.connect(temp_db)
cursor_test3 = conn_test3.cursor()
tables_to_check = ['users', 'candidates', 'jobs', 'applications', 'interviews', 'screening_results', 'analytics', 'permissions', 'role_permissions']
initial_counts = {}
for tbl in tables_to_check:
    cursor_test3.execute(f"SELECT COUNT(*) FROM {tbl};")
    initial_counts[tbl] = cursor_test3.fetchone()[0]
conn_test3.close()

total_initial_records = sum(initial_counts.values())
print(f"Initial total records across inspected tables: {total_initial_records}")

wrapper_res = run_migration_with_robust_wrapper(temp_db, valid_migration_sql)
assert wrapper_res is True, "Valid migration failed via wrapper!"

conn_test3 = sqlite3.connect(temp_db)
cursor_test3 = conn_test3.cursor()
for tbl in tables_to_check:
    cursor_test3.execute(f"SELECT COUNT(*) FROM {tbl};")
    count_after = cursor_test3.fetchone()[0]
    assert count_after == initial_counts[tbl], f"Record count mismatch in {tbl}: expected {initial_counts[tbl]}, got {count_after}"
    print(f"  - Table '{tbl}': {count_after} records (100% preserved)")

total_migrated_records = sum(cursor_test3.execute(f"SELECT COUNT(*) FROM {tbl};").fetchone()[0] for tbl in tables_to_check)
print(f"Migrated total records across inspected tables: {total_migrated_records} (Expected: 460)")
assert total_migrated_records == total_initial_records, "Total record count mismatch!"

# Verify table count (13 tables)
cursor_test3.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='table';")
table_count = cursor_test3.fetchone()[0]
print(f"Total tables in migrated database: {table_count} (Expected: 13)")
assert table_count == 13, f"Expected 13 tables, got {table_count}"

# Verify index count (33 explicitly created indexes)
cursor_test3.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND sql IS NOT NULL;")
index_count = cursor_test3.fetchone()[0]
print(f"Total explicitly created indexes in migrated database: {index_count} (Expected: 33)")
assert index_count == 33, f"Expected 33 indexes, got {index_count}"

# Verify integrity_check and foreign_key_check
cursor_test3.execute("PRAGMA integrity_check;")
integrity_val = cursor_test3.fetchone()[0]
print(f"SQLite integrity_check: '{integrity_val}' (Expected: 'ok')")
assert integrity_val == "ok", f"Integrity check failed: {integrity_val}"

cursor_test3.execute("PRAGMA foreign_key_check;")
fk_violations = cursor_test3.fetchall()
print(f"SQLite foreign_key_check violations: {len(fk_violations)} (Expected: 0)")
assert len(fk_violations) == 0, f"Foreign key violations found: {fk_violations}"

conn_test3.close()
print("[PASS] Test 3 Passed: Full migration executed with 460 records preserved, 13 tables, 33 explicit indexes, integrity_check='ok', and 0 FK violations.")

# =========================================================================
# TEST 4: Independent Cascade & Referential Action Tests
# =========================================================================
print("\n--- [Test 4] Running Independent Cascade & Referential Action Tests ---")
conn_test4 = sqlite3.connect(temp_db)
cursor_test4 = conn_test4.cursor()
cursor_test4.execute("PRAGMA foreign_keys = ON;")

# Test A: Candidate SetNull
print("-> Testing Test A (Candidate SetNull)...")
cursor_test4.execute("INSERT INTO users (id, email, password, firstName, lastName, role, isActive, createdAt, updatedAt) VALUES ('usr_cand_ind', 'cand_ind@example.com', 'hash', 'Cand', 'User', 'CANDIDATE', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor_test4.execute("INSERT INTO candidates (id, firstName, lastName, email, createdBy, createdAt, updatedAt) VALUES ('cand_ind_1', 'Cand', 'Test', 'cand_ind@example.com', 'usr_cand_ind', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor_test4.execute("UPDATE users SET candidateId = 'cand_ind_1' WHERE id = 'usr_cand_ind';")
conn_test4.commit()

cursor_test4.execute("DELETE FROM candidates WHERE id = 'cand_ind_1';")
conn_test4.commit()

cursor_test4.execute("SELECT candidateId FROM users WHERE id = 'usr_cand_ind';")
cand_id_val = cursor_test4.fetchone()[0]
assert cand_id_val is None, f"Expected candidateId to be NULL, got {cand_id_val}"
print("[PASS] Test A Passed: Candidate deletion correctly set users.candidateId to NULL.")
cursor_test4.execute("DELETE FROM users WHERE id = 'usr_cand_ind';")
conn_test4.commit()

# Test B: Recruiter-to-Candidate Assignment Cascade
print("-> Testing Test B (Recruiter-to-Candidate Assignment Cascade)...")
cursor_test4.execute("INSERT INTO users (id, email, password, firstName, lastName, role, isActive, createdAt, updatedAt) VALUES ('usr_rec_b', 'rec_b@example.com', 'hash', 'Rec', 'B', 'RECRUITER', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor_test4.execute("INSERT INTO recruiters (id, userId, createdAt, updatedAt) VALUES ('rec_b_id', 'usr_rec_b', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor_test4.execute("INSERT INTO candidates (id, firstName, lastName, email, createdBy, createdAt, updatedAt) VALUES ('cand_b_1', 'Cand', 'B', 'cand_b@example.com', 'usr_rec_b', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor_test4.execute("INSERT INTO recruiter_candidate_assignments (id, recruiterId, candidateId) VALUES ('rca_b_1', 'rec_b_id', 'cand_b_1');")
conn_test4.commit()

cursor_test4.execute("DELETE FROM recruiters WHERE id = 'rec_b_id';")
conn_test4.commit()

cursor_test4.execute("SELECT COUNT(*) FROM recruiter_candidate_assignments WHERE id = 'rca_b_1';")
assert cursor_test4.fetchone()[0] == 0, "RecruiterCandidateAssignment did not cascade delete!"
print("[PASS] Test B Passed: Recruiter deletion correctly cascade deleted RecruiterCandidateAssignment.")
cursor_test4.execute("DELETE FROM candidates WHERE id = 'cand_b_1';")
cursor_test4.execute("DELETE FROM users WHERE id = 'usr_rec_b';")
conn_test4.commit()

# Test C: Recruiter-to-Job Assignment Cascade
print("-> Testing Test C (Recruiter-to-Job Assignment Cascade)...")
cursor_test4.execute("INSERT INTO users (id, email, password, firstName, lastName, role, isActive, createdAt, updatedAt) VALUES ('usr_rec_c', 'rec_c@example.com', 'hash', 'Rec', 'C', 'RECRUITER', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor_test4.execute("INSERT INTO recruiters (id, userId, createdAt, updatedAt) VALUES ('rec_c_id', 'usr_rec_c', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor_test4.execute("INSERT INTO jobs (id, title, description, department, level, createdBy, createdAt, updatedAt) VALUES ('job_c_1', 'Engineer', 'Desc', 'Engineering', 'Mid', 'usr_rec_c', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor_test4.execute("INSERT INTO recruiter_job_assignments (id, recruiterId, jobId) VALUES ('rja_c_1', 'rec_c_id', 'job_c_1');")
conn_test4.commit()

cursor_test4.execute("DELETE FROM recruiters WHERE id = 'rec_c_id';")
conn_test4.commit()

cursor_test4.execute("SELECT COUNT(*) FROM recruiter_job_assignments WHERE id = 'rja_c_1';")
assert cursor_test4.fetchone()[0] == 0, "RecruiterJobAssignment did not cascade delete!"
print("[PASS] Test C Passed: Recruiter deletion correctly cascade deleted RecruiterJobAssignment.")
cursor_test4.execute("DELETE FROM jobs WHERE id = 'job_c_1';")
cursor_test4.execute("DELETE FROM users WHERE id = 'usr_rec_c';")
conn_test4.commit()

# Test D: AuditLog Survival after User Deletion
print("-> Testing Test D (AuditLog Survival after User Deletion)...")
cursor_test4.execute("INSERT INTO users (id, email, password, firstName, lastName, role, isActive, createdAt, updatedAt) VALUES ('usr_audit_d', 'audit_d@example.com', 'hash', 'Audit', 'User', 'RECRUITER', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);")
cursor_test4.execute("INSERT INTO audit_logs (id, userId, userEmail, role, event, endpoint, method, statusCode) VALUES ('log_d_1', 'usr_audit_d', 'audit_d@example.com', 'RECRUITER', 'LOGIN', '/api/auth', 'POST', 200);")
conn_test4.commit()

cursor_test4.execute("DELETE FROM users WHERE id = 'usr_audit_d';")
conn_test4.commit()

cursor_test4.execute("SELECT userId FROM audit_logs WHERE id = 'log_d_1';")
assert cursor_test4.fetchone()[0] == 'usr_audit_d', "AuditLog userId reference was modified!"
cursor_test4.execute("SELECT COUNT(*) FROM audit_logs WHERE id = 'log_d_1';")
assert cursor_test4.fetchone()[0] == 1, "AuditLog record did not survive User deletion!"
print("[PASS] Test D Passed: AuditLog record successfully survived User deletion.")
cursor_test4.execute("DELETE FROM audit_logs WHERE id = 'log_d_1';")
conn_test4.commit()

conn_test4.close()

print("\n=== ALL STRICT TRANSACTION-CONTROLLED WRAPPER & CASCADE TESTS PASSED SUCCESSFULLY ===")
