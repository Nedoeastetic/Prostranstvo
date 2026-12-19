import { readFile } from 'node:fs/promises';
import { getMigrations } from 'better-auth/db/migration';
import { Pool } from 'pg';
import { createAuth } from './auth.mjs';
import { readConfig } from './config.mjs';

const config = readConfig();
const pool = new Pool({ connectionString: config.databaseUrl });

try {
  const auth = createAuth(pool, config);
  const migration = await getMigrations(auth.options);
  await migration.runMigrations();
  await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  console.log('Схема PostgreSQL готова.');
} finally {
  await pool.end();
}
