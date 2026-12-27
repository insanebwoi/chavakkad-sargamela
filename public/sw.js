// Opens the site without internet. Only the admin panel starts it, so it runs on the team's devices, not on those of
// parents. With internet everything still comes from the site; the copies are used when there is no connection.
// npm test checks that FILES has every file of the site and that TOOLS are the addresses in js/photo.js.
const FILES = [
  '/', '/admin', '/frame', '/poster', '/results',
  '/css/admin.css', '/css/base.css', '/css/public.css',
  '/js/admin-posters.js', '/js/admin-results.js', '/js/admin.js', '/js/cert-pdf.js', '/js/cert-render.js', '/js/events.js', '/js/frame.js', '/js/import-list.js', '/js/ink.js', '/js/madrasas.js',
  '/js/nav.js', '/js/offline.js', '/js/photo.js', '/js/poster-render.js', '/js/poster.js', '/js/public.js', '/js/result-render.js', '/js/results.js', '/js/rules.js',
  '/assets/fonts/anek-sc-latin.woff2', '/assets/fonts/anek-sc-ml.woff2', '/assets/fonts/dhikk-extrablack.woff2', '/assets/fonts/montserrat-extrabold.woff2', '/assets/fonts/montserrat-medium.woff2', '/assets/fonts/poppins-bold.woff2',
  '/assets/fonts/poppins-extrabold.woff2', '/assets/fonts/poppins-medium.woff2', '/assets/fonts/poppins-regular.woff2', '/assets/fonts/poppins-semibold.woff2',
  '/assets/img/favicon.svg', '/assets/img/initials.svg', '/assets/img/logos.webp', '/assets/img/block-1.webp', '/assets/img/block-2.webp', '/assets/img/block-3.webp', '/assets/img/tower-1.webp', '/assets/img/tower-2.webp', '/assets/img/tower-3.webp', '/assets/img/tiles-300dpi.jpg', '/assets/img/tiles-preview.webp', '/assets/img/tiles.svg', '/assets/img/title.webp',
];
// for photos on posters: removing the background, and opening iPhone photos
const TOOLS = [
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.js',
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.wasm',
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
  'https://cdn.jsdelivr.net/npm/heic-to@1.1.13/+esm',
];
const SITE = 'sargamela-site';
const KIT = 'sargamela-tools';

/** Gets every file, and only when all have come replaces the copies, so old and new files are never mixed. */
async function keepSite() {
  const got = await Promise.all(
    FILES.map(async (f) => {
      const r = await fetch(f, { cache: 'no-cache' });
      if (!r.ok || r.redirected) throw new Error(`${f}: ${r.status}`);
      return [f, new Response(await r.blob(), { headers: { 'Content-Type': r.headers.get('Content-Type') } })]; // read to the end, or the open downloads would block the others
    }),
  );
  const c = await caches.open(SITE);
  await Promise.all(got.map(([f, r]) => c.put(f, r)));
  for (const k of await c.keys()) if (!FILES.includes(new URL(k.url).pathname)) await c.delete(k);
}
async function keepTools() {
  const c = await caches.open(KIT);
  for (const t of TOOLS) if (!(await c.match(t))) await c.add(t);
}

self.addEventListener('install', (e) => e.waitUntil(keepSite().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => {
  // the panel is told once everything there is to get has come
  if (e.data === 'refresh') e.waitUntil(Promise.allSettled([keepSite(), keepTools()]).then(() => e.ports[0]?.postMessage('done')));
});

async function answer(request, path) {
  const copy = () => caches.open(SITE).then((c) => c.match(path));
  const net = fetch(request);
  net.catch(() => {});
  const slow = new Promise((ok) => setTimeout(ok, 5000)).then(copy);
  try {
    // a connection that hangs counts as none, if there is a copy
    const r = await Promise.race([net, slow.then((c) => c || net)]);
    return r.status >= 500 ? (await copy()) || r : r;
  } catch (e) {
    const c = await copy();
    if (c) return c;
    throw e;
  }
}
self.addEventListener('fetch', (e) => {
  const { method, url } = e.request;
  if (method !== 'GET') return;
  const u = new URL(url);
  if (u.origin === location.origin) {
    if (!u.pathname.startsWith('/api/')) e.respondWith(answer(e.request, u.pathname.replace(/\.html$/, '').replace(/^\/index$/, '/')));
  } else if (TOOLS.includes(url)) e.respondWith(caches.open(KIT).then(async (c) => (await c.match(url)) || fetch(e.request)));
});
