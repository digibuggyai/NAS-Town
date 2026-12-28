import crypto from 'node:crypto';
import QRCode from 'qrcode';
import * as store from './db/store.js';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TICKET_TTL_MS = 10 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const TOTP_STEP_S = 30;
const ISSUER = 'NASTOWN Admin';

const secret = process.env.AUTH_SECRET || (() => {
  if (process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET must be set in production');
  console.warn('[auth] AUTH_SECRET not set; using a random secret (sessions reset on restart).');
  return crypto.randomBytes(32).toString('hex');
})();
if (secret.length < 32) console.warn('[auth] AUTH_SECRET is shorter than 32 characters. Use a long random value.');

const totpKey = crypto.createHash('sha256').update(`totp-key:${secret}`).digest();

export const ROLES = ['admin', 'sales', 'blog'];

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));
export const burnPasswordCheck = (password) => verifyPassword(password, DUMMY_HASH);

const COMMON = new Set(['password', 'password123', 'qwerty', 'admin', 'administrator', 'welcome', 'letmein', 'nastown', 'digibuggy', '12345678', '123456789', '1234567890']);

export function passwordProblem(password, email = '') {
  const p = String(password ?? '');
  if (p.length < 12) return 'Password must be at least 12 characters.';
  if (p.length > 128) return 'Password must be 128 characters or fewer.';
  if (!/[a-z]/i.test(p) || !/\d/.test(p)) return 'Password must include letters and numbers.';
  const lower = p.toLowerCase();
  const local = String(email).toLowerCase().split('@')[0];
  if ([...COMMON].some((w) => lower.includes(w)) || (local.length >= 4 && lower.includes(local))) {
    return 'Password is too easy to guess. Avoid common words and your email name.';
  }
  if (/^(.)\1+$/.test(p)) return 'Password is too easy to guess.';
  return null;
}

export const TEMP_PASSWORD_TTL_MS = 72 * 60 * 60 * 1000;
const TEMP_LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';
const TEMP_DIGITS = '23456789';

export function generateTempPassword() {
  const pick = (set) => set[crypto.randomInt(set.length)];
  const all = TEMP_LETTERS + TEMP_DIGITS;
  for (;;) {
    const chars = [pick(TEMP_LETTERS), pick(TEMP_LETTERS), pick(TEMP_DIGITS), pick(TEMP_DIGITS), ...Array.from({ length: 12 }, () => pick(all))];
    for (let i = chars.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    const raw = chars.join('');
    const password = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12)}`;
    if (!passwordProblem(password)) return password;
  }
}

export const tempPasswordExpired = (user) =>
  Boolean(user.mustChangePassword && user.passwordExpiresAt && new Date(user.passwordExpiresAt).getTime() < Date.now());

const b64 = (s) => Buffer.from(s).toString('base64url');
const sign = (data) => crypto.createHmac('sha256', secret).update(data).digest('base64url');

function signClaims(claims) {
  const body = b64(JSON.stringify(claims));
  return `${body}.${sign(body)}`;
}

function readClaims(token) {
  const [body, sig] = String(token ?? '').split('.');
  if (!body || !sig) return null;
  const expected = sign(body);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
    return claims.exp > Date.now() ? claims : null;
  } catch {
    return null;
  }
}

export const issueSession = (user) =>
  signClaims({ typ: 'session', sub: user.id, ver: user.tokenVersion ?? 0, exp: Date.now() + SESSION_TTL_MS });

export const issueTicket = (user, typ) =>
  signClaims({ typ, sub: user.id, ver: user.tokenVersion ?? 0, exp: Date.now() + TICKET_TTL_MS });

export async function readTicket(ticket, types) {
  const claims = readClaims(ticket);
  if (!claims || !types.includes(claims.typ)) return null;
  const user = await store.findUserById(claims.sub);
  if (!user || (user.tokenVersion ?? 0) !== claims.ver) return null;
  return { user, typ: claims.typ };
}

export const requireRole = (...roles) => async (req, res, next) => {
  const claims = readClaims(req.get('authorization')?.replace(/^Bearer\s+/i, ''));
  const user = claims?.typ === 'session' ? await store.findUserById(claims.sub) : null;
  if (!user || (user.tokenVersion ?? 0) !== claims.ver) return res.status(401).json({ error: 'Please sign in.' });
  if (!roles.includes(user.role)) return res.status(403).json({ error: 'You do not have access to this.' });
  req.user = { sub: user.id, email: user.email, name: user.name, role: user.role };
  req.account = user;
  req.sessionExpiresAt = claims.exp;
  next();
};
export const requireAdmin = requireRole('admin');
export const requireStaff = requireRole('admin', 'sales');
export const requireBlog = requireRole('admin', 'blog');
export const requireSignedIn = requireRole(...ROLES);

export const isLocked = (user) => Boolean(user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now());

export async function recordFailure(user) {
  const failed = (user.failedLogins ?? 0) + 1;
  if (failed >= MAX_FAILED_ATTEMPTS) {
    await store.updateUserSecurity(user.id, { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) });
    return true;
  }
  await store.updateUserSecurity(user.id, { failedLogins: failed });
  return false;
}

export const clearFailures = (user) => store.updateUserSecurity(user.id, { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() });

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32(buf) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function fromBase32(s) {
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of s.replace(/=+$/, '')) {
    value = (value << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function sealSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', totpKey, iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return `v1.${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${ct.toString('base64url')}`;
}

function openSecret(sealed) {
  const [v, iv, tag, ct] = String(sealed ?? '').split('.');
  if (v !== 'v1') return null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', totpKey, Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(ct, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

function hotp(key, counter) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', key).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

export async function startTotpSetup(user) {
  const plain = base32(crypto.randomBytes(20));
  await store.updateUserSecurity(user.id, { totpSecret: sealSecret(plain), totpEnabled: false, totpLastStep: null });
  const label = encodeURIComponent(`${ISSUER}:${user.email}`);
  const url = `otpauth://totp/${label}?secret=${plain}&issuer=${encodeURIComponent(ISSUER)}&algorithm=SHA1&digits=6&period=${TOTP_STEP_S}`;
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 240, errorCorrectionLevel: 'M' });
  return { secret: plain.match(/.{1,4}/g).join(' '), qr };
}

export async function verifyTotp(user, code) {
  const digits = String(code ?? '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(digits)) return false;
  const plain = openSecret(user.totpSecret);
  if (!plain) return false;
  const key = fromBase32(plain);
  const now = Math.floor(Date.now() / 1000 / TOTP_STEP_S);
  const last = user.totpLastStep == null ? -1 : Number(user.totpLastStep);
  for (const step of [now - 1, now, now + 1]) {
    const expected = hotp(key, step);
    if (step > last && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(digits))) {
      await store.updateUserSecurity(user.id, { totpLastStep: step });
      return true;
    }
  }
  return false;
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codeHash = (code) => crypto.createHmac('sha256', secret).update(`recovery:${code.replace(/[^A-Z0-9]/gi, '').toUpperCase()}`).digest('hex');

export async function newRecoveryCodes(user) {
  const codes = Array.from({ length: 10 }, () => {
    const raw = Array.from({ length: 10 }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join('');
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
  await store.updateUserSecurity(user.id, { recoveryCodes: JSON.stringify(codes.map(codeHash)) });
  return codes;
}

export async function useRecoveryCode(user, code) {
  const clean = String(code ?? '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (clean.length !== 10) return false;
  let hashes = [];
  try { hashes = JSON.parse(user.recoveryCodes ?? '[]'); } catch { hashes = []; }
  const target = Buffer.from(codeHash(clean));
  const index = hashes.findIndex((h) => h.length === target.length && crypto.timingSafeEqual(Buffer.from(h), target));
  if (index < 0) return false;
  hashes.splice(index, 1);
  await store.updateUserSecurity(user.id, { recoveryCodes: JSON.stringify(hashes) });
  return true;
}

export const recoveryCodesLeft = (user) => {
  try { return JSON.parse(user.recoveryCodes ?? '[]').length; } catch { return 0; }
};

export async function bootstrapAdmin() {
  if ((await store.countAdmins()) > 0) return;
  let email = process.env.ADMIN_EMAIL;
  let password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    if (store.usingDatabase) {
      console.warn('[auth] No admin exists. Set ADMIN_EMAIL and ADMIN_PASSWORD and restart to create one.');
      return;
    }
    email = 'admin@nastown.local';
    password = crypto.randomBytes(12).toString('base64url');
    console.warn(`[auth] Dev admin created: ${email} / ${password}`);
  }
  await store.createUser({ email: email.toLowerCase(), name: 'Admin', role: 'admin', passwordHash: hashPassword(password), mustChangePassword: true });
  console.log(`[auth] Admin account ready: ${email}`);
}
