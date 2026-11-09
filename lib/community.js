// Public WTM Circles. Mount with ...community.createRoutes({ json, readBody })
// in server.js's routes table. Public reads are intentional; all writes derive
// identity from the session, and joining is required before posting.
const crypto = require('crypto');
const store = require('./store');
const auth = require('./auth');

function publicAuthor(user) {
  const profile = store.read('profiles').find(p => p.userId === user.id);
  const name = (typeof profile?.displayName === 'string' && profile.displayName.trim()) ||
    (typeof user.name === 'string' && user.name.trim()) || 'WTM member';
  return { id: user.id, displayName: /[^\s@]+@[^\s@]+\.[^\s@]+/.test(name) ? 'WTM member' : name.slice(0, 80) };
}

function createRoutes({ json, readBody }) {
  const noStore = { 'Cache-Control': 'no-store' };
  const send = (res, data, status = 200) => json(res, data, status, noStore);
  const state = () => store.read('community', { circles: [], memberships: [], posts: [] });
  const circleId = req => new URL(req.url, 'http://localhost').searchParams.get('circleId');
  const findCircle = (data, req) => data.circles.find(c => c.id === circleId(req));
  const present = (circle, data, user) => ({ ...circle,
    memberCount: data.memberships.filter(m => m.circleId === circle.id).length,
    joined: !!user && data.memberships.some(m => m.circleId === circle.id && m.userId === user.id),
  });
  return {
    'GET /api/circles': (req, res) => {
      const data = state(); const user = auth.userFor(req);
      return send(res, { circles: data.circles.map(c => present(c, data, user)) });
    },
    'POST /api/circles': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return send(res, { error: 'Sign in to create a circle.' }, 401);
      const body = await readBody(req);
      if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80 || typeof body.description !== 'string' || !body.description.trim() || body.description.trim().length > 500) {
        return send(res, { error: 'Enter a circle name (1–80 characters) and description (1–500 characters).' }, 400);
      }
      const data = state();
      const circle = { id: crypto.randomUUID(), name: body.name.trim(), description: body.description.trim(), creator: publicAuthor(user), createdAt: new Date().toISOString(), visibility: 'public' };
      data.circles.unshift(circle);
      data.memberships.push({ circleId: circle.id, userId: user.id });
      store.write('community', data);
      return send(res, { circle: present(circle, data, user) }, 201);
    },
    'GET /api/circle': (req, res) => {
      const data = state(); const circle = findCircle(data, req);
      if (!circle) return send(res, { error: 'Circle not found.' }, 404);
      const user = auth.userFor(req);
      return send(res, { circle: present(circle, data, user), posts: data.posts.filter(p => p.circleId === circle.id) });
    },
    // Set membership rather than toggle, so repeated requests are safe.
    'PUT /api/circle-membership': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return send(res, { error: 'Sign in to join or leave a circle.' }, 401);
      const body = await readBody(req);
      if (!body || typeof body.joined !== 'boolean') return send(res, { error: 'Choose a valid membership state.' }, 400);
      const data = state(); const circle = findCircle(data, req);
      if (!circle) return send(res, { error: 'Circle not found.' }, 404);
      data.memberships = data.memberships.filter(m => !(m.circleId === circle.id && m.userId === user.id));
      if (body.joined) data.memberships.push({ circleId: circle.id, userId: user.id });
      store.write('community', data);
      return send(res, { circle: present(circle, data, user) });
    },
    'POST /api/circle-posts': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return send(res, { error: 'Sign in to post in a circle.' }, 401);
      const body = await readBody(req);
      if (!body || typeof body.text !== 'string' || !body.text.trim() || body.text.trim().length > 1000) return send(res, { error: 'Write a post of 1–1,000 characters.' }, 400);
      const data = state(); const circle = findCircle(data, req);
      if (!circle) return send(res, { error: 'Circle not found.' }, 404);
      if (!data.memberships.some(m => m.circleId === circle.id && m.userId === user.id)) return send(res, { error: 'Join this circle before posting.' }, 403);
      const post = { id: crypto.randomUUID(), circleId: circle.id, text: body.text.trim(), author: publicAuthor(user), createdAt: new Date().toISOString() };
      data.posts.unshift(post); store.write('community', data);
      return send(res, { post }, 201);
    },
  };
}
module.exports = { createRoutes };
