// Password recovery for the existing JSON auth store (single server process).
// Integration in server.js: const recovery = require('./lib/recovery');
// Add ...recovery.createRoutes({ json, readBody }) to the routes table.
// Request: POST /api/auth/forgot-password { email }
// Reset:   POST /api/auth/reset-password { token, password }
// Email contains a one-time code to paste into the app; no deep-link setup needed.
const crypto = require('node:crypto');
const defaultStore = require('./store');

const TOKEN_LIFETIME = 30 * 60 * 1000;
const WINDOW = 60 * 60 * 1000;
const GENERIC = 'If an eligible account exists, a recovery email will be sent.';
const NO_STORE = { 'Cache-Control': 'no-store' };
const digest = (value) => crypto.createHash('sha256').update(value).digest('hex');

function createRoutes({ json, readBody, store = defaultStore, sendEmail = null, now = Date.now }) {
  // In-memory, bounded rate limits supplement the email platform's own limits.
  // Do not trust client-provided forwarded IP headers.
  const limits = new Map();
  function allow(key, max, time) {
    for (const [k, v] of limits) if (v.until <= time) limits.delete(k);
    let entry = limits.get(key);
    if (!entry) {
      if (limits.size >= 20000) return false;
      entry = { count: 0, until: time + WINDOW };
      limits.set(key, entry);
    }
    entry.count++;
    return entry.count <= max;
  }
  function address(req) { return req.socket?.remoteAddress || 'unknown'; }
  async function deliver(to, token) {
    const payload = {
      to,
      subject: 'Reset your WTM password',
      text: `Use this one-time code in WTM to reset your password:\n\n${token}\n\nThis code expires in 30 minutes. If you did not request it, you can ignore this email.`,
    };
    if (sendEmail) return sendEmail(payload);
    if (!process.env.VIBEKIT_EMAIL_URL || !process.env.VIBEKIT_AI_TOKEN) throw new Error('Email service is unavailable.');
    const response = await fetch(process.env.VIBEKIT_EMAIL_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.VIBEKIT_AI_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) {
      // Provider errors are intentionally not sent to clients: doing so only for
      // existing accounts would reveal whether the email is registered.
      throw new Error('Email delivery unavailable.');
    }
  }

  return {
    'POST /api/auth/forgot-password': async (req, res) => {
      const body = await readBody(req);
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const time = now();
      const ipAllowed = allow(`request-ip:${address(req)}`, 30, time);
      const emailAllowed = allow(`request-email:${digest(email.slice(0, 254))}`, 3, time);
      if (ipAllowed && emailAllowed && email.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        const user = store.read('users').find((u) => u.email === email && typeof u.salt === 'string' && typeof u.passwordHash === 'string');
        if (user) {
          const token = crypto.randomBytes(32).toString('hex');
          const records = store.read('passwordResets').filter((r) => r.expiresAt > time && r.userId !== user.id);
          records.push({ hash: digest(token), userId: user.id, expiresAt: time + TOKEN_LIFETIME });
          store.write('passwordResets', records);
          try { await deliver(user.email, token); } catch {
            // Never log provider responses, emails or tokens. Remove this code
            // if sending fails, without deleting a newer concurrent request.
            store.write('passwordResets', store.read('passwordResets').filter((r) => r.hash !== digest(token)));
          }
        }
      }
      return json(res, { message: GENERIC }, 200, NO_STORE);
    },
    'POST /api/auth/reset-password': async (req, res) => {
      const body = await readBody(req);
      const time = now();
      if (!allow(`reset-ip:${address(req)}`, 30, time)) return json(res, { error: 'Too many attempts. Please try again later.' }, 429, NO_STORE);
      const token = body?.token;
      const password = body?.password;
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) return json(res, { error: 'Invalid or expired recovery code.' }, 400, NO_STORE);
      if (typeof password !== 'string' || password.length < 8 || password.length > 1024) return json(res, { error: 'Use a password of 8 to 1024 characters.' }, 400, NO_STORE);
      const hash = digest(token.toLowerCase());
      const records = store.read('passwordResets');
      const record = records.find((r) => r.hash === hash && r.expiresAt > time);
      const users = store.read('users');
      const user = record && users.find((u) => u.id === record.userId && typeof u.salt === 'string' && typeof u.passwordHash === 'string');
      if (!user) return json(res, { error: 'Invalid or expired recovery code.' }, 400, NO_STORE);
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
      // Each write is synchronous. Consume first to prevent replays even if a
      // later write fails; revoke sessions before changing the password.
      store.write('passwordResets', records.filter((r) => r.userId !== user.id && r.expiresAt > time));
      store.write('sessions', store.read('sessions').filter((s) => s.userId !== user.id));
      store.write('users', users.map((u) => u.id === user.id ? { ...u, salt, passwordHash } : u));
      return json(res, { ok: true }, 200, NO_STORE);
    },
  };
}

module.exports = { createRoutes };
