import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import express from 'express';
import { toNodeHandler } from 'better-auth/node';
import { createAuth } from './auth.mjs';
import { workspaceRoutes } from './workspaces.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

export function createApp(pool, config, deliverMail) {
  const app = express();
  const auth = createAuth(pool, config, deliverMail);
  const authHandler = toNodeHandler(auth);

  app.disable('x-powered-by');
  if (config.trustLoopbackProxy) app.set('trust proxy', 'loopback');
  app.use('/api', (_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
    next();
  });
  app.all('/api/auth/*path', (req, res) => {
    req.headers['x-prostranstvo-client-ip'] = req.ip || '';
    return authHandler(req, res);
  });
  app.use('/api/workspace', workspaceRoutes(pool, auth, config.origin));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Маршрут API не найден.' }));
  app.use(express.static(dist));
  app.get('/{*path}', (_req, res, next) => {
    res.sendFile(join(dist, 'index.html'), (error) => {
      if (error?.code === 'ENOENT') res.status(503).send('Для запуска интерфейса выполните npm run build или npm run dev.');
      else if (error) next(error);
    });
  });
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Чертежи превышают лимит размера запроса.' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некорректный JSON.' });
    console.error('Ошибка сервера.', error.code || error.name);
    return res.status(500).json({ error: 'Ошибка сервера. Повторите попытку.' });
  });
  return app;
}
