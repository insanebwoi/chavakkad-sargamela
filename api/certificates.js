// /api/certificates — the certificate register (see _lib/store.js for where it is kept).
//
//   GET    ?verify=<number>   is this a real certificate? the winner's details and the design (public)
//   GET                       every certificate                                         (passcode)
//   POST   { people: [{ name, item, position, grade, madrasa, no?, id?, createdAt? }] }     saves them (passcode)
//   PUT    { no, name, item, position, grade, madrasa }   corrects one, keeping its number (passcode)
//   DELETE { no }             removes one made by mistake                                (passcode)
//
// The admin panel numbers certificates itself, because it also works without internet, and gives each an id.
// Each number is claimed with SET … NX, so none is given twice: one that is taken by another certificate gets a new
// number, and one that is taken by the same id was sent before and is simply answered again.
import { redis, json, handle, checkPasscode, allowTry, countWrong, HttpError, KEY, readSettings } from './_lib/store.js';
import { clean, person, newNumber, isNumber } from '../public/js/rules.js';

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
    const [nos] = await redis([['ZRANGE', 'sg:index', '0', '-1']]);
    const records = [];
    for (let i = 0; i < nos.length; i += 500) {
      const [vals] = await redis([['MGET', ...nos.slice(i, i + 500).map(KEY)]]);
      for (const v of vals) if (v) records.push(JSON.parse(v));
    }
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
    return json({ records: made.sort((a, b) => a.i - b.i).map((m) => m.rec) }, 201);
  });
}

export function PUT(req) {
  return handle(async () => {
    await checkPasscode(req);
    const body = await req.json().catch(() => null);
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
