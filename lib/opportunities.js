// Mount with ...opportunities.createRoutes({ json, readBody }).
// Listings are member-posted collaboration requests, not verified jobs.
const crypto = require('crypto');
const store = require('./store');
const auth = require('./auth');

const noStore = { 'Cache-Control': 'no-store' };
const publicOpportunity = ({ id, title, details, location, createdAt, author }) => ({ id, title, details, location, createdAt, author });
const cleanName = (value) => typeof value === 'string' ? value.trim().replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[removed]').slice(0, 80) : '';

function createRoutes({ json, readBody }) {
  return {
    'GET /api/opportunities': (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to view collaboration requests.' }, 401, noStore);
      const opportunities = store.read('opportunities').slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(publicOpportunity);
      return json(res, { opportunities }, 200, noStore);
    },
    'POST /api/opportunities': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to publish a collaboration request.' }, 401, noStore);
      const body = await readBody(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) return json(res, { error: 'Enter a title, details and general location.' }, 400, noStore);
      const fields = [['title', 'Title', 100], ['details', 'Details', 2000], ['location', 'General location', 100]];
      for (const [key, label, max] of fields) {
        if (typeof body[key] !== 'string' || !body[key].trim() || body[key].trim().length > max) {
          return json(res, { error: `${label} must be 1 to ${max} characters.` }, 400, noStore);
        }
      }
      const profile = store.read('profiles').find((item) => item.userId === user.id);
      const opportunity = {
        id: crypto.randomUUID(), title: body.title.trim(), details: body.details.trim(), location: body.location.trim(),
        createdAt: new Date().toISOString(), author: { id: user.id, displayName: cleanName(profile?.displayName) || cleanName(user.name) || 'WTM member' },
      };
      store.write('opportunities', [...store.read('opportunities'), opportunity]);
      return json(res, { opportunity: publicOpportunity(opportunity) }, 201, noStore);
    },
  };
}
module.exports = { createRoutes };
