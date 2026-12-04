import sqlite3
import os

db_path = os.path.abspath('backend/prisma/dev.db')
print(f"Inspecting database: {db_path}")

conn = sqlite3.connect(db_path)
conn.row_factory = sqlite3.Row
cursor = conn.cursor()

# Get tables
cursor.execute("SELECT name, sql FROM sqlite_master WHERE type='table';")
tables = cursor.fetchall()

print("\n=== TABLES & SCHEMA ===")
for t in tables:
    print(f"Table: {t['name']}")
    print(t['sql'])
    print("-" * 40)

    # Table info
    cursor.execute(f"PRAGMA table_info(\"{t['name']}\");")
    columns = cursor.fetchall()
    print("Columns:")
    for col in columns:
        print(f"  - {col['name']} ({col['type']}), notnull={col['notnull']}, default={col['dflt_value']}, pk={col['pk']}")

    # Foreign keys
    cursor.execute(f"PRAGMA foreign_key_list(\"{t['name']}\");")
    fks = cursor.fetchall()
    if fks:
        print("Foreign Keys:")
        for fk in fks:
            print(f"  - id={fk['id']}, seq={fk['seq']}, table={fk['table']}, from={fk['from']}, to={fk['to']}, on_update={fk['on_update']}, on_delete={fk['on_delete']}")

    # Indexes
    cursor.execute(f"PRAGMA index_list(\"{t['name']}\");")
    idxs = cursor.fetchall()
    if idxs:
        print("Indexes:")
        for idx in idxs:
            cursor.execute(f"PRAGMA index_info(\"{idx['name']}\");")
            idx_cols = cursor.fetchall()
            col_names = [ic['name'] for ic in idx_cols]
            print(f"  - Index: {idx['name']}, unique={idx['unique']}, columns={col_names}")

    # Row count
    cursor.execute(f"SELECT COUNT(*) as cnt FROM \"{t['name']}\";")
    cnt = cursor.fetchone()['cnt']
    print(f"Row Count: {cnt}\n")

# Indexes overall
cursor.execute("SELECT name, sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL;")
indexes = cursor.fetchall()
print("\n=== ALL INDEX SQL ===")
for idx in indexes:
    print(f"{idx['name']}: {idx['sql']}")

conn.close()
