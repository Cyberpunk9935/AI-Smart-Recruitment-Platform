import sqlite3
import os

db_path = os.path.abspath('backend/prisma/dev.db')
conn = sqlite3.connect(db_path)
conn.row_factory = sqlite3.Row
cursor = conn.cursor()

print("=== 1. USERS INDEXES ===")
cursor.execute("PRAGMA index_list('users');")
for idx in cursor.fetchall():
    cursor.execute(f"PRAGMA index_info('{idx['name']}');")
    cols = [c['name'] for c in cursor.fetchall()]
    print(f"Index: {idx['name']}, unique={idx['unique']}, cols={cols}")

print("\n=== 2. USERS TRIGGERS ===")
cursor.execute("SELECT name, sql FROM sqlite_master WHERE type='trigger' AND tbl_name='users';")
triggers = cursor.fetchall()
if triggers:
    for trig in triggers:
        print(f"Trigger: {trig['name']}\n{trig['sql']}")
else:
    print("No triggers found on users table.")

print("\n=== 3. FOREIGN KEY RELATIONSHIPS REFERENCING USERS ===")
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = [r['name'] for r in cursor.fetchall()]
for t in tables:
    cursor.execute(f"PRAGMA foreign_key_list('{t}');")
    fks = cursor.fetchall()
    for fk in fks:
        if fk['table'] == 'users':
            print(f"Table '{t}' references 'users' via column '{fk['from']}' -> 'id' (on_delete={fk['on_delete']}, on_update={fk['on_update']})")

print("\n=== 4. VIEWS AND OTHER OBJECTS ===")
cursor.execute("SELECT name, type, sql FROM sqlite_master WHERE type IN ('view', 'trigger');")
objects = cursor.fetchall()
if objects:
    for obj in objects:
        print(f"Object: {obj['name']} ({obj['type']})\n{obj['sql']}\n")
else:
    print("No views or triggers found in database.")

conn.close()
