// WTM Owner Dashboard — app owner-only analytics and community oversight.
// Access is gated server-side: only the app owner (first account created)
// can access these endpoints. Mount with ...owner.createRoutes({ json, readBody }).
const store = require('./store');
const auth = require('./auth');

const noStore = { 'Cache-Control': 'no-store' };

function createRoutes({ json, readBody }) {
  return {
    'GET /api/owner/stats': (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in first.' }, 401, noStore);
      if (!isOwner(user.id)) return json(res, { error: 'Owner dashboard is restricted to the app owner.' }, 403, noStore);
      const users = store.read('users');
      const profiles = store.read('profiles');
      const items = store.read('items');
      const circles = store.read('community') || { circles: [], memberships: [], posts: [] };
      const stories = store.read('stories');
      const reels = store.read('reels');
      const conversations = store.read('conversations');
      const messages = store.read('messages');
      const opportunities = store.read('opportunities');
      return json(res, {
        stats: [
          { label: 'Total members', value: String(users.length) },
          { label: 'Profiles completed', value: String(profiles.length) },
          { label: 'Flow updates', value: String(items.length) },
          { label: 'Public circles', value: String(circles.circles.length) },
          { label: 'Stories (active)', value: String(stories.filter(s => s.expiresAt > Date.now()).length) },
          { label: 'Reels', value: String(reels.length) },
          { label: 'Direct messages', value: String(messages.length) },
          { label: 'Conversations', value: String(conversations.length) },
          { label: 'Collaboration requests', value: String(opportunities.length) },
        ],
      }, 200, noStore);
    },
    'GET /api/owner/circles': (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in first.' }, 401, noStore);
      if (!isOwner(user.id)) return json(res, { error: 'Owner dashboard is restricted to the app owner.' }, 403, noStore);
      const data = store.read('community') || { circles: [], memberships: [], posts: [] };
      const circles = data.circles.map(c => ({ id: c.id, name: c.name, memberCount: data.memberships.filter(m => m.circleId === c.id).length }));
      return json(res, { circles }, 200, noStore);
    },
    'GET /api/owner/posts': (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in first.' }, 401, noStore);
      if (!isOwner(user.id)) return json(res, { error: 'Owner dashboard is restricted to the app owner.' }, 403, noStore);
      const data = store.read('community') || { circles: [], memberships: [], posts: [] };
      const profiles = store.read('profiles');
      const posts = data.posts.map(p => {
        const circle = data.circles.find(c => c.id === p.circleId);
        const author = profiles.find(pr => pr.userId === p.authorId);
        return { id: p.id, text: p.text, author: author?.displayName || 'Unknown', circle: circle?.name || 'Unknown' };
      });
      return json(res, { posts }, 200, noStore);
    },
  };
}

function isOwner(userId) {
  const users = store.read('users');
  if (!users.length) return false;
  // The first account ever created is the app owner.
  return users[0].id === userId;
}
module.exports = { createRoutes };
