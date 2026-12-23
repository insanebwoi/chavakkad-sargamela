// /api/certificates — the certificate register (see _lib/store.js for where it is kept).
//
//   GET    ?verify=<number>   is this a real certificate? the winner's details and the design (public)
//   GET                       every certificate                                         (passcode)
//   POST   { people: [{ name, item, position, grade, madrasa }] }   numbers and saves them (passcode)
//   PUT    { no, name, item, position, grade, madrasa }   corrects one, keeping its number (passcode)
//   DELETE { no }             removes one made by mistake                                (passcode)
//
// Numbers look like CKD/29/583027: the item's code, then six random digits, so nobody can work out
// another child's number from their own. Each is claimed with SET … NX, so none is given twice.
import { redis, json, handle, checkPasscode, allowTry, countWrong, HttpError, KEY, clean, readSettings } from './_lib/store.js';
import { SARGAMELA } from '../public/js/events.js';

const PREFIX = 'CKD';
const ITEMS = new Set(SARGAMELA.events.map((e) => e[0]));

function person(p, where) {
  const r = {
    name: clean(p?.name, 120),
    item: clean(p?.item, 2),
    position: clean(p?.position, 1),
    grade: clean(p?.grade, 1).toUpperCase(),
    madrasa: clean(p?.madrasa, 140),
  };
  const bad = (m) => new HttpError(400, `${where}${m}`);
  if (!r.name) throw bad('the name is missing.');
  if (!ITEMS.has(r.item)) throw bad('choose the item from the list.');
  if (!['', '1', '2', '3'].includes(r.position)) throw bad('the position must be first, second or third.');
  if (!['', 'A', 'B', 'C'].includes(r.grade)) throw bad('the grade must be A, B or C.');
  if (!r.position && !r.grade) throw bad('give a position or a grade.');
  if (!r.madrasa) throw bad('the madrasa is missing.');
  return r;
}
function digits() {
  return String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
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
      const { batch, ...cert } = JSON.parse(raw);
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
    if (!Array.isArray(body?.people) || !body.people.length) throw new HttpError(400, 'No winners to save.');
    if (body.people.length > 1000) throw new HttpError(400, 'Up to 1000 winners at a time.');
    const people = body.people.map((p, i) => person(p, `Winner ${i + 1}: `));

    const now = Date.now();
    const createdAt = new Date(now).toISOString();
    const batch = 'B' + now.toString(36).toUpperCase();
    const made = [];
    let todo = people.map((p, i) => ({ p, i }));
    // claim numbers; a rare clash just tries again with new digits
    for (let round = 0; todo.length && round < 8; round++) {
      const tries = todo.map((t) => ({ ...t, rec: { no: `${PREFIX}/${t.p.item}/${digits()}`, ...t.p, createdAt, batch } }));
      const res = await redis(tries.map((t) => ['SET', KEY(t.rec.no), JSON.stringify(t.rec), 'NX']));
      const ok = tries.filter((_, k) => res[k] === 'OK');
      if (ok.length) await redis([['ZADD', 'sg:index', ...ok.flatMap((t) => [String(now + t.i / 10000), t.rec.no])]]);
      made.push(...ok);
      todo = tries.filter((_, k) => res[k] !== 'OK');
    }
    if (todo.length) throw new HttpError(500, `Could not find free numbers for ${todo.length} winners. Try again.`);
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
