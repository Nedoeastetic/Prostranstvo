import { z } from 'zod';
import express from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { OBJECT_DEFAULT_COLORS, ZONE_TYPE_COLORS } from '../src/types.ts';

const id = z.string();
const point = z.looseObject({ x: z.number(), y: z.number() });
const room = z.looseObject({
  id, name: z.string(), width: z.number().positive(), height: z.number().positive(), walls: z.array(point),
});
const zone = z.looseObject({
  id, name: z.string(), type: z.enum(Object.keys(ZONE_TYPE_COLORS)), points: z.array(point), color: z.string(),
});
const object = z.looseObject({
  ...point.shape, id, type: z.enum(Object.keys(OBJECT_DEFAULT_COLORS)), name: z.string(),
  width: z.number(), height: z.number(), rotation: z.number(), zoneId: id.nullable(),
  attributes: z.record(z.string(), z.string()), color: z.string(),
});
const plan = z.looseObject({
  id: id.min(1), name: z.string(), createdAt: z.string(), updatedAt: z.string(), room,
  zones: z.array(zone), objects: z.array(object),
});
const customType = z.looseObject({
  id, name: z.string(), icon: z.string(), category: z.string(), defaultColor: z.string(),
  defaultWidth: z.number(), defaultHeight: z.number(),
});
const workspace = z.strictObject({
  data: z.strictObject({
    profileName: z.string().min(1).max(80),
    plans: z.array(plan).min(1).refine((plans) => new Set(plans.map((item) => item.id)).size === plans.length),
    customObjectTypes: z.array(customType),
  }),
  revision: z.int().min(1).max(2147483647).nullable(),
});

export function workspaceRoutes(pool, auth, origin) {
  const router = express.Router();

  router.use(async (req, res, next) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session?.user.emailVerified) {
      res.status(401).json({ error: 'Требуется вход в подтверждённый аккаунт.' });
      return;
    }
    if (req.get('X-Workspace-Owner') !== session.user.id) {
      res.status(403).json({ error: 'Аккаунт изменился. Откройте чертежи заново.' });
      return;
    }
    res.locals.userId = session.user.id;
    next();
  });

  router.get('/', async (_req, res) => {
    const { rows } = await pool.query('select data, revision from app_workspaces where user_id = $1', [res.locals.userId]);
    res.json(rows[0] ?? null);
  });

  router.put('/', (req, res, next) => {
    if (req.get('Origin') !== origin) {
      res.status(403).json({ error: 'Недопустимый источник запроса.' });
      return;
    }
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Ожидается JSON.' });
      return;
    }
    next();
  }, express.json({ limit: '8mb' }), async (req, res) => {
    const parsed = workspace.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Некорректные данные чертежей.' });
      return;
    }
    const { data, revision } = parsed.data;
    const userId = res.locals.userId;
    const payload = JSON.stringify(data);
    const { rows } = revision === null
      ? await pool.query(`insert into app_workspaces (user_id, data) values ($1, $2)
          on conflict (user_id) do nothing returning revision`, [userId, payload])
      : await pool.query(`update app_workspaces set data = $2, revision = revision + 1, updated_at = now()
          where user_id = $1 and revision = $3 returning revision`, [userId, payload, revision]);

    if (!rows.length) {
      res.status(409).json({ error: 'Появилась более свежая версия чертежей.' });
      return;
    }
    res.json(rows[0]);
  });

  return router;
}
