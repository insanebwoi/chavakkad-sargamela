// /api/certificates — the certificate register (see _lib/store.js for where it is kept).
//
//   GET    ?verify=<number>   is this a real certificate? the winner's details and the design (public)
//   GET                       every certificate                                         (passcode)
//   POST   { people: [{ name, item, position, grade, madrasa, no?, id?, createdAt?, si? }] }     saves them (passcode)
//   PUT    { no, name, item, position, grade, madrasa }   corrects one, keeping its number (passcode)
//   PUT    { order: [number, …] }   gives every certificate its SI number again, 1, 2, 3 … in this order (passcode)
//   DELETE { no }             removes one made by mistake                                (passcode)
//
// The admin panel numbers certificates itself, because it also works without internet, and gives each an id.
// Each number is claimed with SET … NX, so none is given twice: one that is taken by another certificate gets a new
// number, and one that is taken by the same id was sent before and is simply answered again.
//
// The SI number (1, 2, 3 …) is given only here, so that two devices never give the same one. It then stays with its
// certificate: deleting another one changes nothing, and its number is not used again.
import { redis, json, handle, checkPasscode, allowTry, countWrong, HttpError, KEY, readSettings } from './_lib/store.js';
import { clean, person, newNumber, isNumber } from '../public/js/rules.js';

const SI = 'sg:si';
/** Gives an SI number to each of these saved certificates that has none; `wanted` (number → SI) is from a backup, used where it is free. */
async function giveSI(records, wanted = new Map()) {
  let todo = records.filter((r) => !r.si);
  if (!todo.length) return;
  const [flat] = await redis([['HGETALL', SI]]);
  const given = new Map();
  for (let i = 0; i < (flat || []).length; i += 2) given.set(+flat[i], flat[i + 1]);
  for (let round = 0; todo.length && round < 40; round++) {
    const mine = new Map();
    for (const r of todo) {
      const n = wanted.get(r.no);
      if (n && (given.get(n) ?? r.no) === r.no) given.set(n, r.no), mine.set(r, n);
    }
    let last = [...given.keys()].reduce((a, b) => Math.max(a, b), 0);
    for (const r of todo) if (!mine.has(r)) given.set(++last, r.no), mine.set(r, last);
    const claimed = [...mine];
    const res = await redis(claimed.map(([r, n]) => ['HSETNX', SI, String(n), r.no]));
    const lost = claimed.filter((_, k) => !res[k]);
    // not new: given to this very certificate before, or just now to another one by someone else
    const now = lost.length ? await redis(lost.map(([, n]) => ['HGET', SI, String(n)])) : [];
    lost.forEach(([r, n], k) => now[k] !== r.no && (given.set(n, now[k]), mine.delete(r)));
    for (const [r, n] of mine) r.si = n;
    if (mine.size) await redis([...mine.keys()].map((r) => ['SET', KEY(r.no), JSON.stringify(r), 'XX']));
    todo = todo.filter((r) => !r.si);
  }
}
async function everyone() {
  const [nos] = await redis([['ZRANGE', 'sg:index', '0', '-1']]);
  const records = [];
  for (let i = 0; i < nos.length; i += 500) {
    const [vals] = await redis([['MGET', ...nos.slice(i, i + 500).map(KEY)]]);
    for (const v of vals) if (v) records.push(JSON.parse(v));
  }
  return records;
}

export function GET(req) {
  return handle(async () => {
    const verify = new URL(req.url).searchParams.get('verify');
    if (verify !== null) {
      await allowTry(req, 'verify', 40);
      const [raw] = await redis([['GET', KEY(clean(verify, 40).toUpperCase())]]);
      if (!raw) {
        await countWrong(req, 'verify');
        return json({ valid: false }, 404);
      }
      const { batch, id, ...cert } = JSON.parse(raw);
      return json({ valid: true, cert, design: await readSettings() });
    }
    await checkPasscode(req);
    const records = await everyone();
    await giveSI(records); // those saved before there were SI numbers
    return json({ records });
  });
}

export function POST(req) {
  return handle(async () => {
    await checkPasscode(req);
    const body = await req.json().catch(() => null);
    if (!Array.isArray(body?.people) || !body.people.length) throw new HttpError(400, 'No students to save.');
    if (body.people.length > 1000) throw new HttpError(400, 'Up to 1000 students at a time.');
    const people = body.people.map((p, i) => person(p, `Student ${i + 1}: `));

    const now = Date.now();
    const batch = 'B' + now.toString(36).toUpperCase();
    const made = [];
    let todo = people.map((p, i) => {
      const { no, id, createdAt } = body.people[i];
      const at = Math.min(Date.parse(createdAt) || now, now); // when it was made, perhaps without internet
      return { p, i, at, no: isNumber(no) ? no : '', id: clean(id, 60) };
    });
    // claim numbers; a rare clash just tries again with new digits
    for (let round = 0; todo.length && round < 40; round++) {
      const tries = todo.map((t) => {
        const no = t.no || newNumber();
        return { ...t, no, rec: { no, ...t.p, createdAt: new Date(t.at).toISOString(), batch, ...(t.id && { id: t.id }) } };
      });
      const res = await redis(tries.map((t) => ['SET', KEY(t.no), JSON.stringify(t.rec), 'NX']));
      const taken = tries.filter((_, k) => res[k] !== 'OK');
      const there = taken.length ? await redis(taken.map((t) => ['GET', KEY(t.no)])) : [];
      const again = new Map(taken.map((t, k) => [t, JSON.parse(there[k] || '{}')]).filter(([t, r]) => t.id && r.id === t.id));
      const ok = tries.filter((t, k) => res[k] === 'OK' || again.has(t)).map((t) => ({ ...t, rec: again.get(t) || t.rec }));
      if (ok.length) await redis([['ZADD', 'sg:index', ...ok.flatMap((t) => [String(t.at + t.i / 10000), t.no])]]);
      made.push(...ok);
      todo = taken.filter((t) => !again.has(t)).map((t) => ({ ...t, no: '' }));
    }
    if (todo.length) throw new HttpError(500, `Could not find free numbers for ${todo.length} students. Try again.`);
    made.sort((a, b) => a.i - b.i);
    const wish = (n) => Number.isInteger(n) && n > 0 && n < 100000;
    await giveSI(made.map((m) => m.rec), new Map(made.filter((m) => wish(body.people[m.i].si)).map((m) => [m.rec.no, body.people[m.i].si])));
    return json({ records: made.map((m) => m.rec) }, 201);
  });
}

export function PUT(req) {
  return handle(async () => {
    await checkPasscode(req);
    const body = await req.json().catch(() => null);
    if (Array.isArray(body?.order)) {
      const at = new Map(body.order.map((no, i) => [no, i]));
      const all = await everyone();
      const place = (r) => at.get(r.no) ?? Infinity; // one that was added elsewhere in the meantime goes last
      all.sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b))).forEach((r, i) => (r.si = i + 1));
      await redis([['DEL', SI], ...(all.length ? [['HSET', SI, ...all.flatMap((r) => [String(r.si), r.no])]] : [])]);
      for (let i = 0; i < all.length; i += 500) await redis(all.slice(i, i + 500).map((r) => ['SET', KEY(r.no), JSON.stringify(r), 'XX']));
      return json({ count: all.length });
    }
    const no = clean(body?.no, 40).toUpperCase();
    const [raw] = await redis([['GET', KEY(no)]]);
    if (!raw) throw new HttpError(404, `${no || 'That number'} is not in the register.`);
    const rec = { ...JSON.parse(raw), ...person(body, 'Not saved: ') };
    // XX: only if it still exists, so an edit can't bring back a certificate someone just removed
    const [ok] = await redis([['SET', KEY(no), JSON.stringify(rec), 'XX']]);
    if (!ok) throw new HttpError(404, `${no} was removed from the register.`);
    return json({ record: rec });
  });
}

export function DELETE(req) {
  return handle(async () => {
    await checkPasscode(req);
    const no = clean((await req.json().catch(() => null))?.no, 40).toUpperCase();
    if (!no) throw new HttpError(400, 'Send { no }.');
    const [n] = await redis([['DEL', KEY(no)], ['ZREM', 'sg:index', no]]);
    if (!n) throw new HttpError(404, `${no} is not in the register.`);
    return json({ deleted: no });
  });
}
