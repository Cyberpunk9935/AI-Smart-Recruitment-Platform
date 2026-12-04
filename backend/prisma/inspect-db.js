const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve('backend/prisma/dev.db');
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
  if (err) {
    console.error('Error opening db:', err.message);
    process.exit(1);
  }
});

db.serialize(() => {
  db.all(`SELECT name, sql FROM sqlite_master WHERE type='table';`, (err, rows) => {
    if (err) {
      console.error('Error listing tables:', err);
      return;
    }
    console.log('=== TABLES ===');
    rows.forEach(r => {
      console.log(`Table: ${r.name}`);
      console.log(r.sql);
      console.log('');
    });
  });

  db.all(`SELECT name, sql FROM sqlite_master WHERE type='index';`, (err, rows) => {
    if (err) {
      console.error('Error listing indexes:', err);
      return;
    }
    console.log('=== INDEXES ===');
    rows.forEach(r => {
      console.log(`Index: ${r.name}`);
      console.log(r.sql);
      console.log('');
    });
  });

  const tables = ['users', 'candidates', 'jobs', 'applications', 'interviews', 'screening_results', 'analytics', 'permissions', 'role_permissions'];
  tables.forEach(t => {
    db.all(`PRAGMA table_info("${t}");`, (err, rows) => {
      if (!err && rows) {
        console.log(`=== PRAGMA table_info(${t}) ===`);
        rows.forEach(col => {
          console.log(`  ${col.cid}: ${col.name} (${col.type}) notnull=${col.notnull} dflt_value=${col.dflt_value} pk=${col.pk}`);
        });
      }
    });
    db.get(`SELECT COUNT(*) as count FROM "${t}";`, (err, row) => {
      if (!err && row) {
        console.log(`Row count for ${t}: ${row.count}`);
      }
    });
  });
});

setTimeout(() => {
  db.close();
}, 1000);
