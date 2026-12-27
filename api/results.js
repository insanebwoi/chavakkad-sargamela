// /api/results — which results and event photos the public may see (see _lib/store.js for where they are kept).
//
//   GET ?public               the allowed items: winners with a position, never their certificate numbers (public)
//   GET ?public&photo=<item>  an allowed event photo, as a JPEG                                          (public)
//   GET                       how every item stands                                                      (passcode)
//   GET ?photo=<item>         any event photo, as { photo: { v, data } }                                 (passcode)
//   PUT { item, show?, showPhoto?, photo? }   see resultChange in public/js/rules.js                     (passcode)
import { redis, json, handle, checkPasscode, HttpError, KEY, pairs, readSettings } from './_lib/store.js';
import { clean, resultChange, resultAfter } from '../public/js/rules.js';

const PHOTO = (item) => `sg:photo:${item}`;
/** For the public: kept a moment by Vercel, so that many visitors at once do not all reach the database. */
const kept = (res, seconds) => (res.headers.set('Cache-Control', `public, max-age=0, s-maxage=${seconds}`), res);

async function readResults() {
  const [flat] = await redis([['HGETALL', 'sg:results']]);
  return Object.fromEntries(Object.entries(pairs(flat)).map(([item, v]) => [item, JSON.parse(v)]));
}
async function readPhoto(item) {
  const [raw] = await redis([['GET', PHOTO(item)]]);
  if (!raw) throw new HttpError(404, 'There is no photo for this item.');
  return JSON.parse(raw);
}

export function GET(req) {
  return handle(async () => {
    const q = new URL(req.url).searchParams;
    const item = clean(q.get('photo'), 2);
    if (!q.has('public')) {
      await checkPasscode(req);
      return json(q.has('photo') ? { photo: await readPhoto(item) } : { results: await readResults() });
    }
    const all = await readResults();
    if (q.has('photo')) {
      if (!all[item]?.show || !all[item].showPhoto) throw new HttpError(404, 'There is no photo for this item.');
      const { data } = await readPhoto(item);
      return kept(new Response(Buffer.from(data.split(',')[1], 'base64'), { headers: { 'Content-Type': 'image/jpeg' } }), 60);
    }
    const { complex, footer, date, venue, madrasas } = await readSettings();
    const winners = {};
    if (Object.values(all).some((r) => r.show)) {
      const [nos] = await redis([['ZRANGE', 'sg:index', '0', '-1']]);
      for (let i = 0; i < nos.length; i += 500) {
        const [vals] = await redis([['MGET', ...nos.slice(i, i + 500).map(KEY)]]);
        for (const v of vals) {
          const r = v && JSON.parse(v);
          if (r?.position && all[r.item]?.show) (winners[r.item] ||= []).push({ name: r.name, position: r.position, grade: r.grade, madrasa: r.madrasa });
        }
      }
    }
    const results = Object.entries(winners).map(([code, list]) => ({ item: code, winners: list, photo: all[code].showPhoto ? all[code].photo : '' }));
    return kept(json({ design: { complex, footer, date, venue, madrasas }, results }), 20);
  });
}

export function PUT(req) {
  return handle(async () => {
    await checkPasscode(req);
    const change = resultChange(await req.json().catch(() => null));
    const { item, photo } = change;
    const now = resultAfter((await readResults())[item], change);
    const save = ['HSET', 'sg:results', item, JSON.stringify(now)];
    // a photo is taken out of sight before it is changed, and only then replaced
    await redis(photo === undefined ? [save] : [save, photo ? ['SET', PHOTO(item), JSON.stringify(photo)] : ['DEL', PHOTO(item)]]);
    return json({ item, ...now });
  });
}
