// Apple identity verification and short-lived, one-use server challenges.
// Route integration: issueChallenge() -> { challenge, nonce }; then
// verifyIdentityToken({ identityToken, challenge }) -> verified claims.
// APPLE_CLIENT_ID must be the exact Apple audience for this build. Do not
// accept the Expo Go shared audience in production (see note below).
const crypto = require('node:crypto');

const ISSUER = 'https://appleid.apple.com';
const JWKS_URL = 'https://appleid.apple.com/auth/keys';
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const challenges = new Map();
let cachedKeys = null;
let keysExpire = 0;
let fetchingKeys = null;

function configuredAudience() {
  const audience = (process.env.APPLE_CLIENT_ID || '').trim();
  // Expo Go uses Expo's shared native identity: accepting that audience on a
  // real service permits other Expo Go experiences to obtain valid tokens for
  // the same audience. A standalone app's own bundle ID is required.
  if (!audience || audience === 'host.exp.Exponent') throw new Error('Apple sign-in is not configured for this app.');
  return audience;
}

function issueChallenge() {
  configuredAudience();
  const now = Date.now();
  for (const [key, value] of challenges) if (value.expires <= now) challenges.delete(key);
  if (challenges.size >= 10000) throw new Error('Please try Apple sign-in again later.');
  const challenge = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  challenges.set(challenge, { nonce, expires: now + CHALLENGE_TTL_MS });
  return { challenge, nonce };
}

async function appleKeys(force = false) {
  if (!force && cachedKeys && Date.now() < keysExpire) return cachedKeys;
  if (fetchingKeys) return fetchingKeys;
  fetchingKeys = (async () => {
    const res = await fetch(JWKS_URL, { signal: AbortSignal.timeout(5000), redirect: 'error' });
    if (!res.ok) throw new Error('Apple sign-in is temporarily unavailable.');
    const body = await res.json();
    if (!body || !Array.isArray(body.keys)) throw new Error('Apple sign-in is temporarily unavailable.');
    const keys = body.keys.filter((k) => k && k.kty === 'RSA' && k.use === 'sig' && k.alg === 'RS256' && typeof k.kid === 'string');
    if (!keys.length) throw new Error('Apple sign-in is temporarily unavailable.');
    cachedKeys = keys;
    keysExpire = Date.now() + 60 * 60 * 1000;
    return keys;
  })();
  try { return await fetchingKeys; } finally { fetchingKeys = null; }
}

function decodePart(part) {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) throw new Error('Invalid Apple identity token.');
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

async function verifyIdentityToken({ identityToken, challenge }) {
  const audience = configuredAudience();
  if (typeof challenge !== 'string' || !/^[a-f0-9]{64}$/.test(challenge)) throw new Error('Apple sign-in expired. Please try again.');
  const entry = challenges.get(challenge);
  // Consume before any asynchronous work so simultaneous replays cannot pass.
  challenges.delete(challenge);
  if (!entry || entry.expires <= Date.now()) throw new Error('Apple sign-in expired. Please try again.');
  if (typeof identityToken !== 'string' || identityToken.length > 16384) throw new Error('Invalid Apple identity token.');
  const parts = identityToken.split('.');
  if (parts.length !== 3 || !/^[A-Za-z0-9_-]+$/.test(parts[2])) throw new Error('Invalid Apple identity token.');
  let header, claims;
  try { header = decodePart(parts[0]); claims = decodePart(parts[1]); } catch { throw new Error('Invalid Apple identity token.'); }
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || header.kid.length > 256 || header.crit !== undefined) throw new Error('Invalid Apple identity token.');
  let keys = await appleKeys();
  let key = keys.find((k) => k.kid === header.kid);
  if (!key) { keys = await appleKeys(true); key = keys.find((k) => k.kid === header.kid); }
  if (!key) throw new Error('Invalid Apple identity token.');
  let valid = false;
  try {
    valid = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), crypto.createPublicKey({ key, format: 'jwk' }), Buffer.from(parts[2], 'base64url'));
  } catch { /* invalid key or signature */ }
  const now = Math.floor(Date.now() / 1000);
  if (!valid || !claims || claims.iss !== ISSUER || claims.aud !== audience || typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255 || !Number.isSafeInteger(claims.exp) || claims.exp <= now || !Number.isSafeInteger(claims.iat) || claims.iat > now + 60 || (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > now + 60)) || typeof claims.nonce !== 'string' || claims.nonce !== entry.nonce) {
    throw new Error('Invalid Apple identity token.');
  }
  return { sub: claims.sub, email: typeof claims.email === 'string' && (claims.email_verified === true || claims.email_verified === 'true') ? claims.email : null };
}

module.exports = { issueChallenge, verifyIdentityToken };
