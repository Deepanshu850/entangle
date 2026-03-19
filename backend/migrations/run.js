#!/usr/bin/env node
/**
 * Migration runner — executes SQL migration files in order.
 * Usage: node migrations/run.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  console.log('Connected to MySQL');

  const migrationsDir = __dirname;
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    console.log(`Running migration: ${file}`);
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    try {
      await conn.query(sql);
      console.log(`  ✓ ${file} applied`);
    } catch (err) {
      if (err.code === 'ER_TABLE_EXISTS_ERROR' || err.code === 'ER_DB_CREATE_EXISTS') {
        console.log(`  ⚠ ${file} skipped (already exists)`);
      } else {
        console.error(`  ✗ ${file} failed:`, err.message);
        process.exit(1);
      }
    }
  }

  await conn.end();
  console.log('All migrations complete');
}

run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
