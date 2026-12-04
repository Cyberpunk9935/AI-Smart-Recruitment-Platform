import sqlite3
import os
import unittest
from run_production_migration import run_production_migration
from run_recruiter_init import initialize_active_recruiters

script_dir = os.path.dirname(os.path.abspath(__file__))
original_db = os.path.join(script_dir, 'dev.db.backup')
temp_db = os.path.join(script_dir, 'dev.db.temp')
migration_sql_path = os.path.join(script_dir, 'migration.sql')

class TestPhase2Task0Scripts(unittest.TestCase):

    def setUp(self):
        # Use SQLite native backup API with guaranteed connection cleanup in try/finally
        src_conn = sqlite3.connect(original_db)
        try:
            dst_conn = sqlite3.connect(temp_db)
            try:
                src_conn.backup(dst_conn)
            finally:
                dst_conn.close()
        finally:
            src_conn.close()

    def tearDown(self):
        for temp_file in [temp_db, f"{temp_db}-wal", f"{temp_db}-shm"]:
            if os.path.exists(temp_file):
                try:
                    os.remove(temp_file)
                except Exception as e:
                    print(f"[WARNING] Failed to remove temp file {temp_file}: {e}")
        # Clean up ONLY backup files beginning with dev.db.temp.bak_* (never touch dev.db or dev.db.backup)
        for f in os.listdir(script_dir):
            if f.startswith('dev.db.temp.bak_'):
                bak_path = os.path.join(script_dir, f)
                try:
                    os.remove(bak_path)
                except Exception as e:
                    print(f"[WARNING] Failed to remove test backup file {bak_path}: {e}")

    def test_01_production_migration_path_validation(self):
        print("\n--- Running Test 01: Production Migration Path Validation ---")
        invalid_path = os.path.join(script_dir, 'non_existent_dev.db')
        with open(migration_sql_path, 'r', encoding='utf-8') as f:
            migration_sql = f.read()

        with self.assertRaises(ValueError):
            run_production_migration(invalid_path, migration_sql)
        print("[PASS] Path validation correctly rejected invalid database path.")

    def test_02_production_migration_success_and_integrity(self):
        print("\n--- Running Test 02: Production Migration Success & Backup Integrity ---")
        with open(migration_sql_path, 'r', encoding='utf-8') as f:
            migration_sql = f.read()

        success = run_production_migration(temp_db, migration_sql)
        self.assertTrue(success)

        # Verify tables and counts with guaranteed connection closure
        conn = sqlite3.connect(temp_db)
        try:
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='table';")
            table_count = cursor.fetchone()[0]
            self.assertEqual(table_count, 13)

            cursor.execute("PRAGMA integrity_check;")
            self.assertEqual(cursor.fetchone()[0], "ok")

            cursor.execute("PRAGMA foreign_key_check;")
            self.assertEqual(len(cursor.fetchall()), 0)
        finally:
            conn.close()
        print("[PASS] Production migration succeeded with integrity_check='ok', 13 tables, and 0 FK violations.")

    def test_03_production_migration_rollback_on_failure(self):
        print("\n--- Running Test 03: Production Migration Rollback on Failure ---")
        with open(migration_sql_path, 'r', encoding='utf-8') as f:
            valid_sql = f.read()

        # Capture pre-migration database snapshot with guaranteed connection closure
        conn_pre = sqlite3.connect(temp_db)
        try:
            conn_pre.row_factory = sqlite3.Row
            cursor_pre = conn_pre.cursor()

            cursor_pre.execute("SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name;")
            pre_schema = [dict(r) for r in cursor_pre.fetchall()]

            cursor_pre.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
            pre_tables = [r[0] for r in cursor_pre.fetchall()]

            pre_table_rows = {}
            for t in pre_tables:
                cursor_pre.execute(f"SELECT * FROM \"{t}\";")
                rows = [tuple(dict(row).items()) for row in cursor_pre.fetchall()]
                pre_table_rows[t] = sorted(rows)
        finally:
            conn_pre.close()

        # Verify split_marker exists in valid_sql before injecting failure
        split_marker = 'CREATE UNIQUE INDEX "users_email_key" ON "users"("email");'
        self.assertIn(split_marker, valid_sql, "Split marker for deliberate failure injection not found in migration SQL.")

        bad_sql = valid_sql.replace(
            split_marker,
            split_marker + "\nINSERT INTO non_existent_table VALUES (1);\n"
        )

        with self.assertRaises(sqlite3.OperationalError):
            run_production_migration(temp_db, bad_sql)

        # Verify rollback restored complete database schema and full row contents with guaranteed connection closure
        conn_post = sqlite3.connect(temp_db)
        try:
            conn_post.row_factory = sqlite3.Row
            cursor_post = conn_post.cursor()

            cursor_post.execute("SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name;")
            post_schema = [dict(r) for r in cursor_post.fetchall()]
            self.assertEqual(pre_schema, post_schema)

            cursor_post.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
            post_tables = [r[0] for r in cursor_post.fetchall()]
            self.assertEqual(pre_tables, post_tables)

            for t in post_tables:
                cursor_post.execute(f"SELECT * FROM \"{t}\";")
                rows_post = [tuple(dict(row).items()) for row in cursor_post.fetchall()]
                self.assertEqual(pre_table_rows[t], sorted(rows_post))

            cursor_post.execute("PRAGMA integrity_check;")
            self.assertEqual(cursor_post.fetchone()[0], "ok")

            cursor_post.execute("PRAGMA foreign_key_check;")
            self.assertEqual(len(cursor_post.fetchall()), 0)

            cursor_post.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='recruiters';")
            self.assertIsNone(cursor_post.fetchone())
        finally:
            conn_post.close()
        print("[PASS] Migration failure successfully rolled back cleanly, preserving identical schema definitions, full row contents, integrity_check='ok', and 0 FK violations.")

    def test_04_recruiter_init_success_and_idempotency(self):
        print("\n--- Running Test 04: Recruiter Initialization Success & Idempotency ---")
        # First, run migration so recruiters table exists
        with open(migration_sql_path, 'r', encoding='utf-8') as f:
            migration_sql = f.read()
        run_production_migration(temp_db, migration_sql)

        # Count candidate assignments before recruiter init with guaranteed connection closure
        conn = sqlite3.connect(temp_db)
        try:
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM recruiter_candidate_assignments;")
            assignments_before = cursor.fetchone()[0]
        finally:
            conn.close()

        # Run recruiter initialization (with require_confirmation=False for automated test)
        init_success = initialize_active_recruiters(temp_db, expected_active_count=18, require_confirmation=False)
        self.assertTrue(init_success)

        # Verify recruiters and candidate assignments with guaranteed connection closure
        conn = sqlite3.connect(temp_db)
        try:
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM recruiters;")
            recruiter_count = cursor.fetchone()[0]
            self.assertEqual(recruiter_count, 18)

            cursor.execute("SELECT COUNT(*) FROM recruiter_candidate_assignments;")
            assignments_after = cursor.fetchone()[0]
            self.assertEqual(assignments_after, assignments_before)

            # Verify idempotency: running again inserts 0 additional records and succeeds
            init_success_second = initialize_active_recruiters(temp_db, expected_active_count=18, require_confirmation=False)
            self.assertTrue(init_success_second)

            cursor.execute("SELECT COUNT(*) FROM recruiters;")
            recruiter_count_second = cursor.fetchone()[0]
            self.assertEqual(recruiter_count_second, 18)
        finally:
            conn.close()
        print("[PASS] Recruiter initialization successfully initialized 18 recruiters, maintained candidate assignments, and verified idempotency.")

    def test_05_recruiter_init_rollback_on_validation_failure(self):
        print("\n--- Running Test 05: Recruiter Initialization Rollback on Validation Failure ---")
        with open(migration_sql_path, 'r', encoding='utf-8') as f:
            migration_sql = f.read()
        run_production_migration(temp_db, migration_sql)

        # Request expected_active_count = 999 to force a pre-commit validation failure
        with self.assertRaises(RuntimeError):
            initialize_active_recruiters(temp_db, expected_active_count=999, require_confirmation=False)

        # Verify recruiters table is still empty with guaranteed connection closure
        conn = sqlite3.connect(temp_db)
        try:
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM recruiters;")
            self.assertEqual(cursor.fetchone()[0], 0)
        finally:
            conn.close()
        print("[PASS] Recruiter initialization pre-commit validation failure successfully triggered transaction rollback.")

if __name__ == '__main__':
    unittest.main()
