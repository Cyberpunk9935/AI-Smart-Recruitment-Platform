const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const dbPath = path.resolve('C:/Users/ASUS/AppData/Local/Claude/scratchpad/task0-migration-work/dev.db.temp');
const sqlPath = path.resolve('C:/Users/ASUS/AppData/Local/Claude/scratchpad/task0-migration-work/migration.sql');

console.log('Opening database:', dbPath);
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
    process.exit(1);
  }
});

const sql = fs.readFileSync(sqlPath, 'utf8');

db.serialize(() => {
  db.exec('PRAGMA foreign_keys = OFF;', (err) => {
    if (err) console.error('Error disabling FK:', err);
  });

  console.log('Executing migration SQL...');
  db.exec(sql, (err) => {
    if (err) {
      console.error('Migration execution failed:', err);
      process.exit(1);
    }
    console.log('Migration executed successfully!');

    db.exec('PRAGMA foreign_keys = ON;', (err) => {
      if (err) console.error('Error enabling FK:', err);
    });

    db.get('PRAGMA integrity_check;', (err, row) => {
      console.log('Integrity check:', err || row);
    });

    db.all('PRAGMA foreign_key_check;', (err, rows) => {
      console.log('Foreign key check (should be empty):', err || rows);
    });

    const tables = ['users', 'candidates', 'jobs', 'applications', 'interviews', 'screening_results', 'analytics', 'permissions', 'role_permissions', 'recruiters', 'recruiter_candidate_assignments', 'recruiter_job_assignments', 'audit_logs'];
    tables.forEach(t => {
      db.get(`SELECT COUNT(*) as count FROM "${t}";`, (err, row) => {
        console.log(`Table ${t}:`, err ? err.message : row.count);
      });
    });
  });
});

setTimeout(() => {
  db.close();
}, 2000);
