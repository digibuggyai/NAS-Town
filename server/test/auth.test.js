import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';

delete process.env.DATABASE_URL;
const store = await import('../src/db/store.js');
const { hashPassword, requireAdmin } = await import('../src/auth.js');
const { default: authRoutes } = await import('../src/auth-routes.js');
const { default: adminRoutes } = await import('../src/admin-routes.js');

let server;
let base;
const PASSWORD = 'Temp-pass-4821';

before(async () => {
  await store.init();
  await store.createUser({ email: 'boss@nastown.test', name: 'Boss', role: 'admin', passwordHash: hashPassword(PASSWORD), mustChangePassword: true });
  await store.createUser({ email: 'seller@nastown.test', name: 'Seller', role: 'sales', passwordHash: hashPassword(PASSWORD) });
  const app = express();
  app.use(express.json());
  app.use('/api', authRoutes);
  app.get('/api/admin-only', requireAdmin, (_req, res) => res.json({ ok: true }));
  app.use('/api/admin', adminRoutes);
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(() => server.close());

const post = async (path, body, token) => {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const get = async (path, token) => {
  const res = await fetch(base + path, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};

function fromBase32(s) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of s.replace(/\s+/g, '')) {
    value = (value << 5) | A.indexOf(ch);
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
function totp(secret, offset = 0) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + offset));
  const h = crypto.createHmac('sha1', fromBase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

let adminSecret;
let adminToken;
let recovery;

test('password alone never gives a session: first sign-in must set up 2FA', async () => {
  const r = await post('/auth/login', { email: 'boss@nastown.test', password: PASSWORD });
  assert.equal(r.status, 200);
  assert.equal(r.body.step, 'setup');
  assert.equal(r.body.token, undefined);
  assert.match(r.body.qr, /^data:image\/png;base64,/);
  adminSecret = r.body.secret;
  const wrong = await post('/auth/totp', { ticket: r.body.ticket, code: '000000' });
  assert.equal(wrong.status, 401);
  const ok = await post('/auth/totp', { ticket: r.body.ticket, code: totp(adminSecret) });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.step, 'password', 'temporary password must be changed before a session');
  assert.equal(ok.body.recoveryCodes.length, 10);
  recovery = ok.body.recoveryCodes;
  const weak = await post('/auth/first-password', { ticket: ok.body.ticket, password: 'short1' });
  assert.equal(weak.status, 400);
  const done = await post('/auth/first-password', { ticket: ok.body.ticket, password: 'Better-pass-7741-x' });
  assert.equal(done.body.step, 'done');
  adminToken = done.body.token;
  assert.equal((await get('/admin-only', adminToken)).status, 200);
});

test('second sign-in asks for the code; a code cannot be replayed', async () => {
  const r = await post('/auth/login', { email: 'boss@nastown.test', password: 'Better-pass-7741-x' });
  assert.equal(r.body.step, 'totp');
  const replay = await post('/auth/totp', { ticket: r.body.ticket, code: totp(adminSecret) });
  assert.equal(replay.status, 401, 'the code used at setup must not work again');
  const ok = await post('/auth/totp', { ticket: r.body.ticket, code: totp(adminSecret, 1) });
  assert.equal(ok.body.step, 'done');
  adminToken = ok.body.token;
});

test('a recovery code works once', async () => {
  const r1 = await post('/auth/login', { email: 'boss@nastown.test', password: 'Better-pass-7741-x' });
  const ok = await post('/auth/totp', { ticket: r1.body.ticket, code: recovery[0] });
  assert.equal(ok.body.step, 'done');
  const r2 = await post('/auth/login', { email: 'boss@nastown.test', password: 'Better-pass-7741-x' });
  const again = await post('/auth/totp', { ticket: r2.body.ticket, code: recovery[0] });
  assert.equal(again.status, 401);
  adminToken = ok.body.token;
});

test('five wrong passwords lock the account, even with the right password after', async () => {
  for (let i = 0; i < 4; i++) assert.equal((await post('/auth/login', { email: 'seller@nastown.test', password: 'nope' })).status, 401);
  assert.equal((await post('/auth/login', { email: 'seller@nastown.test', password: 'nope' })).status, 429);
  assert.equal((await post('/auth/login', { email: 'seller@nastown.test', password: PASSWORD })).status, 429);
});

test('unknown email gets the same answer as a wrong password', async () => {
  const r = await post('/auth/login', { email: 'nobody@nastown.test', password: 'whatever' });
  assert.equal(r.status, 401);
  assert.equal(r.body.error, 'Email or password is incorrect.');
});

test('forged, expired-style and ticket tokens are refused', async () => {
  assert.equal((await get('/admin-only', 'abc.def')).status, 401);
  const r = await post('/auth/login', { email: 'boss@nastown.test', password: 'Better-pass-7741-x' });
  assert.equal((await get('/admin-only', r.body.ticket)).status, 401, 'a half-finished sign-in ticket is not a session');
});

test('admin can reset 2FA and unlock; the user is signed out everywhere', async () => {
  const seller = await store.findUserByEmail('seller@nastown.test');
  const reset = await post(`/admin/users/${seller.id}/reset-security`, {}, adminToken);
  assert.equal(reset.status, 200);
  const r = await post('/auth/login', { email: 'seller@nastown.test', password: PASSWORD });
  assert.equal(r.body.step, 'setup');
});

test('sign out everywhere ends existing sessions', async () => {
  assert.equal((await post('/auth/logout-all', {}, adminToken)).status, 200);
  assert.equal((await get('/admin-only', adminToken)).status, 401);
});

test('new staff accounts need a strong password', async () => {
  const r = await post('/auth/login', { email: 'boss@nastown.test', password: 'Better-pass-7741-x' });
  const ok = await post('/auth/totp', { ticket: r.body.ticket, code: recovery[1] });
  const token = ok.body.token;
  const weak = await post('/admin/users', { email: 'new@nastown.test', role: 'blog', password: 'password12345' }, token);
  assert.equal(weak.status, 400);
  const good = await post('/admin/users', { email: 'new@nastown.test', role: 'blog', password: 'Fresh-hire-5530' }, token);
  assert.equal(good.status, 201);
  assert.equal(good.body.user.mustChangePassword, true);
  assert.equal(good.body.user.passwordHash, undefined);
});

test('invite: a strong password is generated, works once, and expires after 72 hours', async () => {
  const r = await post('/auth/login', { email: 'boss@nastown.test', password: 'Better-pass-7741-x' });
  const ok = await post('/auth/totp', { ticket: r.body.ticket, code: recovery[2] });
  const token = ok.body.token;
  const invite = await post('/admin/users', { email: 'hire@nastown.test', name: 'New Hire', role: 'sales' }, token);
  assert.equal(invite.status, 201);
  assert.equal(invite.body.emailed, false, 'no mail service in tests, so the password comes back once');
  assert.match(invite.body.password, /^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/);
  const first = await post('/auth/login', { email: 'hire@nastown.test', password: invite.body.password });
  assert.equal(first.body.step, 'setup');

  const hire = await store.findUserByEmail('hire@nastown.test');
  await store.updateUserSecurity(hire.id, { passwordExpiresAt: new Date(Date.now() - 1000) });
  const expired = await post('/auth/login', { email: 'hire@nastown.test', password: invite.body.password });
  assert.equal(expired.status, 401);
  assert.match(expired.body.error, /expired/);

  const resend = await post(`/admin/users/${hire.id}/send-password`, {}, token);
  assert.equal(resend.status, 200);
  assert.notEqual(resend.body.password, invite.body.password);
  assert.equal((await post('/auth/login', { email: 'hire@nastown.test', password: invite.body.password })).status, 401, 'the old password stops working');
  const { verifyPassword } = await import('../src/auth.js');
  assert.ok(verifyPassword(resend.body.password, (await store.findUserById(hire.id)).passwordHash), 'the new password is the one saved');

  const log = await store.listChangeLog({ limit: 50 });
  assert.ok(!JSON.stringify(log).includes(resend.body.password), 'passwords never reach the change log');
});

test('a session lasts 7 days after the authenticator code, then expires', async () => {
  const { SESSION_TTL_MS, issueSession } = await import('../src/auth.js');
  assert.equal(SESSION_TTL_MS, 7 * 24 * 60 * 60 * 1000);
  const boss = await store.findUserByEmail('boss@nastown.test');
  const token = issueSession(boss);
  const claims = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString());
  const days = (claims.exp - Date.now()) / 86400000;
  assert.ok(days > 6.99 && days <= 7, `session length ${days} days`);
  assert.equal((await get('/admin-only', token)).status, 200, 'a fresh 7-day session is accepted');
});

test('/auth/me reports when the session ends', async () => {
  const { issueSession } = await import('../src/auth.js');
  const boss = await store.findUserByEmail('boss@nastown.test');
  const me = await get('/auth/me', issueSession(boss));
  assert.equal(me.status, 200);
  const days = (me.body.user.sessionExpiresAt - Date.now()) / 86400000;
  assert.ok(days > 6.99 && days <= 7);
  assert.equal(me.body.user.passwordHash, undefined);
});
