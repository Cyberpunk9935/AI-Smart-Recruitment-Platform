import sqlite3
import shutil
import os
from datetime import datetime

script_dir = os.path.dirname(os.path.abspath(__file__))
target_db = os.path.abspath(os.path.join(script_dir, 'dev.db'))
original_backup = os.path.abspath(os.path.join(script_dir, 'dev.db.backup'))
test_db_target = os.path.abspath(os.path.join(script_dir, 'dev.db.temp'))

def run_production_migration(db_path, migration_sql_string):
    """
    Production Migration Execution Runner (Strictly Validated & Transaction-Controlled):
    1. Resolves and validates absolute path of dev.db using strict realpath and normcase comparison
       against exact permitted targets (dev.db for production, dev.db.temp strictly for automated test suites).
    2. Checkpoints WAL (fatal on failure, busy status != 0, inconsistent/invalid frame counts, or incomplete checkpointed frames)
       and creates a secure timestamped backup using SQLite's native backup API, verified via integrity_check.
    3. Opens connection to target database.
    4. Disables foreign keys: PRAGMA foreign_keys = OFF;
    5. Starts explicit transaction: BEGIN TRANSACTION;
    6. Parses SQL statements using sqlite3.complete_statement().
    7. Executes migration statements statement-by-statement via cursor.execute().
    8. Runs PRAGMA integrity_check and PRAGMA foreign_key_check BEFORE committing.
    9. Commits only if all validations pass successfully.
    10. Rolls back on any error or check failure, ensuring cleanup errors do not mask original exceptions.
    """
    abs_db_path = os.path.abspath(db_path)
    expected_db_name = "dev.db"

    # 1. Strict exact path validation against explicit permitted production or test paths
    expected_real_target = os.path.normcase(os.path.realpath(target_db))
    expected_real_test = os.path.normcase(os.path.realpath(test_db_target))
    actual_real_path = os.path.normcase(os.path.realpath(abs_db_path))

    is_prod_db = (actual_real_path == expected_real_target)
    is_test_db = (actual_real_path == expected_real_test)

    if not (is_prod_db or is_test_db) or not os.path.exists(actual_real_path):
        raise ValueError(f"Security Error: Target path '{abs_db_path}' does not match expected exact target '{target_db}' or permitted test database '{test_db_target}'.")

    print(f"[INFO] Verified target database absolute path: {abs_db_path}")
    print(f"[INFO] Original gold reference backup path (preserved untouched): {original_backup}")

    # 2. SQLite WAL mode safety: Checkpoint WAL with thorough inspection of (busy, log, checkpointed)
    conn_pre = sqlite3.connect(abs_db_path)
    try:
        WAL_chk = conn_pre.execute("PRAGMA wal_checkpoint(FULL);").fetchone()
        print(f"[INFO] SQLite WAL checkpoint result: {WAL_chk}")
        if not WAL_chk:
            raise RuntimeError("FATAL: WAL checkpoint returned no result.")

        busy, log, checkpointed = WAL_chk
        if busy != 0:
            raise RuntimeError(f"WAL checkpoint failed: database is busy (busy status = {busy}).")

        # Defensive validation for inconsistent or invalid WAL frame-count results
        if log < -1 or checkpointed < -1:
            raise RuntimeError(f"FATAL: Invalid negative WAL frame counts returned: log={log}, checkpointed={checkpointed}.")
        # Reject inconsistent WAL frame counts when one value is -1 and the other is non-negative
        if (log == -1 and checkpointed >= 0) or (checkpointed == -1 and log >= 0):
            raise RuntimeError(f"FATAL: Inconsistent WAL frame-count state: log={log}, checkpointed={checkpointed}.")
        if log >= 0 and checkpointed >= 0:
            if checkpointed > log:
                raise RuntimeError(f"FATAL: Inconsistent WAL frame-count error: checkpointed frames ({checkpointed}) exceed log frames ({log}).")
            if checkpointed < log:
                raise RuntimeError(f"WAL checkpoint incomplete: log frames ({log}) exceed checkpointed frames ({checkpointed}).")
    except Exception as e:
        raise RuntimeError(f"FATAL: WAL checkpoint validation failed: {e}")
    finally:
        conn_pre.close()

    # 3. Create secure timestamped backup using SQLite native backup API + integrity verification
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_%f')
    backup_path = f"{abs_db_path}.bak_{timestamp}"
    if os.path.exists(backup_path):
        raise FileExistsError(f"Timestamped backup file already exists: {backup_path}")

    print(f"[INFO] Creating native SQLite backup at: {backup_path}")
    src_conn = sqlite3.connect(abs_db_path)
    dst_conn = sqlite3.connect(backup_path)
    try:
        src_conn.backup(dst_conn)
    finally:
        dst_conn.close()
        src_conn.close()

    # Verify backup integrity
    backup_conn = sqlite3.connect(backup_path)
    try:
        backup_cursor = backup_conn.cursor()
        backup_cursor.execute("PRAGMA integrity_check;")
        backup_integrity = backup_cursor.fetchone()[0]
    finally:
        backup_conn.close()

    if backup_integrity != "ok":
        raise RuntimeError(f"FATAL: Backup integrity check failed: {backup_integrity}")
    print(f"[SUCCESS] Timestamped backup verified with integrity_check='ok'.")

    # 4. Connect to target database for transaction-controlled migration
    conn = sqlite3.connect(abs_db_path)
    cursor = conn.cursor()

    success = False
    migration_error = None
    try:
        # Disable foreign keys prior to migration table rebuilding
        cursor.execute("PRAGMA foreign_keys = OFF;")

        # Begin explicit atomic transaction
        cursor.execute("BEGIN TRANSACTION;")

        # Robust statement splitting using sqlite3.complete_statement()
        statements = []
        current_sql = ""
        for line in migration_sql_string.splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith('--'):
                continue
            current_sql += line + "\n"
            if sqlite3.complete_statement(current_sql):
                statements.append(current_sql.strip())
                current_sql = ""
        if current_sql.strip():
            statements.append(current_sql.strip())

        print(f"[INFO] Parsed {len(statements)} migration statement(s) via sqlite3.complete_statement().")
        for idx, stmt in enumerate(statements, 1):
            cursor.execute(stmt)

        # Pre-commit validation: Integrity Check
        cursor.execute("PRAGMA integrity_check;")
        integrity_row = cursor.fetchone()
        integrity = integrity_row[0] if integrity_row else None
        if integrity != "ok":
            raise RuntimeError(f"Pre-commit integrity check failed: {integrity}")

        # Pre-commit validation: Foreign Key Check
        cursor.execute("PRAGMA foreign_key_check;")
        fk_violations = cursor.fetchall()
        if len(fk_violations) > 0:
            raise RuntimeError(f"Pre-commit foreign key violations detected: {fk_violations}")

        # Commit transaction if all validations passed
        conn.commit()
        success = True
        print(f"[SUCCESS] Production migration executed, validated pre-commit, and committed successfully against: {abs_db_path}")
    except Exception as e:
        migration_error = e
        print(f"[ERROR] Migration failed or validation error: {e}. Rolling back active transaction...")
        try:
            cursor.execute("ROLLBACK;")
            print("[SUCCESS] Active transaction rolled back cleanly. Target database restored to pre-migration state.")
        except Exception as rb_err:
            print(f"[ERROR] Rollback error: {rb_err}")
        raise migration_error
    finally:
        # Guaranteed restoration of foreign keys = ON
        try:
            cursor.execute("PRAGMA foreign_keys = ON;")
        except Exception as cleanup_err:
            print(f"[ERROR] Failed to restore foreign_keys = ON in cleanup: {cleanup_err}")
            if migration_error is None:
                raise
        conn.close()
        print("Guaranteed cleanup: PRAGMA foreign_keys = ON restored.")
    return success

if __name__ == "__main__":
    print("=== PRODUCTION MIGRATION RUNNER ===")
    migration_sql_path = os.path.join(script_dir, 'migration.sql')
    if not os.path.exists(migration_sql_path):
        raise FileNotFoundError(f"Migration SQL not found at: {migration_sql_path}")

    print(f"Target Database Absolute Path: {target_db}")

    # Require explicit confirmation
    confirm = input("Are you sure you want to execute the production migration against dev.db? Type 'YES' to confirm: ")
    if confirm.strip() == 'YES':
        with open(migration_sql_path, 'r', encoding='utf-8') as f:
            migration_sql = f.read()
        run_production_migration(target_db, migration_sql)
    else:
        print("Migration aborted by user.")
