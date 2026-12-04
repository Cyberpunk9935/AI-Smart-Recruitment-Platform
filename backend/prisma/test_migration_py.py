import sqlite3
import shutil
import os

original_db = os.path.abspath('backend/prisma/dev.db')
temp_db = os.path.abspath('backend/prisma/dev.db.temp')
migration_sql_path = os.path.abspath('backend/prisma/migration.sql')

print(f"=== PHASE 3: VALIDATING MIGRATION ON TEMPORARY DATABASE ===")
print(f"Original DB: {original_db}")
print(f"Temporary DB: {temp_db}")

# 1. Create temporary copy
shutil.copy2(original_db, temp_db)
print("Successfully copied original dev.db to dev.db.temp.")

# 2. Record row counts before migration
conn_orig = sqlite3.connect(original_db)
cursor_orig = conn_orig.cursor()
cursor_orig.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables_orig = [r[0] for r in cursor_orig.fetchall()]

counts_before = {}
for t in tables_orig:
    cursor_orig.execute(f"SELECT COUNT(*) FROM \"{t}\";")
    counts_before[t] = cursor_orig.fetchone()[0]
conn_orig.close()

print("\nRow counts before migration:")
for t, cnt in counts_before.items():
    print(f"  - {t}: {cnt}")

# 3. Apply migration SQL to temporary DB
conn_temp = sqlite3.connect(temp_db)
cursor_temp = conn_temp.cursor()

with open(migration_sql_path, 'r', encoding='utf-8') as f:
    migration_sql = f.read()

print("\nApplying migration SQL...")
try:
    cursor_temp.executescript(migration_sql)
    conn_temp.commit()
    print("Migration SQL executed successfully.")
except Exception as e:
    print(f"ERROR executing migration SQL: {e}")
    conn_temp.close()
    exit(1)

# 4. Check SQLite integrity
cursor_temp.execute("PRAGMA integrity_check;")
integrity_result = cursor_temp.fetchone()[0]
print(f"\nPRAGMA integrity_check: {integrity_result}")
assert integrity_result == "ok", f"Integrity check failed: {integrity_result}"

# 5. Run PRAGMA foreign_key_check
cursor_temp.execute("PRAGMA foreign_key_check;")
fk_check_result = cursor_temp.fetchall()
print(f"PRAGMA foreign_key_check: {fk_check_result}")
assert len(fk_check_result) == 0, f"Foreign key violations found: {fk_check_result}"

# 6. Check row counts after migration
cursor_temp.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables_temp = [r[0] for r in cursor_temp.fetchall()]

counts_after = {}
for t in tables_temp:
    cursor_temp.execute(f"SELECT COUNT(*) FROM \"{t}\";")
    counts_after[t] = cursor_temp.fetchone()[0]

print("\nRow counts after migration:")
for t, cnt in counts_after.items():
    print(f"  - {t}: {cnt}")

# Verify existing table row counts match
for t, orig_cnt in counts_before.items():
    new_cnt = counts_after.get(t, 0)
    assert orig_cnt == new_cnt, f"Row count mismatch for table {t}: original={orig_cnt}, migrated={new_cnt}"
print("\n[PASS] All existing table row counts match perfectly!")

# 7. Test foreign key constraints and new table insertions
print("\nTesting new table operations & foreign keys...")
try:
    # Get a user ID to test recruiter creation
    cursor_temp.execute("SELECT id FROM users LIMIT 1;")
    user_row = cursor_temp.fetchone()
    if user_row:
        user_id = user_row[0]
        # Insert recruiter
        cursor_temp.execute(
            "INSERT INTO recruiters (id, userId, createdAt, updatedAt) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);",
            ("rec_test_1", user_id)
        )
        conn_temp.commit()
        print(f"Successfully inserted test recruiter for user {user_id}")

        # Test audit log insertion
        cursor_temp.execute(
            "INSERT INTO audit_logs (id, userId, userEmail, role, event, endpoint, method, statusCode, reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);",
            ("log_test_1", user_id, "test@example.com", "ADMIN", "TEST_EVENT", "/api/test", "POST", 200, "Validation test")
        )
        conn_temp.commit()
        print("Successfully inserted test audit log")

    else:
        print("No users found to test recruiter relation.")
except Exception as e:
    print(f"ERROR during functional test: {e}")
    conn_temp.close()
    exit(1)

conn_temp.close()
print("\n=== PHASE 3 VALIDATION COMPLETED SUCCESSFULLY ===")
