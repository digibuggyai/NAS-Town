import { Router } from 'express';
import * as store from './db/store.js';
import { failureCounter, rateLimit } from './rate-limit.js';
import {
  burnPasswordCheck, clearFailures, hashPassword, isLocked, issueSession, issueTicket, newRecoveryCodes, passwordProblem,
  readTicket, recordFailure, recoveryCodesLeft, requireSignedIn, SESSION_TTL_MS, startTotpSetup, tempPasswordExpired, useRecoveryCode, verifyPassword, verifyTotp,
} from './auth.js';

const router = Router();

const LOCKED = 'Too many attempts. This account is locked for 15 minutes.';
const BAD_LOGIN = 'Email or password is incorrect.';
const BAD_CODE = 'That code is not right. Check the time on your phone and try again.';
const EXPIRED = 'Your sign-in took too long. Please start again.';

const ipFailures = failureCounter({ windowMs: 15 * 60 * 1000, max: 10 });
const IP_BLOCKED = 'Too many failed attempts from your network. Try again in 15 minutes.';
const ipGuard = (req, res, next) => (ipFailures.blocked(req.ip) ? res.status(429).json({ error: IP_BLOCKED }) : next());
const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 40 });
const codeLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 40 });
const accountLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

const userView = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, totpEnabled: Boolean(u.totpEnabled), recoveryCodesLeft: recoveryCodesLeft(u) });

const audit = (user, field, after, ip) =>
  store.logChanges([{ editor: user.email, collection: 'sign-ins', itemLabel: user.email, field, after: `${after}${ip ? ` · ${ip}` : ''}` }]);

async function finish(res, user, extra = {}) {
  if (user.mustChangePassword) return res.json({ step: 'password', ticket: issueTicket(user, 'password'), ...extra });
  await clearFailures(user);
  const fresh = await store.findUserById(user.id);
  res.json({ step: 'done', token: issueSession(fresh), user: { ...userView(fresh), sessionExpiresAt: Date.now() + SESSION_TTL_MS }, ...extra });
}

router.post('/auth/login', loginLimit, ipGuard, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 200) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 200) : '';
  const user = email ? await store.findUserByEmail(email) : null;
  if (!user) {
    burnPasswordCheck(password);
    ipFailures.fail(req.ip);
    return res.status(401).json({ error: BAD_LOGIN });
  }
  if (isLocked(user)) return res.status(429).json({ error: LOCKED });
  if (!verifyPassword(password, user.passwordHash)) {
    ipFailures.fail(req.ip);
    const locked = await recordFailure(user);
    await audit(user, locked ? '(locked: too many wrong passwords)' : '(failed sign-in)', 'wrong password', req.ip);
    return res.status(locked ? 429 : 401).json({ error: locked ? LOCKED : BAD_LOGIN });
  }
  if (tempPasswordExpired(user)) {
    await audit(user, '(failed sign-in)', 'temporary password expired', req.ip);
    return res.status(401).json({ error: 'Your temporary password has expired. Ask an admin to send you a new one.' });
  }
  if (user.totpEnabled) return res.json({ step: 'totp', ticket: issueTicket(user, 'totp') });
  const setup = await startTotpSetup(user);
  res.json({ step: 'setup', ticket: issueTicket(user, 'setup'), ...setup });
});

router.post('/auth/totp', codeLimit, ipGuard, async (req, res) => {
  const found = await readTicket(req.body?.ticket, ['totp', 'setup']);
  if (!found) return res.status(401).json({ error: EXPIRED });
  const { user, typ } = found;
  if (isLocked(user)) return res.status(429).json({ error: LOCKED });
  const code = String(req.body?.code ?? '').trim();
  const byApp = await verifyTotp(user, code);
  const byRecovery = !byApp && typ === 'totp' && (await useRecoveryCode(user, code));
  if (!byApp && !byRecovery) {
    ipFailures.fail(req.ip);
    const locked = await recordFailure(user);
    await audit(user, locked ? '(locked: too many wrong codes)' : '(failed 2FA code)', 'wrong code', req.ip);
    return res.status(locked ? 429 : 401).json({ error: locked ? LOCKED : BAD_CODE });
  }
  const extra = {};
  if (typ === 'setup') {
    await store.updateUserSecurity(user.id, { totpEnabled: true });
    extra.recoveryCodes = await newRecoveryCodes(user);
    await audit(user, '(2FA turned on)', 'authenticator app', req.ip);
  }
  if (byRecovery) await audit(user, '(used a recovery code)', `${recoveryCodesLeft(await store.findUserById(user.id))} left`, req.ip);
  await audit(user, '(signed in)', user.role, req.ip);
  await finish(res, await store.findUserById(user.id), extra);
});

router.post('/auth/first-password', codeLimit, async (req, res) => {
  const found = await readTicket(req.body?.ticket, ['password']);
  if (!found) return res.status(401).json({ error: EXPIRED });
  const { user } = found;
  const next = String(req.body?.password ?? '');
  const problem = passwordProblem(next, user.email);
  if (problem) return res.status(400).json({ error: problem });
  if (verifyPassword(next, user.passwordHash)) return res.status(400).json({ error: 'Choose a password different from the temporary one.' });
  await store.updateUserSecurity(user.id, { passwordHash: hashPassword(next), mustChangePassword: false, passwordExpiresAt: null, tokenVersion: (user.tokenVersion ?? 0) + 1 });
  await audit(user, '(password changed)', 'first sign-in', req.ip);
  await finish(res, await store.findUserById(user.id));
});

router.get('/auth/me', requireSignedIn, (req, res) => res.json({ user: { ...userView(req.account), sessionExpiresAt: req.sessionExpiresAt } }));

router.post('/auth/password', requireSignedIn, accountLimit, async (req, res) => {
  const user = req.account;
  const current = String(req.body?.current ?? '');
  const next = String(req.body?.password ?? '');
  if (!verifyPassword(current, user.passwordHash)) {
    const locked = await recordFailure(user);
    return res.status(locked ? 429 : 400).json({ error: locked ? LOCKED : 'Your current password is not right.' });
  }
  const problem = passwordProblem(next, user.email);
  if (problem) return res.status(400).json({ error: problem });
  if (current === next) return res.status(400).json({ error: 'Choose a new password.' });
  await store.updateUserSecurity(user.id, { passwordHash: hashPassword(next), tokenVersion: (user.tokenVersion ?? 0) + 1, failedLogins: 0 });
  await audit(user, '(password changed)', 'by the user', req.ip);
  const fresh = await store.findUserById(user.id);
  res.json({ token: issueSession(fresh), user: { ...userView(fresh), sessionExpiresAt: Date.now() + SESSION_TTL_MS } });
});

router.post('/auth/recovery-codes', requireSignedIn, accountLimit, async (req, res) => {
  const user = req.account;
  if (!verifyPassword(String(req.body?.password ?? ''), user.passwordHash)) {
    const locked = await recordFailure(user);
    return res.status(locked ? 429 : 400).json({ error: locked ? LOCKED : 'Your password is not right.' });
  }
  const codes = await newRecoveryCodes(user);
  await audit(user, '(new recovery codes)', 'old codes cancelled', req.ip);
  res.json({ recoveryCodes: codes });
});

router.post('/auth/logout-all', requireSignedIn, async (req, res) => {
  const user = req.account;
  await store.updateUserSecurity(user.id, { tokenVersion: (user.tokenVersion ?? 0) + 1 });
  await audit(user, '(signed out everywhere)', 'all sessions ended', req.ip);
  res.json({ ok: true });
});

export default router;
