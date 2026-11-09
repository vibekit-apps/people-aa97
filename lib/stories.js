// Ephemeral WTM Stories: public reads, signed-in writes, expire after 24 hours.
// Mount with ...stories.createRoutes({ json, readBody }) in server.js routes.
const crypto = require('crypto');
const store = require('./store');
const auth = require('./auth');

const noStore = { 'Cache-Control': 'no-store' };
const STORY_TTL_MS = 24 * 60 * 60 * 1000;

function now() { return Date.now(); }

function createRoutes({ json, readBody }) {
  return {
    'GET /api/stories': (req, res) => {
      const user = auth.userFor(req);
      const stories = store.read('stories').filter(s => s.expiresAt > now())
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return json(res, { stories: stories.map(s => ({ id: s.id, author: s.author, text: s.text, createdAt: s.createdAt, expiresAt: s.expiresAt })) }, 200, noStore);
    },
    'POST /api/stories': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to share a story.' }, 401, noStore);
      const body = await readBody(req);
      if (!body || typeof body.text !== 'string' || !body.text.trim() || body.text.trim().length > 280) {
        return json(res, { error: 'Write a story of 1 to 280 characters.' }, 400, noStore);
      }
      const story = {
        id: crypto.randomUUID(),
        author: { id: user.id, displayName: user.name || 'WTM member' },
        text: body.text.trim(),
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + STORY_TTL_MS).toISOString(),
      };
      const stories = [...store.read('stories'), story];
      store.write('stories', stories);
      return json(res, { story }, 201, noStore);
    },
  };
}
module.exports = { createRoutes };
