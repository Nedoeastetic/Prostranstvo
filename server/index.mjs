import { Pool } from 'pg';
import { createApp } from './app.mjs';
import { readConfig } from './config.mjs';

const config = readConfig();
const pool = new Pool({ connectionString: config.databaseUrl, connectionTimeoutMillis: 5000 });
pool.on('error', (error) => console.error('Соединение с PostgreSQL потеряно.', error.code || error.name));

try {
  await pool.query('select 1 from app_workspaces limit 0');
} catch (error) {
  await pool.end();
  console.error('Проверьте DATABASE_URL и выполните npm run db:migrate.');
  throw error;
}

const server = createApp(pool, config).listen(config.port, config.host, () => {
  console.log(`Node.js слушает ${config.host}:${config.port}. Адрес приложения: ${config.origin}`);
});

function shutdown() {
  server.close(() => { void pool.end(); });
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
