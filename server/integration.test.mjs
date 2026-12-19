import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { Pool } from 'pg';
import { createApp } from './app.mjs';

const databaseUrl = process.env.TEST_DATABASE_URL;

test('confirmed accounts can share drawings across sessions without cross-account access', {
  skip: !databaseUrl && 'Set TEST_DATABASE_URL to an isolated, migrated PostgreSQL database.',
}, async (t) => {
  const pool = new Pool({ connectionString: databaseUrl });
  const run = randomUUID();
  const ownerEmail = `owner-${run}@example.test`;
  const secondEmail = `second-${run}@example.test`;
  const password = 'local-test-account-password';
  const mail = [];
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    try { await pool.query('delete from "user" where email = any($1)', [[ownerEmail, secondEmail]]); }
    finally { await pool.end(); }
  });
  server.on('request', createApp(pool, { origin, secret: randomBytes(32).toString('hex') }, (message) => mail.push(message)));

  async function request(path, { method = 'GET', body, cookie, owner, source = origin } = {}) {
    const headers = { origin: source };
    if (cookie) headers.cookie = cookie;
    if (owner) headers['x-workspace-owner'] = owner;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(new URL(path, origin), {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual',
    });
    const text = await response.text();
    const json = response.headers.get('content-type')?.includes('application/json') && text ? JSON.parse(text) : null;
    return { status: response.status, json, headers: response.headers };
  }

  function expectStatus(result, status, description) {
    assert.equal(result.status, status, description);
    return result.json;
  }

  async function register(email, name) {
    const result = await request('/api/auth/sign-up/email', {
      method: 'POST', body: { email, password, name, callbackURL: `${origin}/?verified=1` },
    });
    expectStatus(result, 200, 'Registration');
    assert.equal(result.headers.getSetCookie().length, 0, 'Registration waits for email confirmation');
  }

  async function confirm(email) {
    const message = mail.find((item) => item.to === email && item.subject.startsWith('Подтверждение'));
    assert.ok(message, 'Email confirmation was requested');
    const result = await request(message.text);
    assert.equal(result.status, 302);
    assert.equal(new URL(result.headers.get('location'), origin).searchParams.get('verified'), '1');
  }

  async function login(email, pass = password, status = 200) {
    const options = { method: 'POST', body: { email, password: pass } };
    let result = await request('/api/auth/sign-in/email', options);
    if (result.status === 429) {
      await delay(11000);
      result = await request('/api/auth/sign-in/email', options);
    }
    const data = expectStatus(result, status, 'Sign in');
    if (status !== 200) return data;
    const session = result.headers.getSetCookie().find((value) => /session_token=/.test(value));
    assert.match(session, /HttpOnly/i);
    assert.match(session, /SameSite=Lax/i);
    return { owner: data.user.id, cookie: session.split(';')[0] };
  }

  expectStatus(await request('/api/workspace'), 401, 'Guest read');
  await register(ownerEmail, 'Owner');
  assert.equal((await login(ownerEmail, password, 403)).code, 'EMAIL_NOT_VERIFIED');
  await confirm(ownerEmail);
  const first = await login(ownerEmail);
  const otherDevice = await login(ownerEmail);
  assert.notEqual(first.cookie, otherDevice.cookie);
  const now = new Date().toISOString();
  const data = {
    profileName: 'Owner', customObjectTypes: [], plans: [{
      id: 'plan-1', name: 'Test drawing', createdAt: now, updatedAt: now,
      room: { id: 'room-1', name: 'Room', width: 7, height: 6, walls: [] }, zones: [],
      objects: [{ id: 'printer-1', name: 'Printer', type: 'printer', x: 1.2, y: 1.5, width: 0.6,
        height: 0.5, rotation: 0, zoneId: null, color: '#aaccee', attributes: {} }],
    }],
  };
  const save = (session, version) => request('/api/workspace', { ...session, method: 'PUT', body: version });
  expectStatus(await save(first, { data, revision: null }), 200, 'First save');
  assert.deepEqual(expectStatus(await request('/api/workspace', otherDevice), 200, 'Separate session read'), { data, revision: 1 });

  await register(secondEmail, 'Second account');
  await confirm(secondEmail);
  const second = await login(secondEmail);
  assert.equal(expectStatus(await request('/api/workspace', second), 200, 'Second account load'), null);
  expectStatus(await request('/api/workspace', { ...second, owner: first.owner }), 403, 'Wrong owner');
  expectStatus(await save({ ...second, owner: first.owner }, { data, revision: 1 }), 403, 'Wrong owner write');
  expectStatus(await save({ ...first, source: 'http://127.0.0.1:49197' }, { data, revision: 1 }), 403, 'Wrong origin');
  expectStatus(await save(first, { data: { ...data, plans: [] }, revision: 1 }), 400, 'Invalid workspace');
  const contenders = await Promise.all([
    save(first, { data: { ...data, profileName: 'First edit' }, revision: 1 }),
    save(otherDevice, { data: { ...data, profileName: 'Concurrent edit' }, revision: 1 }),
  ]);
  assert.deepEqual(contenders.map((value) => value.status).sort(), [200, 409]);
  assert.equal(expectStatus(await request('/api/workspace', first), 200, 'Read after conflict').revision, 2);

  expectStatus(await request('/api/auth/request-password-reset', { method: 'POST',
    body: { email: secondEmail, redirectTo: `${origin}/?reset=1` },
  }), 200, 'Request password reset');
  const reset = mail.find((item) => item.to === secondEmail && item.subject.startsWith('Восстановление'));
  assert.ok(reset, 'Password recovery mail was requested');
  const landing = await request(reset.text);
  assert.equal(landing.status, 302);
  const query = new URL(landing.headers.get('location'), origin).searchParams;
  assert.equal(query.get('reset'), '1');
  const token = query.get('token');
  assert.ok(token);
  const newPassword = 'second-password-after-local-reset';
  expectStatus(await request('/api/auth/reset-password', {
    method: 'POST', body: { token, newPassword },
  }), 200, 'Reset password');
  expectStatus(await request('/api/workspace', second), 401, 'Password reset revokes previous session');
  const latest = await login(secondEmail, newPassword);
  expectStatus(await request('/api/auth/sign-out', { method: 'POST', cookie: latest.cookie }), 200, 'Sign out');
  expectStatus(await request('/api/workspace', latest), 401, 'Signed-out session');
});
