// WTM Flow API. Mount with social.createRoutes({ json, readBody }) in the
// server's routes table (after replacing the old GET/POST /api/items entries).
// All engagement routes use an itemId query parameter, encoded with
// encodeURIComponent. Responses never include an account email.
const crypto = require('crypto');
const store = require('./store');
const auth = require('./auth');

function publicAuthor(user) {
  const profile = store.read('profiles').find((entry) => entry.userId === user.id);
  const name = (typeof profile?.displayName === 'string' && profile.displayName.trim()) ||
    (typeof user.name === 'string' && user.name.trim()) || 'WTM member';
  // Account names are user supplied and may themselves be an email address.
  return { id: user.id, displayName: /[^\s@]+@[^\s@]+\.[^\s@]+/.test(name) ? 'WTM member' : name.slice(0, 80) };
}

function validatedPhoto(photo) {
  if (photo === undefined || photo === null) return undefined;
  if (typeof photo !== 'string' || photo.length > 2 * 1024 * 1024 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)) {
    throw Object.assign(new Error('Choose a JPEG photo under 1.5 MB.'), { status: 400 });
  }
  const encoded = photo.slice('data:image/jpeg;base64,'.length);
  const bytes = Buffer.from(encoded, 'base64');
  if (encoded.length % 4 !== 0 || bytes.toString('base64') !== encoded || bytes.length > 1500 * 1024 || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff || bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    throw Object.assign(new Error('Choose a valid JPEG photo under 1.5 MB.'), { status: 400 });
  }
  return photo;
}

function createRoutes({ json, readBody }) {
  const noStore = { 'Cache-Control': 'no-store' };
  const currentItem = (req) => {
    const id = new URL(req.url, 'http://localhost').searchParams.get('itemId');
    return id && store.read('items').find((item) => item.id === id);
  };
  const engagement = (itemId, user) => {
    const likes = store.read('itemLikes').filter((like) => like.itemId === itemId);
    const comments = store.read('itemComments').filter((comment) => comment.itemId === itemId)
      .map(({ id, text, author, createdAt }) => ({ id, text, author, createdAt }));
    return { likeCount: likes.length, liked: !!user && likes.some((like) => like.userId === user.id), comments };
  };
  return {
    'GET /api/items': (req, res) => json(res, store.read('items'), 200, noStore),
    'POST /api/items': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to share an update.' }, 401, noStore);
      const body = await readBody(req);
      if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.text !== 'string' || !body.text.trim()) return json(res, { error: 'Write something first.' }, 400, noStore);
      if (body.text.trim().length > 500) return json(res, { error: 'Updates can be up to 500 characters.' }, 400, noStore);
      const photo = validatedPhoto(body.photo);
      const item = { id: crypto.randomUUID(), text: body.text.trim(), ...(photo ? { photo } : {}), author: publicAuthor(user), createdAt: new Date().toISOString() };
      store.write('items', [item, ...store.read('items')]);
      return json(res, item, 201, noStore);
    },
    'GET /api/item-engagement': (req, res) => {
      const item = currentItem(req);
      if (!item) return json(res, { error: 'Update not found.' }, 404, noStore);
      return json(res, engagement(item.id, auth.userFor(req)), 200, noStore);
    },
    // Set the desired state rather than toggle: duplicate retries are safe.
    'PUT /api/item-like': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to like updates.' }, 401, noStore);
      const item = currentItem(req);
      if (!item) return json(res, { error: 'Update not found.' }, 404, noStore);
      const body = await readBody(req);
      if (!body || typeof body.liked !== 'boolean') return json(res, { error: 'Choose a valid like state.' }, 400, noStore);
      const likes = store.read('itemLikes').filter((like) => !(like.itemId === item.id && like.userId === user.id));
      if (body.liked) likes.push({ itemId: item.id, userId: user.id });
      store.write('itemLikes', likes);
      return json(res, engagement(item.id, user), 200, noStore);
    },
    'POST /api/item-comments': async (req, res) => {
      const user = auth.userFor(req);
      if (!user) return json(res, { error: 'Sign in to comment.' }, 401, noStore);
      const item = currentItem(req);
      if (!item) return json(res, { error: 'Update not found.' }, 404, noStore);
      const body = await readBody(req);
      if (!body || typeof body.text !== 'string' || !body.text.trim() || body.text.trim().length > 500) return json(res, { error: 'Comments must be 1 to 500 characters.' }, 400, noStore);
      const comment = { id: crypto.randomUUID(), itemId: item.id, text: body.text.trim(), author: publicAuthor(user), createdAt: new Date().toISOString() };
      store.write('itemComments', [...store.read('itemComments'), comment]);
      return json(res, engagement(item.id, user), 201, noStore);
    },
  };
}

module.exports = { createRoutes };
