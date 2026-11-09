// Private one-to-one messaging. Mount with ...messages.createRoutes({ json, readBody }).
// Only members of a conversation may read or send in it. Discovery uses profiles
// whose owners have opted into nearby discovery; no location data is returned.
const crypto = require('crypto');
const store = require('./store');
const auth = require('./auth');

const noStore = { 'Cache-Control': 'no-store' };
const safeText = (value, fallback = '') => {
  const text = typeof value === 'string' ? value.trim() : '';
  // Profile fields are user-entered: do not disclose email addresses here.
  return text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[removed]').slice(0, 100) || fallback;
};
const person = (profile) => ({ id: profile.userId, displayName: safeText(profile.displayName, 'WTM member'), profession: safeText(profile.profession) });
const findProfile = (id) => store.read('profiles').find((p) => p.userId === id);
const peerFor = (thread, userId) => {
  const peerId = thread.participants.find((id) => id !== userId);
  const profile = findProfile(peerId);
  return profile ? person(profile) : { id: peerId, displayName: 'WTM member', profession: '' };
};
const authorizedThread = (req, userId) => {
  const id = new URL(req.url, 'http://localhost').searchParams.get('conversationId');
  if (!id) return null;
  return store.read('conversations').find((c) => c.id === id && Array.isArray(c.participants) && c.participants.includes(userId)) || null;
};
const publicMessage = ({ id, senderId, text, createdAt }) => ({ id, senderId, text, createdAt });
const summary = (thread, userId) => ({ id: thread.id, person: peerFor(thread, userId), updatedAt: thread.updatedAt });

function createRoutes({ json, readBody }) {
  return {
    'GET /api/message-recipients': (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to use messages.' }, 401, noStore);
      const profiles = store.read('profiles')
        .filter((p) => p.userId !== user.id && p.proximityOptIn === true)
        .map(person)
        .sort((a, b) => a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id));
      return json(res, { profiles }, 200, noStore);
    },
    'GET /api/conversations': (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to use messages.' }, 401, noStore);
      const conversations = store.read('conversations')
        .filter((c) => Array.isArray(c.participants) && c.participants.includes(user.id))
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
        .map((c) => summary(c, user.id));
      return json(res, { conversations }, 200, noStore);
    },
    'POST /api/conversations': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to use messages.' }, 401, noStore);
      const body = await readBody(req);
      const recipientId = body && typeof body.recipientId === 'string' ? body.recipientId : '';
      if (!recipientId || recipientId === user.id || recipientId.length > 100) return json(res, { error: 'Choose another member.' }, 400, noStore);
      const profile = findProfile(recipientId);
      if (!profile || profile.proximityOptIn !== true) return json(res, { error: 'This member is not available for new conversations.' }, 404, noStore);
      const conversations = store.read('conversations');
      let thread = conversations.find((c) => Array.isArray(c.participants) && c.participants.length === 2 && c.participants.includes(user.id) && c.participants.includes(recipientId));
      if (!thread) {
        thread = { id: crypto.randomUUID(), participants: [user.id, recipientId], updatedAt: new Date().toISOString() };
        store.write('conversations', [...conversations, thread]);
      }
      return json(res, { conversation: summary(thread, user.id) }, 200, noStore);
    },
    'GET /api/messages': (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to use messages.' }, 401, noStore);
      const thread = authorizedThread(req, user.id);
      if (!thread) return json(res, { error: 'Conversation not found.' }, 404, noStore);
      const messages = store.read('messages').filter((m) => m.conversationId === thread.id).map(publicMessage);
      return json(res, { conversation: summary(thread, user.id), messages }, 200, noStore);
    },
    'POST /api/messages': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to use messages.' }, 401, noStore);
      const body = await readBody(req);
      // Authorization is checked after the asynchronous body read and before writing.
      const thread = authorizedThread(req, user.id);
      if (!thread) return json(res, { error: 'Conversation not found.' }, 404, noStore);
      if (!body || typeof body.text !== 'string' || !body.text.trim() || body.text.trim().length > 2000) return json(res, { error: 'Messages must be 1 to 2,000 characters.' }, 400, noStore);
      const message = { id: crypto.randomUUID(), conversationId: thread.id, senderId: user.id, text: body.text.trim(), createdAt: new Date().toISOString() };
      store.write('messages', [...store.read('messages'), message]);
      const conversations = store.read('conversations');
      store.write('conversations', conversations.map((c) => c.id === thread.id ? { ...c, updatedAt: message.createdAt } : c));
      return json(res, { message: publicMessage(message) }, 201, noStore);
    },
  };
}

module.exports = { createRoutes };
