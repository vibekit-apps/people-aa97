// WTM Reels — short vertical video feed. Public reads, signed-in likes.
// Mount with ...reels.createRoutes({ json, readBody }) in server.js routes.
const crypto = require('crypto');
const store = require('./store');
const auth = require('./auth');

const noStore = { 'Cache-Control': 'no-store' };

function publicReel(reel, user) {
  return { id: reel.id, author: reel.author, caption: reel.caption, videoUrl: reel.videoUrl, createdAt: reel.createdAt,
    likeCount: reel.likeCount, liked: !!user && reel.likedBy.includes(user.id) };
}

function createRoutes({ json, readBody }) {
  return {
    'GET /api/reels': (req, res) => {
      const user = auth.userFor(req);
      const reels = store.read('reels').sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return json(res, { reels: reels.map(r => publicReel(r, user)) }, 200, noStore);
    },
    'PUT /api/reel-like': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to like reels.' }, 401, noStore);
      const body = await readBody(req);
      const url = new URL(req.url, 'http://localhost');
      const reelId = url.searchParams.get('reelId');
      if (!reelId) return json(res, { error: 'Reel not found.' }, 404, noStore);
      const reels = store.read('reels');
      const reel = reels.find(r => r.id === reelId);
      if (!reel) return json(res, { error: 'Reel not found.' }, 404, noStore);
      const liked = body && body.liked === true;
      if (liked && !reel.likedBy.includes(user.id)) reel.likedBy.push(user.id);
      if (!liked) reel.likedBy = reel.likedBy.filter(id => id !== user.id);
      reel.likeCount = reel.likedBy.length;
      store.write('reels', reels);
      return json(res, { reels: reels.map(r => publicReel(r, user)) }, 200, noStore);
    },
    'GET /api/reel-comments': (req, res) => {
      const url = new URL(req.url, 'http://localhost');
      const reelId = url.searchParams.get('reelId');
      if (!reelId) return json(res, { error: 'Reel not found.' }, 404, noStore);
      const comments = store.read('reelComments').filter(c => c.reelId === reelId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return json(res, { comments }, 200, noStore);
    },
    'POST /api/reel-comments': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to comment.' }, 401, noStore);
      const body = await readBody(req);
      const url = new URL(req.url, 'http://localhost');
      const reelId = url.searchParams.get('reelId');
      if (!reelId) return json(res, { error: 'Reel not found.' }, 404, noStore);
      if (!body || typeof body.text !== 'string' || !body.text.trim() || body.text.trim().length > 500) {
        return json(res, { error: 'Comments must be 1 to 500 characters.' }, 400, noStore);
      }
      const comment = { id: crypto.randomUUID(), reelId, text: body.text.trim(), author: { id: user.id, displayName: user.name || 'WTM member' }, createdAt: new Date().toISOString() };
      const comments = store.read('reelComments');
      store.write('reelComments', [...comments, comment]);
      return json(res, { ok: true }, 201, noStore);
    },
  };
}
module.exports = { createRoutes };
