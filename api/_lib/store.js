// Where the certificates are kept, plus the small helpers both API files share.
//
// On Vercel: an Upstash Redis database added from the project's Storage tab. Connecting it sets
// KV_REST_API_URL and KV_REST_API_TOKEN. It is reached over its REST API, so there is no package.
// On your own computer: a file, .data/store.json, so nothing is lost between restarts.
//
// Keys
//   sg:no:<number>   one certificate as JSON { no, name, item, position, grade, madrasa, createdAt, batch, id, si }
//   sg:index         sorted set of every number, scored by when it was made
//   sg:si            hash: SI number (1, 2, 3 …) → the certificate it was given to; kept when that one is deleted
//   sg:settings      JSON { complex, footer, lang, date, venue, frame, madrasas }
//   sg:img           hash: sig1 | sig2 | seal → picture as a PNG data URL
//   sg:results       hash: item → JSON { show, showPhoto, photo }: what the public may see of it
//   sg:photo:<item>  its event photo as JSON { v, data: a JPEG data URL }
//   sg:try:<what>:<ip>  wrong tries, forgotten after ten minutes
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Refused } from '../../public/js/rules.js';

const env = process.env;
const URL_ = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const TOKEN = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
const ON_VERCEL = !!env.VERCEL;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Run Redis commands in one round trip; returns each command's result. */
export async function redis(cmds) {
  if (!URL_ || !TOKEN) {
    if (ON_VERCEL) throw new HttpError(503, 'The database is not connected. In Vercel: Storage → Create → Upstash for Redis → connect it to this project, then redeploy.');
    return local(cmds);
  }
  const res = await fetch(`${URL_.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!res.ok) throw new HttpError(502, `Database error (${res.status}).`);
  return (await res.json()).map((o) => {
    if (o.error) throw new HttpError(502, `Database error: ${o.error}`);
    return o.result;
  });
}

/* ── the stand-in for your own computer ── */
const FILE = env.SG_DATA || fileURLToPath(new URL('../../.data/store.json', import.meta.url));
let db;
function local(cmds) {
  if (!db) {
    try {
      db = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    } catch {
      db = { str: {}, zset: {}, hash: {} };
    }
  }
  const tries = (globalThis.__sgTries ||= new Map());
  let changed = false;
  const out = cmds.map(([op, key, ...a]) => {
    if (key.startsWith('sg:try:')) {
      const t = tries.get(key);
      const live = t && t.until > Date.now() ? t : null;
      if (op === 'GET') return live ? String(live.n) : null;
      if (op === 'INCR') {
        const next = live || { n: 0, until: Infinity };
        next.n++;
        tries.set(key, next);
        return next.n;
      }
      if (op === 'EXPIRE') {
        if (live && live.until === Infinity) live.until = Date.now() + a[0] * 1000;
        return 1;
      }
    }
    switch (op) {
      case 'SET':
        if (a.includes('NX') && key in db.str) return null;
        if (a.includes('XX') && !(key in db.str)) return null;
        db.str[key] = a[0];
        changed = true;
        return 'OK';
      case 'GET':
        return db.str[key] ?? null;
      case 'MGET':
        return [key, ...a].map((k) => db.str[k] ?? null);
      case 'DEL': {
        const had = key in db.str || key in db.hash;
        delete db.str[key];
        delete db.hash[key];
        changed = true;
        return had ? 1 : 0;
      }
      case 'ZADD': {
        const z = (db.zset[key] ||= {});
        for (let i = 0; i < a.length; i += 2) z[a[i + 1]] = +a[i];
        changed = true;
        return a.length / 2;
      }
      case 'ZREM':
        for (const m of a) delete db.zset[key]?.[m];
        changed = true;
        return 1;
      case 'ZRANGE':
        return Object.entries(db.zset[key] || {}).sort((x, y) => x[1] - y[1]).map(([m]) => m);
      case 'HSET': {
        const h = (db.hash[key] ||= {});
        for (let i = 0; i < a.length; i += 2) h[a[i]] = a[i + 1];
        changed = true;
        return a.length / 2;
      }
      case 'HSETNX': {
        const h = (db.hash[key] ||= {});
        if (a[0] in h) return 0;
        h[a[0]] = a[1];
        changed = true;
        return 1;
      }
      case 'HDEL':
        for (const f of a) delete db.hash[key]?.[f];
        changed = true;
        return 1;
      case 'HGET':
        return db.hash[key]?.[a[0]] ?? null;
      case 'HGETALL':
        return Object.entries(db.hash[key] || {}).flat();
      default:
        throw new Error('local store: ' + op);
    }
  });
  if (changed) {
    fs.mkdirSync(FILE.replace(/[^/]+$/, ''), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(db));
  }
  return out;
}

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export async function handle(fn) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Refused) return json({ error: e.message }, 400);
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Something went wrong on the server.' }, 500);
  }
}

/* ── wrong tries: slows down anyone guessing passcodes or certificate numbers ── */
const ip = (req) => (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
const tryKey = (req, what) => `sg:try:${what}:${ip(req)}`;
export async function allowTry(req, what, max) {
  const [n] = await redis([['GET', tryKey(req, what)]]);
  if (+n >= max) throw new HttpError(429, 'Too many wrong tries. Please wait ten minutes and try again.');
}
export async function countWrong(req, what) {
  const [n] = await redis([['INCR', tryKey(req, what)]]);
  if (n === 1) await redis([['EXPIRE', tryKey(req, what), 600]]);
}

/** The team passcode (ADMIN_PASSCODE in Vercel's environment variables), sent as X-Passcode. */
export async function checkPasscode(req) {
  const want = env.ADMIN_PASSCODE || (ON_VERCEL ? '' : 'sargamela-dev');
  if (!want) throw new HttpError(503, 'Set ADMIN_PASSCODE in the Vercel project’s environment variables, then redeploy.');
  await allowTry(req, 'pass', 15);
  let got = req.headers.get('x-passcode') || '';
  try {
    got = decodeURIComponent(got);
  } catch {}
  let diff = got.length ^ want.length; // compared in constant time
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (got.charCodeAt(i) || 0);
  if (diff) {
    await countWrong(req, 'pass');
    throw new HttpError(401, 'That passcode is not right.');
  }
}

export const KEY = (no) => `sg:no:${no}`;
export const pairs = (flat) => {
  const o = {};
  for (let i = 0; i < (flat || []).length; i += 2) o[flat[i]] = flat[i + 1];
  return o;
};

/* ── settings ── */
// Each madrasa is "English name | Malayalam name"; the Malayalam part may be left out.
export const DEFAULTS = {
  complex: 'KNM ചാവക്കാട് കോംപ്ലക്സ്',
  name1: 'Muhammedali Thachampara', // Convener
  name2: 'Abdul Latheef', // Chairman
  footer: 'Chavakkad Madrasa Complex',
  lang: 'en',
  date: '', // YYYY-MM-DD, on the posters
  frame: false, // whether the public photo frame is open
  venue: '', // one or two short lines, on the posters
  madrasas: ['Al-Furqan Salafi Madrasa, Thirunallur | അൽ ഫുർഖാൻ സലഫി മദ്റസ, തിരുനല്ലൂർ', 'Salafiyya, Thiruvatra | സലഫിയ്യ, തിരുവത്ര', 'Chettuva | ചേറ്റുവ', 'Al-Madrasathul Islahiya, Anjangadi | അൽ മദ്റസത്തുൽ ഇസ്ലാഹിയ, അഞ്ചങ്ങാടി'],
};
// The website's lasting address, for the links to certificates: Vercel gives the main domain even when the admin
// panel is opened on a temporary one. Empty on your own computer, and then the page uses the address it is open on.
const site = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/+$/, '');
export async function readSettings() {
  const [raw, img] = await redis([['GET', 'sg:settings'], ['HGETALL', 'sg:img']]);
  const pics = pairs(img);
  return { ...DEFAULTS, ...(raw ? JSON.parse(raw) : {}), sig1: pics.sig1 || null, sig2: pics.sig2 || null, seal: pics.seal || null, site: site() };
}
