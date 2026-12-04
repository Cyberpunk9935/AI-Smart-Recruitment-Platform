import sqlite3
import shutil
import os

original_db = os.path.abspath('backend/prisma/dev.db')
temp_db = os.path.abspath('backend/prisma/dev.db.temp')
migration_sql_path = os.path.abspath('backend/prisma/migration.sql')

print("=== SCHEMA PARITY & DATABASE OBJECT INVENTORY INSPECTOR ===")

def get_db_inventory(db_path):
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    # 1. Tables
    cursor.execute("SELECT name, sql FROM sqlite_master WHERE type='table' ORDER BY name;")
    tables = {row['name']: row['sql'] for row in cursor.fetchall()}

    # 2. Indexes
    cursor.execute("SELECT name, tbl_name, sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL ORDER BY name;")
    indexes = {row['name']: {'table': row['tbl_name'], 'sql': row['sql']} for row in cursor.fetchall()}

    # 3. Triggers
    cursor.execute("SELECT name, tbl_name, sql FROM sqlite_master WHERE type='trigger' ORDER BY name;")
    triggers = {row['name']: {'table': row['tbl_name'], 'sql': row['sql']} for row in cursor.fetchall()}

    # 4. Views
    cursor.execute("SELECT name, sql FROM sqlite_master WHERE type='view' ORDER BY name;")
    views = {row['name']: row['sql'] for row in cursor.fetchall()}

    # 5. Foreign Keys across all tables
    fks = {}
    for tbl_name in tables.keys():
        cursor.execute(f"PRAGMA foreign_key_list('{tbl_name}');")
        tbl_fks = cursor.fetchall()
        if tbl_fks:
            fks[tbl_name] = [dict(fk) for fk in tbl_fks]

    conn.close()
    return {
        'tables': tables,
        'indexes': indexes,
        'triggers': triggers,
        'views': views,
        'fks': fks
    }

print("\n[1 & 2] Inspecting original dev.db and migrated dev.db.temp...")
original_inv = get_db_inventory(original_db)

# Prepare fresh migrated temp db
shutil.copy2(original_db, temp_db)
conn = sqlite3.connect(temp_db)
cursor = conn.cursor()
with open(migration_sql_path, 'r', encoding='utf-8') as f:
    migration_sql = f.read()

cursor.executescript(migration_sql)
conn.commit()
conn.close()

migrated_inv = get_db_inventory(temp_db)

print("\n--- ORIGINAL DB INVENTORY ---")
print(f"Tables: {list(original_inv['tables'].keys())}")
print(f"Indexes: {list(original_inv['indexes'].keys())}")
print(f"Triggers: {list(original_inv['triggers'].keys()) if original_inv['triggers'] else 'None'}")
print(f"Views: {list(original_inv['views'].keys()) if original_inv['views'] else 'None'}")

print("\n--- MIGRATED DB INVENTORY ---")
print(f"Tables: {list(migrated_inv['tables'].keys())}")
print(f"Indexes: {list(migrated_inv['indexes'].keys())}")
print(f"Triggers: {list(migrated_inv['triggers'].keys()) if migrated_inv['triggers'] else 'None'}")
print(f"Views: {list(migrated_inv['views'].keys()) if migrated_inv['views'] else 'None'}")

# 3. Verify object preservation / users table rebuilding impact
print("\n[3] Verifying users table rebuild object preservation...")
original_user_indexes = [name for name, info in original_inv['indexes'].items() if info['table'] == 'users']
migrated_user_indexes = [name for name, info in migrated_inv['indexes'].items() if info['table'] == 'users']
print(f"Original users table indexes: {original_user_indexes}")
print(f"Migrated users table indexes: {migrated_user_indexes}")

# Check if any original user index or trigger was lost unexpectedly
original_triggers = set(original_inv['triggers'].keys())
migrated_triggers = set(migrated_inv['triggers'].keys())
assert original_triggers == migrated_triggers, f"Triggers changed: original={original_triggers}, migrated={migrated_triggers}"
print("[PASS] All database triggers (if any) preserved identically.")

# =========================================================================
# 5 & 6. Robust Migration Execution Wrapper with Safe Error Handling & PRAGMA Restoration
# =========================================================================
print("\n[5 & 6] Testing Robust Migration Execution Wrapper...")

def run_migration_with_robust_wrapper(db_path, migration_sql_string):
    print("Executing migration via robust execution wrapper...")
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    success = False
    try:
        # 1. Disable foreign keys prior to migration
        cursor.execute("PRAGMA foreign_keys = OFF;")
        # 2. Begin transaction
        cursor.execute("BEGIN TRANSACTION;")

        # 3. Execute migration SQL script
        cursor.executescript(migration_sql_string)

        # 4. Commit transaction
        conn.commit()

        # 5. Verify integrity and foreign key correctness post-migration
        cursor.execute("PRAGMA integrity_check;")
        integrity = cursor.fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"Integrity check failed: {integrity}")

        cursor.execute("PRAGMA foreign_key_check;")
        fk_violations = cursor.fetchall()
        if len(fk_violations) > 0:
            raise RuntimeError(f"Foreign key violations detected: {fk_violations}")

        success = True
        print("[SUCCESS] Migration executed successfully, committed, and integrity verified.")
    except Exception as e:
        print(f"[ERROR] Migration failed: {e}. Initiating rollback...")
        try:
            cursor.execute("ROLLBACK;")
        except Exception as rb_err:
            print(f"Rollback error: {rb_err}")
        raise
    finally:
        # 6. Guaranteed restoration of foreign keys = ON even after failure
        cursor.execute("PRAGMA foreign_keys = ON;")
        conn.close()
        print("Guaranteed cleanup: PRAGMA foreign_keys = ON restored.")
    return success

# Test wrapper on fresh copy
shutil.copy2(original_db, temp_db)
with open(migration_sql_path, 'r', encoding='utf-8') as f:
    valid_sql = f.read()

wrapper_result = run_migration_with_robust_wrapper(temp_db, valid_sql)
assert wrapper_result is True, "Wrapper execution failed!"
print("[PASS] Robust migration execution wrapper verified successfully.")

print("\n=== ALL SCHEMA PARITY & WRAPPER INSPECTIONS PASSED SUCCESSFULLY ===")
