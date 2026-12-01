/* NetLens Playground: mock API + offline cache.
 *
 * Answers <scope>/api/* with JSON so the playground's own fetch/XHR calls
 * have something real to hit. NetLens wraps the page's fetch and XHR, so
 * every call the page makes is captured even though this worker answers it.
 * Nothing leaves the browser.
 */
'use strict';

const CACHE = 'netlens-playground-v1';
const STATE_CACHE = 'netlens-playground-state';
const SCOPE = new URL(self.registration.scope).pathname; // "/" or "/repo-name/"
const API = SCOPE + 'api/';

const SHELL = [
  '', 'index.html', 'welcome/', 'welcome/index.html', 'privacy/', 'privacy/index.html',
  'uninstall/', 'uninstall/index.html', '404.html',
  'assets/style.css', 'assets/site.js', 'assets/welcome.js',
  'assets/icon.svg', 'assets/icon-128.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL.map((p) => SCOPE + p)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== CACHE && key !== STATE_CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

/* ------------------------------------------------------------ state */
// Mock API switches survive the worker being stopped, so they live in a cache entry.
const STATE_KEY = API + '__state';
let state = null;

async function loadState() {
  if (state) return state;
  try {
    const res = await (await caches.open(STATE_CACHE)).match(STATE_KEY);
    state = res ? await res.json() : null;
  } catch { state = null; }
  state = Object.assign({ breakUsers: false, latency: true }, state || {});
  return state;
}

async function saveState() {
  const c = await caches.open(STATE_CACHE);
  await c.put(STATE_KEY, new Response(JSON.stringify(state), { headers: { 'content-type': 'application/json' } }));
}

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  event.waitUntil((async () => {
    await loadState();
    if (msg.type === 'set-state') {
      Object.assign(state, msg.patch || {});
      await saveState();
    }
    if (msg.type === 'set-state' || msg.type === 'get-state') {
      event.source && event.source.postMessage({ type: 'state', state });
    }
  })());
});

/* ------------------------------------------------------------- data */
const img = (id) => API + 'img/' + id + '.svg';

const PRODUCTS = [
  { id: 'p-101', sku: 'NL-AUR-14', name: 'Aurora 14 Laptop', price: 1299, currency: 'USD', releasedAt: '2026-09-21', stock: 14, rating: 4.6, image: img('p-101') },
  { id: 'p-204', sku: 'NL-HAL-NC', name: 'Halo Noise-Cancelling Headphones', price: 349, currency: 'USD', releasedAt: '2026-03-02', stock: 52, rating: 4.4, image: img('p-204') },
  { id: 'p-318', sku: 'NL-KEY-75', name: 'Keystone 75% Keyboard', price: 189, currency: 'USD', releasedAt: '2025-11-14', stock: 0, rating: 4.8, image: img('p-318') },
  { id: 'p-402', sku: 'NL-ORB-27', name: 'Orbit 27" 4K Monitor', price: 649, currency: 'USD', releasedAt: '2026-06-30', stock: 7, rating: 4.3, image: img('p-402') },
  { id: 'p-517', sku: 'NL-DOK-11', name: 'Dockside USB-C Hub', price: 79.5, currency: 'USD', releasedAt: '2026-01-08', stock: 120, rating: 4.1, image: img('p-517') },
  { id: 'p-623', sku: 'NL-CAM-4K', name: 'Lumen 4K Webcam', price: 129, currency: 'USD', releasedAt: '2026-08-05', stock: 33, rating: 4.0, image: img('p-623') },
];

const USERS = [
  { id: 'u-1042', name: 'Sam Rivera', email: 'sam@example.com', role: 'customer', joined: '2025-02-11' },
  { id: 'u-1043', name: 'Priya Nair', email: 'priya@example.com', role: 'admin', joined: '2024-07-30' },
  { id: 'u-1044', name: 'Tomás Ortega', email: 'tomas@example.com', role: 'customer', joined: '2026-04-19' },
];

const ORDERS = [
  { id: 'o-9001', userId: 'u-1042', items: [{ productId: 'p-204', qty: 1 }], total: 349, status: 'shipped' },
  { id: 'o-9002', userId: 'u-1044', items: [{ productId: 'p-517', qty: 2 }], total: 159, status: 'processing' },
];

// Values for the Decode chapter. All three decode to JSON with NetLens's auto-detect.
const ACCOUNT = {
  user: 'u-1042',
  // Base64 of {"id":"u-1042","email":"sam@example.com","plan":"free","country":"BD"}
  profile: 'eyJpZCI6InUtMTA0MiIsImVtYWlsIjoic2FtQGV4YW1wbGUuY29tIiwicGxhbiI6ImZyZWUiLCJjb3VudHJ5IjoiQkQifQ==',
  // Demo JWT. The signature is a placeholder; it signs nothing.
  token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1LTEwNDIiLCJuYW1lIjoiU2FtIFJpdmVyYSIsInJvbGUiOiJjdXN0b21lciIsImlhdCI6MTc5NjAwMDAwMCwiZXhwIjoxODI3NTM2MDAwfQ.cGxheWdyb3VuZC1kZW1vLXNpZ25hdHVyZS1ub3Qtc2V',
  // LZString (compressToEncodedURIComponent) of the saved preferences
  prefs: 'N4IgLgFgpgtlIC4QBMCGAnA1iANCAxgK7rpQB2+AnoiAKoDKAIriKfuWADaUBqAllADuUZIgDaIAA4BaAIwAGWSxkAmeQBZl0gMyyAHCAC6eAGadUAcwDOiUACMoYVAGFo+TAHtCYRGHSEoAF9AoA',
};

/* ----------------------------------------------------------- helpers */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => Math.round(a + Math.random() * (b - a));

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    statusText: STATUS_TEXT[status] || '',
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-served-by': 'netlens-playground-sw',
      ...extra,
    },
  });
}
const STATUS_TEXT = { 200: 'OK', 201: 'Created', 400: 'Bad Request', 401: 'Unauthorized', 404: 'Not Found', 405: 'Method Not Allowed', 500: 'Internal Server Error', 503: 'Service Unavailable' };

async function readJson(request) {
  try { return JSON.parse(await request.text() || 'null'); } catch { return undefined; }
}

function productSvg(id) {
  const i = PRODUCTS.findIndex((p) => p.id === id);
  const hue = [235, 160, 35, 280, 200, 340][i < 0 ? 0 : i];
  const shapes = [
    '<rect x="44" y="58" width="112" height="70" rx="6"/><rect x="30" y="132" width="140" height="8" rx="4"/>',
    '<path d="M60 120V96a40 40 0 0 1 80 0v24" fill="none" stroke-width="10"/><rect x="48" y="112" width="24" height="36" rx="8"/><rect x="128" y="112" width="24" height="36" rx="8"/>',
    '<rect x="30" y="78" width="140" height="56" rx="8"/><g fill="var(--k)"><rect x="42" y="90" width="14" height="12" rx="2"/><rect x="62" y="90" width="14" height="12" rx="2"/><rect x="82" y="90" width="14" height="12" rx="2"/><rect x="102" y="90" width="14" height="12" rx="2"/><rect x="122" y="90" width="14" height="12" rx="2"/><rect x="142" y="90" width="14" height="12" rx="2"/><rect x="56" y="110" width="88" height="12" rx="2"/></g>',
    '<rect x="36" y="50" width="128" height="80" rx="6"/><rect x="94" y="130" width="12" height="16"/><rect x="72" y="146" width="56" height="6" rx="3"/>',
    '<rect x="58" y="84" width="84" height="32" rx="10"/><circle cx="76" cy="100" r="4" fill="var(--k)"/><circle cx="92" cy="100" r="4" fill="var(--k)"/><circle cx="108" cy="100" r="4" fill="var(--k)"/><circle cx="124" cy="100" r="4" fill="var(--k)"/>',
    '<circle cx="100" cy="92" r="34"/><circle cx="100" cy="92" r="14" fill="var(--k)"/><rect x="80" y="130" width="40" height="10" rx="5"/>',
  ][i < 0 ? 0 : i];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 180" style="--k:hsl(${hue} 40% 18%)">
<rect width="200" height="180" fill="hsl(${hue} 35% 14%)"/>
<g fill="hsl(${hue} 70% 68%)" stroke="hsl(${hue} 70% 68%)">${shapes}</g></svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'max-age=3600' } });
}

// A tiny GraphQL-ish resolver: enough for the playground's own queries.
function graphql(body) {
  if (!body || typeof body.query !== 'string') {
    return json({ errors: [{ message: 'POST a JSON body with a "query" string.' }] }, 400);
  }
  const q = body.query;
  const vars = body.variables || {};
  const data = {};
  if (/^\s*mutation\b/.test(q)) {
    if (/addToCart/.test(q)) {
      const p = PRODUCTS.find((x) => x.id === vars.productId) || PRODUCTS[0];
      data.addToCart = { cartId: 'c-77', items: [{ productId: p.id, qty: vars.qty || 1 }], subtotal: p.price * (vars.qty || 1) };
    } else {
      return json({ errors: [{ message: 'Unknown mutation' }] }, 200);
    }
  } else {
    if (/\bproducts\b/.test(q)) data.products = PRODUCTS.map(({ id, name, price }) => ({ id, name, price }));
    if (/\bproduct\s*\(/.test(q)) data.product = PRODUCTS.find((x) => x.id === vars.id) || null;
    if (/\bviewer\b/.test(q)) data.viewer = { id: USERS[0].id, name: USERS[0].name };
    if (!Object.keys(data).length) return json({ errors: [{ message: 'Query asked for no known fields (try products, product(id:), viewer).' }] }, 200);
  }
  return json({ data });
}

function sseResponse() {
  const enc = new TextEncoder();
  const prices = [1299, 1289, 1279, 1299, 1249];
  let n = 0;
  let timer;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(enc.encode('retry: 60000\n\n'));
      timer = setInterval(() => {
        if (n >= prices.length) {
          controller.enqueue(enc.encode('event: done\ndata: {"reason":"demo finished"}\n\n'));
          clearInterval(timer);
          controller.close();
          return;
        }
        const payload = { productId: 'p-101', price: prices[n], at: new Date().toISOString() };
        controller.enqueue(enc.encode(`id: ${n + 1}\nevent: price\ndata: ${JSON.stringify(payload)}\n\n`));
        n++;
      }, 700);
    },
    cancel() { clearInterval(timer); },
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
}

/* ------------------------------------------------------------ router */
async function route(request, path) {
  const method = request.method.toUpperCase();
  const s = await loadState();
  const seg = path.split('/').filter(Boolean); // e.g. ["products", "p-101"]

  if (seg[0] === 'img' && seg[1]) return { res: productSvg(seg[1].replace(/\.svg$/, '')), fast: true };
  if (seg[0] === 'stream' && method === 'GET') return { res: sseResponse(), fast: true };
  if (seg[0] === 'offline') return { res: Response.error(), delay: [150, 300] };

  if (seg[0] === 'config' && method === 'GET') {
    return { res: json({ app: 'netlens-playground', apiVersion: '2026-11', features: { graphql: true, sockets: true }, servedAt: new Date().toISOString() }), delay: [80, 200] };
  }

  if (seg[0] === 'products' && method === 'GET') {
    if (seg[1] === 'featured') return { res: json({ featured: PRODUCTS.slice(0, 3) }), delay: [200, 500] };
    if (seg[1]) {
      const p = PRODUCTS.find((x) => x.id === seg[1]);
      return { res: p ? json(p) : json({ error: 'not_found', message: `No product ${seg[1]}` }, 404), delay: [150, 400] };
    }
    return { res: json({ items: PRODUCTS, total: PRODUCTS.length, page: 1 }), delay: [250, 650] };
  }

  if (seg[0] === 'users' && method === 'GET') {
    if (s.breakUsers) return { res: json({ error: 'internal', message: 'users-db: connection pool exhausted (playground switch is on)' }, 500), delay: [300, 900] };
    if (seg[1]) {
      const u = USERS.find((x) => x.id === seg[1]);
      return { res: u ? json(u) : json({ error: 'not_found' }, 404), delay: [150, 350] };
    }
    return { res: json({ items: USERS, total: USERS.length }), delay: [200, 600] };
  }

  if (seg[0] === 'orders') {
    if (method === 'GET') return { res: json({ items: ORDERS }), delay: [200, 500] };
    if (method === 'POST') {
      const auth = request.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) {
        return { res: json({ error: 'unauthorized', message: 'Send the session token in an Authorization header.' }, 401), delay: [150, 250] };
      }
      const body = await readJson(request);
      if (!body || !Array.isArray(body.items) || !body.items.length) {
        return { res: json({ error: 'bad_request', message: 'Body needs an "items" array.' }, 400), delay: [150, 250] };
      }
      const lines = body.items.map((it) => {
        const p = PRODUCTS.find((x) => x.id === it.productId);
        const qty = Math.max(1, Number(it.qty) || 1);
        return { productId: it.productId, name: p ? p.name : null, qty, unitPrice: p ? p.price : null, lineTotal: p ? +(p.price * qty).toFixed(2) : null };
      });
      const unknown = lines.filter((l) => l.name === null).map((l) => l.productId);
      if (unknown.length) return { res: json({ error: 'unknown_product', productIds: unknown }, 400), delay: [150, 300] };
      const total = +lines.reduce((a, l) => a + l.lineTotal, 0).toFixed(2);
      return {
        res: json({ id: 'o-' + rand(9100, 9999), status: 'pending', coupon: body.coupon || null, items: lines, total, createdAt: new Date().toISOString() }, 201),
        delay: [300, 800],
      };
    }
    return { res: json({ error: 'method_not_allowed' }, 405), delay: [100, 200] };
  }

  if (seg[0] === 'graphql') {
    if (method !== 'POST') return { res: json({ errors: [{ message: 'Use POST.' }] }, 405), delay: [100, 200] };
    return { res: graphql(await readJson(request)), delay: [200, 600] };
  }

  if (seg[0] === 'account' && method === 'GET') return { res: json(ACCOUNT), delay: [150, 400] };

  if (seg[0] === 'reports' && seg[1] === 'daily') {
    return { res: json({ error: 'internal', message: 'report generator timed out' }, 500), delay: [500, 900] };
  }

  if (seg[0] === 'echo') {
    const body = method === 'GET' ? null : await request.text();
    return { res: json({ method, path: '/' + path, received: body }), delay: [150, 300] };
  }

  return { res: json({ error: 'not_found', message: `No mock route for ${method} /api/${path}` }, 404), delay: [150, 300] };
}

async function handleApi(event, url) {
  const request = event.request;
  const path = url.pathname.slice(API.length);
  const { res, delay, fast } = await route(request.clone(), path);
  const s = await loadState();
  if (!fast) await sleep(s.latency && delay ? rand(delay[0], delay[1]) : rand(5, 30));

  // Tell the page what the mock server saw, so lessons can tick themselves off
  // (e.g. a replayed POST from the NetLens panel arrives here like any other call).
  if (event.clientId && !fast) {
    self.clients.get(event.clientId).then((c) => c && c.postMessage({
      type: 'api-hit', method: request.method, path: '/' + path + url.search, status: res.type === 'error' ? 0 : res.status,
    })).catch(() => {});
  }
  return res;
}

/* ------------------------------------------------------------- fetch */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith(API)) {
    event.respondWith(handleApi(event, url));
    return;
  }
  if (event.request.method !== 'GET') return;

  if (event.request.mode === 'navigate') {
    event.respondWith(navigate(event.request, url));
    return;
  }
  event.respondWith(staleWhileRevalidate(event));
});

async function navigate(request, url) {
  try {
    const res = await fetch(request);
    if (res.ok) {
      const c = await caches.open(CACHE);
      c.put(url.pathname, res.clone()).catch(() => {});
    }
    return res;
  } catch {
    const c = await caches.open(CACHE);
    const candidates = [url.pathname, url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname + '/'];
    for (const p of candidates) {
      const hit = await c.match(p, { ignoreSearch: true });
      if (hit) return hit;
    }
    return (await c.match(SCOPE + '404.html')) || new Response('Offline', { status: 503 });
  }
}

async function staleWhileRevalidate(event) {
  const c = await caches.open(CACHE);
  const cached = await c.match(event.request, { ignoreSearch: true });
  const network = fetch(event.request).then((res) => {
    if (res.ok) c.put(event.request, res.clone()).catch(() => {});
    return res;
  }).catch(() => null);
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  return (await network) || new Response('', { status: 504 });
}
