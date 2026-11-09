// WTM News — self-feeding global news board.
// Aggregates from RSS feeds and news APIs across local + international sources.
// No single network controls what's important — it's a wide-open feed.
const https = require('https');
const http = require('http');
const store = require('./store');

const noStore = { 'Cache-Control': 'no-store' };

// Worldwide news sources, no one network owns the importance.
const NEWS_SOURCES = [
  { name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', region: 'international' },
  { name: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', region: 'international' },
  { name: 'Reuters World', url: 'https://www.reuters.com/world/feed', region: 'international' },
  { name: 'CNN World', url: 'https://rss.cnn.com/rss/cnn_world.rss', region: 'international' },
  { name: 'The Guardian World', url: 'https://www.theguardian.com/world/rss', region: 'international' },
  { name: 'Nigeria News', url: 'https://thenationonlineng.net/feed', region: 'local' },
  { name: 'Punch Nigeria', url: 'https://punchng.com/feed', region: 'local' },
  { name: 'Vanguard Nigeria', url: 'https://www.vanguardngr.com/feed', region: 'local' },
];

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http;
    const req = lib.get(url, { headers: { 'User-Agent': 'WTM-News/1.0' } }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(10000, () => { req.destroy(); reject(new Error('timeout')); });
  });
}

function parseRss(xml) {
  const items = [];
  const itemRe = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = itemRe.exec(xml))) {
    const block = m[1];
    const title = (block.match(/<title>([\s\S]*?)<\/title>/) || ['', ''])[1].replace(/<!\[CDATA\[|]]>/g, '').trim();
    const link = (block.match(/<link>([\s\S]*?)<\/link>/) || ['', ''])[1].trim();
    const desc = (block.match(/<description>([\s\S]*?)<\/description>/) || ['', ''])[1].replace(/<!\[CDATA\[|]]>/g, '').trim();
    const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || ['', ''])[1].trim();
    if (title) items.push({ title, link, description: desc, pubDate });
  }
  return items;
}

async function fetchSource(source) {
  try {
    const xml = await fetchUrl(source.url);
    return parseRss(xml).map(i => ({
      title: i.title,
      url: i.link,
      summary: i.description || '',
      source: source.name,
      region: source.region,
      publishedAt: i.pubDate || new Date().toISOString(),
      id: `${source.name}:${i.link || i.title}`,
    }));
  } catch (e) {
    console.error(`news: ${source.name} fetch failed:`, e.message);
    return [];
  }
}

function createRoutes({ json, readBody }) {
  return {
    // Self-refreshing global news board: local + international, all networks equal.
    'GET /api/news': async (req, res) => {
      const feed = store.read('newsFeed') || [];
      const { region, q } = new URL(req.url, 'http://localhost').searchParams;
      let filtered = feed;
      if (region && region !== 'all') filtered = filtered.filter(n => n.region === region);
      if (q) {
        const s = q.toLowerCase();
        filtered = filtered.filter(n => n.title.toLowerCase().includes(s) || n.summary.toLowerCase().includes(s));
      }
      return json(res, { news: filtered.slice(0, 50), count: filtered.length }, 200, noStore);
    },

    // One-click refresh pulls fresh stories from every source.
    'POST /api/news/refresh': async (req, res) => {
      const batches = await Promise.all(NEWS_SOURCES.map(fetchSource));
      const all = batches.flat();
      const seen = new Set();
      const unique = all.filter(n => {
        if (seen.has(n.id)) return false;
        seen.add(n.id);
        return true;
      }).sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
      store.write('newsFeed', unique);
      return json(res, { refreshed: true, count: unique.length }, 200, noStore);
    },

    // Bookmark a story for later reading.
    'POST /api/news/bookmark': async (req, res) => {
      const body = await readBody(req);
      if (!body || !body.id || !body.title || !body.url) {
        return json(res, { error: 'Missing story details.' }, 400, noStore);
      }
      const bookmarks = store.read('newsBookmarks');
      store.write('newsBookmarks', [...bookmarks.filter(b => b.id !== body.id), body]);
      return json(res, { ok: true }, 201, noStore);
    },

    'GET /api/news/bookmarks': (req, res) => {
      const bookmarks = store.read('newsBookmarks') || [];
      return json(res, { bookmarks }, 200, noStore);
    },

    'DELETE /api/news/bookmarks/:id': async (req, res) => {
      const { id } = await readBody(req).catch(() => ({}));
      const bookmarks = store.read('newsBookmarks');
      store.write('newsBookmarks', bookmarks.filter(b => b.id !== id));
      return json(res, { ok: true }, 200, noStore);
    },
  };
}

module.exports = { createRoutes };