// Runs the whole site on your own computer: npm run dev → http://localhost:4180
// The admin passcode here is "sargamela-dev" unless ADMIN_PASSCODE is set. Data is kept in .data/store.json.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const PORT = +process.env.PORT || 4180;
const headers = Object.fromEntries(
  JSON.parse(await fs.readFile(new URL('../vercel.json', import.meta.url), 'utf8')).headers[0].headers.map((h) => [h.key, h.value]),
);
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', webp: 'image/webp', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2' };
const api = {
  '/api/certificates': await import('../api/certificates.js'),
  '/api/settings': await import('../api/settings.js'),
  '/api/results': await import('../api/results.js'),
};

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (url.pathname.startsWith('/api/')) {
      const fn = api[url.pathname]?.[req.method];
      if (!fn) return res.writeHead(404).end('Not found');
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const r = await fn(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    let file = path.join(ROOT, path.normalize(decodeURIComponent(url.pathname)));
    if (!file.startsWith(ROOT)) return res.writeHead(403).end();
    if (file.endsWith('/')) file += 'index.html';
    else if (!path.extname(file)) file += '.html';
    try {
      const data = await fs.readFile(file);
      res.writeHead(200, { ...headers, 'Content-Type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    }
  })
  .listen(PORT, '127.0.0.1', () => console.log(`Site   http://localhost:${PORT}\nAdmin  http://localhost:${PORT}/admin`));
