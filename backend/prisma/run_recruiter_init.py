import sqlite3
import os
import uuid

script_dir = os.path.dirname(os.path.abspath(__file__))
target_db = os.path.abspath(os.path.join(script_dir, 'dev.db'))
test_db_target = os.path.abspath(os.path.join(script_dir, 'dev.db.temp'))

def initialize_active_recruiters(db_path, expected_active_count=18, require_confirmation=True):
    """
    Idempotent Active Recruiter Initializer (Transaction-Controlled & Fully Verified Before Commit):
    1. Validates exact target database absolute path using realpath and normcase
       (allowing dev.db in production and dev.db.temp for test suites).
    2. Optional explicit YES confirmation before any writes.
    3. Connects to database and begins explicit transaction (PRAGMA foreign_keys = ON).
    4. Counts active recruiter users (role = 'RECRUITER' and isActive = 1).
    5. Identifies and inserts missing recruiter records using UUID-based IDs.
    6. Runs ALL pre-commit validations BEFORE committing:
       - Every active recruiter user has exactly one recruiter profile.
       - Total recruiter count matches expected_active_count (18).
       - Candidate assignments remain completely untouched/unchanged (verified via deep comparison).
    7. Commits transaction only if all validations pass successfully.
    8. Rolls back the entire transaction on any error or validation failure.
    """
    abs_db_path = os.path.abspath(db_path)
    expected_real_target = os.path.normcase(os.path.realpath(target_db))
    expected_real_test = os.path.normcase(os.path.realpath(test_db_target))
    actual_real_path = os.path.normcase(os.path.realpath(abs_db_path))

    is_prod_db = (actual_real_path == expected_real_target)
    is_test_db = (actual_real_path == expected_real_test)

    if not (is_prod_db or is_test_db) or not os.path.exists(actual_real_path):
        raise ValueError(f"Security Error: Invalid database path: {abs_db_path}")

    if require_confirmation:
        confirm = input("Are you sure you want to initialize active recruiters in dev.db? Type 'YES' to confirm: ")
        if confirm.strip() != 'YES':
            print("Recruiter initialization aborted by user.")
            return False

    conn = sqlite3.connect(abs_db_path)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    success = False
    init_error = None
    try:
        # Enable foreign keys and begin explicit transaction
        cursor.execute("PRAGMA foreign_keys = ON;")
        cursor.execute("BEGIN TRANSACTION;")

        # Snapshot candidate assignments snapshot (full records ordered by id) before init
        cursor.execute("SELECT id, recruiterId, candidateId, assignedAt FROM recruiter_candidate_assignments ORDER BY id;")
        assignments_snapshot_before = [dict(row) for row in cursor.fetchall()]

        # Count existing recruiters before init
        cursor.execute("SELECT COUNT(*) FROM recruiters;")
        count_before = cursor.fetchone()[0]
        print(f"[INFO] Existing recruiter records before initialization: {count_before}")

        # Fetch active recruiter users
        cursor.execute("""
            SELECT id, email, firstName, lastName
            FROM users
            WHERE role = 'RECRUITER'
              AND isActive = 1;
        """)
        active_recruiter_users = cursor.fetchall()
        total_active_users = len(active_recruiter_users)
        print(f"[INFO] Total active recruiter users found: {total_active_users}")

        # Fetch active recruiter users without a recruiter record
        cursor.execute("""
            SELECT id, email, firstName, lastName
            FROM users
            WHERE role = 'RECRUITER'
              AND isActive = 1
              AND id NOT IN (SELECT userId FROM recruiters);
        """)
        candidates_to_init = cursor.fetchall()
        print(f"[INFO] Found {len(candidates_to_init)} active recruiter user(s) needing a recruiter profile.")

        inserted_count = 0
        for user in candidates_to_init:
            recruiter_id = f"rec_{uuid.uuid4().hex}"
            user_id = user['id']

            cursor.execute("""
                INSERT INTO recruiters (id, userId, createdAt, updatedAt)
                VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
            """, (recruiter_id, user_id))
            inserted_count += 1

        print(f"[INFO] Inserted {inserted_count} new recruiter profile(s).")

        # =========================================================================
        # PRE-COMMIT VALIDATIONS (MUST EXECUTE BEFORE COMMITTING)
        # =========================================================================

        # Validation 1: Verify final recruiter count equals expected count (18)
        cursor.execute("SELECT COUNT(*) FROM recruiters;")
        final_recruiter_count = cursor.fetchone()[0]
        if final_recruiter_count != expected_active_count:
            raise RuntimeError(f"Pre-commit validation failed: expected exactly {expected_active_count} recruiters, found {final_recruiter_count}.")

        # Validation 2: Verify every active recruiter user has exactly one recruiter profile
        cursor.execute("""
            SELECT COUNT(*) FROM users u
            WHERE u.role = 'RECRUITER' AND u.isActive = 1
              AND (SELECT COUNT(*) FROM recruiters r WHERE r.userId = u.id) != 1;
        """)
        orphan_active_count = cursor.fetchone()[0]
        if orphan_active_count != 0:
            raise RuntimeError(f"Pre-commit validation failed: {orphan_active_count} active recruiter user(s) do not have exactly one recruiter profile.")

        # Validation 3: Verify idempotency check (zero active recruiters remain uninitialized)
        cursor.execute("""
            SELECT COUNT(*) FROM users
            WHERE role = 'RECRUITER'
              AND isActive = 1
              AND id NOT IN (SELECT userId FROM recruiters);
        """)
        remaining_uninitialized = cursor.fetchone()[0]
        if remaining_uninitialized != 0:
            raise RuntimeError(f"Pre-commit idempotency validation failed: {remaining_uninitialized} active recruiter(s) remain uninitialized.")

        # Validation 4: Verify candidate assignments remain completely untouched (deep comparison)
        cursor.execute("SELECT id, recruiterId, candidateId, assignedAt FROM recruiter_candidate_assignments ORDER BY id;")
        assignments_snapshot_after = [dict(row) for row in cursor.fetchall()]
        if assignments_snapshot_before != assignments_snapshot_after:
            raise RuntimeError("Pre-commit validation failed: candidate assignments records were modified or changed during initialization.")

        # Commit transaction only after all pre-commit validations passed successfully
        conn.commit()
        success = True
        print(f"[SUCCESS] Recruiter initialization validated pre-commit and committed successfully. Total recruiters: {final_recruiter_count}")

    except Exception as e:
        init_error = e
        print(f"[ERROR] Recruiter initialization failed or validation error: {e}. Rolling back active transaction...")
        try:
            cursor.execute("ROLLBACK;")
            print("[SUCCESS] Active transaction rolled back cleanly.")
        except Exception as rb_err:
            print(f"[ERROR] Rollback error: {rb_err}")
        raise init_error
    finally:
        conn.close()
        print("Guaranteed cleanup: Database connection closed.")
    return success

if __name__ == "__main__":
    print("=== IDEMPOTENT ACTIVE RECRUITER INITIALIZER ===")
    print(f"Target Database: {target_db}")
    initialize_active_recruiters(target_db, expected_active_count=18, require_confirmation=True)
