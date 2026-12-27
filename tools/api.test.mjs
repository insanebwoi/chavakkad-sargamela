// npm test: checks the API and the list import against a throwaway store.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.env.SG_DATA = path.join(os.tmpdir(), `sg-test-${process.pid}.json`);
process.env.ADMIN_PASSCODE = 'test-pass';
const certs = await import('../api/certificates.js');
const sets = await import('../api/settings.js');
const res = await import('../api/results.js');
const { listedName, madrasaName } = await import('../public/js/madrasas.js');
const { readList } = await import('../public/js/import-list.js');

const call = async (mod, method, { q = '', body, pass = 'test-pass', ip = '1.1.1.1' } = {}) => {
  const r = await mod[method](new Request('http://x/api' + q, { method, headers: { 'x-passcode': pass, 'x-real-ip': ip }, body: body && JSON.stringify(body) }));
  return [r.status, await r.json()];
};
const winner = { name: 'Test  Winner', item: '29', position: '1', grade: 'A', madrasa: 'Test Madrasa' };

test('save, look up, correct and delete a certificate', async () => {
  const [s, { records }] = await call(certs, 'POST', { body: { people: [winner, { ...winner, name: 'Two', position: '' }] } });
  assert.equal(s, 201);
  assert.match(records[0].no, /^KNM\/SM\/2026\/\d{4}$/);
  assert.equal(records[0].name, 'Test Winner');
  const q = '?verify=' + encodeURIComponent(records[0].no);
  let [vs, v] = await call(certs, 'GET', { q, pass: '' });
  assert.equal(vs, 200);
  assert.equal(v.cert.madrasa, 'Test Madrasa');
  assert.equal('batch' in v.cert, false);
  const [, put] = await call(certs, 'PUT', { body: { ...winner, no: records[0].no, name: 'Fixed' } });
  assert.equal(put.record.no, records[0].no);
  [, v] = await call(certs, 'GET', { q, pass: '' });
  assert.equal(v.cert.name, 'Fixed');
  assert.equal((await call(certs, 'GET'))[1].records.length, 2);
  assert.equal((await call(certs, 'DELETE', { body: { no: records[0].no } }))[0], 200);
  assert.equal((await call(certs, 'GET', { q, pass: '' }))[0], 404);
  assert.equal((await call(certs, 'PUT', { body: { ...winner, no: records[0].no } }))[0], 404);
});
test('nothing but looking up a number works without the passcode', async () => {
  for (const [m, method] of [[certs, 'GET'], [certs, 'POST'], [certs, 'PUT'], [certs, 'DELETE'], [sets, 'GET'], [sets, 'PUT'], [res, 'GET'], [res, 'PUT']])
    assert.equal((await call(m, method, { pass: 'no', ip: '2.2.2.2', body: method === 'GET' ? undefined : {} }))[0], 401, method);
});
test('guessing is slowed down, for that visitor only', async () => {
  for (let i = 0; i < 40; i++) assert.equal((await call(certs, 'GET', { q: '?verify=KNM/SM/2026/1', ip: '3.3.3.3' }))[0], 404);
  assert.equal((await call(certs, 'GET', { q: '?verify=KNM/SM/2026/1', ip: '3.3.3.3' }))[0], 429);
  for (let i = 0; i < 15; i++) await call(sets, 'GET', { pass: 'x', ip: '4.4.4.4' });
  assert.equal((await call(sets, 'GET', { ip: '4.4.4.4' }))[0], 429);
  assert.equal((await call(sets, 'GET'))[0], 200);
});
test('bad winners are refused', async () => {
  for (const bad of [{ name: ' ' }, { item: '99' }, { position: '4' }, { grade: 'Z' }, { position: '', grade: '' }, { madrasa: '' }])
    assert.equal((await call(certs, 'POST', { body: { people: [{ ...winner, ...bad }] } }))[0], 400, JSON.stringify(bad));
});
test('settings: pictures must be PNG data, null removes', async () => {
  assert.equal((await call(sets, 'PUT', { body: { seal: 'data:image/svg+xml;base64,AAAA' } }))[0], 400);
  assert.equal((await call(sets, 'PUT', { body: { seal: 'data:image/png;base64,AAAA', madrasas: ['A', ' A ', ''] } }))[1].seal, 'data:image/png;base64,AAAA');
  const [, s] = await call(sets, 'PUT', { body: { seal: null } });
  assert.deepEqual([s.seal, s.madrasas, s.complex], [null, ['A'], 'KNM ചാവക്കാട് കോംപ്ലക്സ്']);
});
test('the poster page gets names and dates, never signatures', async () => {
  await call(sets, 'PUT', { body: { sig1: 'data:image/png;base64,AAAA', date: '2026-12-27', venue: ' A \n\nB\nC' } });
  const [st, s] = await call(sets, 'GET', { q: '?public', pass: '' });
  assert.equal(st, 200);
  assert.deepEqual([s.date, s.venue, 'sig1' in s, 'seal' in s], ['2026-12-27', 'A\nB', false, false]);
  assert.equal((await call(sets, 'PUT', { body: { date: 'soon' } }))[0], 400);
});
test('the names under the signatures can be changed, and stay off the poster page', async () => {
  assert.equal((await call(sets, 'PUT', { body: { name2: ' A  B ' } }))[1].name2, 'A B');
  const [, open] = await call(sets, 'GET', { q: '?public', pass: '' });
  assert.equal('name1' in open || 'name2' in open, false);
});
test('links use the lasting address, which is never saved', async () => {
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'example.test';
  assert.equal((await call(sets, 'PUT', { body: { complex: 'C' } }))[1].site, 'https://example.test');
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  assert.equal((await call(sets, 'GET', {}))[1].site, '');
});
test('results are public only for the items that are allowed, and without certificate numbers', async () => {
  const seen = async (q = '') => (await call(res, 'GET', { q: '?public' + q, pass: '' }))[1].results;
  const put = async (body) => (await call(res, 'PUT', { body }))[1];
  await call(certs, 'POST', { body: { people: [{ ...winner, item: '08', name: 'Third', position: '3' }, { ...winner, item: '08', name: 'Graded', position: '' }, { ...winner, item: '09', name: 'Hidden' }] } });
  assert.deepEqual(await seen(), []);
  await put({ item: '08', show: true });
  assert.deepEqual(await seen(), [{ item: '08', winners: [{ name: 'Third', position: '3', grade: 'A', madrasa: 'Test Madrasa' }], photo: '' }]);
  await put({ item: '08', show: false });
  assert.deepEqual(await seen(), []);
  assert.equal((await call(res, 'PUT', { body: { item: '99', show: true } }))[0], 400);
});
test('an event photo is public only after that photo is allowed', async () => {
  const photo = { v: 'abc123', data: 'data:image/jpeg;base64,/9j/AAAA' };
  const get = () => res.GET(new Request('http://x/api/results?public&photo=10'));
  const put = async (body) => (await call(res, 'PUT', { body: { item: '10', ...body } }))[1];
  await call(certs, 'POST', { body: { people: [{ ...winner, item: '10' }] } });
  assert.equal((await put({ showPhoto: true })).showPhoto, false); // nothing to show yet
  assert.deepEqual(await put({ photo }), { item: '10', show: false, showPhoto: false, photo: 'abc123' });
  assert.equal((await get()).status, 404);
  assert.deepEqual((await call(res, 'GET', { q: '?photo=10' }))[1].photo, photo);
  assert.equal((await call(res, 'GET', { q: '?photo=10', pass: 'no', ip: '7.7.7.7' }))[0], 401);
  await put({ showPhoto: true });
  assert.equal((await get()).status, 404); // the result itself is not public
  await put({ show: true });
  const ok = await get();
  assert.deepEqual([ok.status, ok.headers.get('content-type')], [200, 'image/jpeg']);
  assert.equal((await put({ photo: { ...photo, v: 'def456' } })).showPhoto, false); // a new photo has to be allowed again
  assert.equal((await get()).status, 404);
  assert.equal((await put({ photo: null })).photo, '');
  assert.equal((await call(res, 'GET', { q: '?photo=10' }))[0], 404);
  for (const bad of [{ v: 'abc123', data: 'data:image/svg+xml;base64,AAAA' }, { v: '../x', data: photo.data }, 'x']) assert.equal((await call(res, 'PUT', { body: { item: '10', photo: bad } }))[0], 400);
});
test('madrasa names in either script are the same madrasa', () => {
  const list = ['Thiruvatra | തിരുവത്ര', 'Plain'];
  assert.equal(listedName(' thiruvatra', list), 'Thiruvatra');
  assert.equal(listedName('തിരുവത്ര', list), 'Thiruvatra');
  assert.equal(madrasaName('Thiruvatra', 'ml', list), 'തിരുവത്ര');
  assert.equal(madrasaName('Plain', 'ml', list), 'Plain');
  const full = ['Salafiyya, Thiruvatra | സലഫിയ്യ, തിരുവത്ര', 'One, Same', 'Two, Same'];
  assert.deepEqual([listedName('thiruvatra', full), listedName('തിരുവത്ര', full), listedName('Same', full)], ['Salafiyya, Thiruvatra', 'Salafiyya, Thiruvatra', 'Same']);
  assert.equal(madrasaName('Elsewhere', 'ml', list), 'Elsewhere');
});
test('lists pasted from Excel', () => {
  const [a, b, c, d, e] = readList('Name\tItem\tCategory\tPosition\tGrade\tMadrasa\nA\t8\t\t1st\ta\tM\nB\tഹിഫ്ള്\tജൂനിയർ\tരണ്ടാം\t\tM\nC\tHifz\t\tFirst\t\tM\nD\tHifz\tJunior\t5\t\t\nE\tപെന്\u200dസില്\u200d ഡ്രോയിങ്\tJunior\t\tB Grade\tM');
  assert.deepEqual([a.item, a.position, a.grade, a.error], ['08', '1', 'A', '']);
  assert.deepEqual([b.item, b.position, b.error], ['30', '2', '']);
  assert.match(c.error, /which category/);
  assert.match(d.error, /position.*madrasa/);
  assert.deepEqual([e.item, e.grade, e.error], ['31', 'B', '']);
  const [q] = readList('"Name, One",29,,First,A,"Madrasa, Place"');
  assert.deepEqual([q.name, q.madrasa, q.error], ['Name, One', 'Madrasa, Place', '']);
  const [h, sp] = readList('A,Hifz,Senior,1,,M\nB,Speech,Senior,1,,M');
  assert.equal(h.item, '42');
  assert.match(sp.error, /which item: Speech \(Malayalam\)/);
});
test('certificates numbered without internet: sent twice they are saved once, and a taken number is changed', async () => {
  const mine = { ...winner, name: 'Offline', no: 'KNM/SM/2026/1234', id: 'a1', createdAt: '2026-12-20T10:00:00.000Z' };
  const send = async (p) => (await call(certs, 'POST', { body: { people: [p] } }))[1].records[0];
  const one = await send(mine);
  assert.deepEqual([one.no, one.createdAt], [mine.no, mine.createdAt]);
  assert.equal((await send(mine)).no, mine.no);
  const other = await send({ ...mine, name: 'Other', id: 'b2' });
  assert.notEqual(other.no, mine.no);
  assert.match(other.no, /^KNM\/SM\/2026\/\d{4}$/);
  const all = (await call(certs, 'GET'))[1].records.filter((r) => r.id);
  assert.deepEqual(all.map((r) => r.name), ['Offline', 'Other']);
  assert.match((await send({ ...mine, no: 'CKD/29/123456', id: 'c3' })).no, /^KNM\/SM\/2026\/\d{4}$/); // one of the old style is replaced
  assert.equal('id' in (await call(certs, 'GET', { q: '?verify=' + mine.no, pass: '' }))[1].cert, false);
});
test('the site opens without internet: every file is kept, and the photo tools', async () => {
  const pub = new URL('../public/', import.meta.url);
  const sw = await fs.readFile(new URL('sw.js', pub), 'utf8');
  const list = (name) => [...sw.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
  const files = (await fs.readdir(pub, { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && !f.name.startsWith('.')).map((f) => '/' + path.relative(fileURLToPath(pub), path.join(f.parentPath, f.name)));
  assert.deepEqual(list('FILES'), files.filter((f) => f !== '/sw.js').map((f) => f.replace(/index\.html$|\.html$/, '')).sort());
  const photo = await fs.readFile(new URL('js/photo.js', pub), 'utf8');
  const engine = photo.match(/ENGINE = '([^']+)'/)[1];
  assert.deepEqual(list('TOOLS'), [engine + '/vision_bundle.mjs', engine + '/wasm/vision_wasm_internal.js', engine + '/wasm/vision_wasm_internal.wasm', photo.match(/MODEL = '([^']+)'/)[1], photo.match(/import\('([^']+)'\)/)[1]].sort());
});

test('the certificate has the chosen margin on the right of the paper, and is in the middle from top to bottom', async () => {
  const { buildPdf, PAGE, PAPER, a4 } = await import('../public/js/cert-pdf.js');
  const whole = { image: { kind: 'jpeg', data: new Uint8Array(1), pxW: 1, pxH: 1 }, x: 0, y: 0, w: PAGE.w, h: PAGE.h };
  for (const [paper, right] of [[undefined, 0], [PAPER.own, 0], [a4(3), 3], [a4(6), 6], [a4(10), 10]]) {
    const pdf = await (await buildPdf([[whole]], 'Test', paper)).text();
    const [, w, h] = pdf.match(/MediaBox \[0 0 (\S+) (\S+)\]/).map(Number);
    const [, iw, ih, x, y] = pdf.match(/q (\S+) 0 0 (\S+) (\S+) (\S+) cm/).map(Number);
    const size = paper || PAGE; // a downloaded certificate has no paper around it
    assert.ok(Math.abs(w - size.w) < 0.01 && Math.abs(h - size.h) < 0.01);
    assert.ok(Math.abs(w - iw - x - (right / 25.4) * 72) < 0.01, 'the margin on the right');
    assert.ok(Math.abs(y - (h - ih - y)) < 0.01, 'top and bottom are the same');
    assert.ok(x >= 0 && y >= 0);
  }
});

test('a certificate number is understood however it is typed', async () => {
  const { readNumber, newNumber, isNumber } = await import('../public/js/rules.js');
  for (const typed of ['KNM/SM/2026/5830', 'knm sm 2026 5830', ' KNM-SM-2026-5830 ', '2026/5830', '5830', 'KNMSM20265830']) assert.equal(readNumber(typed), 'KNM/SM/2026/5830');
  assert.equal(readNumber('2026'), 'KNM/SM/2026/2026');
  for (const typed of ['', '583', '58301', '0583', 'CKD/29/583027', 'KNM/SM/2025/5830', 'abcd']) assert.equal(readNumber(typed), '');
  for (let i = 0; i < 200; i++) assert.ok(isNumber(newNumber()));
});

test('SI numbers: one after the other, kept for good, and given again from 1 when asked', async () => {
  const add = async (...people) => (await call(certs, 'POST', { body: { people: people.map((p) => ({ ...winner, ...p })) } }))[1].records;
  const all = async () => (await call(certs, 'GET'))[1].records;
  const start = Math.max(...(await all()).map((r) => r.si));
  const [a, b] = await add({ name: 'A' }, { name: 'B' });
  assert.deepEqual([a.si, b.si], [start + 1, start + 2]);
  assert.equal((await call(certs, 'PUT', { body: { ...winner, no: a.no, name: 'A2', si: 999 } }))[1].record.si, a.si); // a correction keeps it
  await call(certs, 'DELETE', { body: { no: b.no } });
  const [c] = await add({ name: 'C' });
  assert.equal(c.si, start + 3); // the number of a deleted one is not used again
  const [d, e, f] = await add({ name: 'D', si: a.si }, { name: 'E', si: 500, no: 'KNM/SM/2026/7777', id: 'e' }, { name: 'F' }); // from a backup
  assert.deepEqual([e.si, d.si, f.si], [500, 501, 502]);
  assert.equal((await add({ name: 'E', si: 500, no: e.no, id: 'e' }))[0].si, 500); // sent twice
  const both = (await Promise.all([add({ name: 'G' }), add({ name: 'H' })])).flat();
  assert.deepEqual(both.map((r) => r.si).sort(), [503, 504]);
  assert.equal((await call(certs, 'GET', { q: '?verify=' + a.no, pass: '' }))[1].cert.si, a.si);
  const order = (await all()).map((r) => r.no).reverse();
  assert.deepEqual((await call(certs, 'PUT', { body: { order } }))[1], { count: order.length });
  const si = new Map((await all()).map((r) => [r.no, r.si]));
  assert.deepEqual(order.map((no) => si.get(no)), order.map((_, i) => i + 1));
  assert.equal((await add({ name: 'I' }))[0].si, order.length + 1);
  assert.equal((await call(certs, 'PUT', { body: { order }, pass: 'no', ip: '7.7.7.7' }))[0], 401);
});
test('certificates saved before there were SI numbers get one when the panel is opened', async () => {
  const file = JSON.parse(await fs.readFile(process.env.SG_DATA, 'utf8'));
  assert.ok(Object.keys(file.hash['sg:si']).length);
  const old = path.join(os.tmpdir(), `sg-test-old-${process.pid}.json`);
  for (const [k, v] of Object.entries(file.str)) if (k.startsWith('sg:no:')) { const { si, ...r } = JSON.parse(v); file.str[k] = JSON.stringify(r); }
  delete file.hash['sg:si'];
  await fs.writeFile(old, JSON.stringify(file));
  const { execFileSync } = await import('node:child_process');
  const code = `const c = await import('./api/certificates.js'); const g = async () => (await (await c.GET(new Request('http://x/api', { headers: { 'x-passcode': 'test-pass' } }))).json()).records.map((r) => r.si); console.log(JSON.stringify([await g(), await g()]))`;
  const [one, two] = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, SG_DATA: old } }));
  await fs.rm(old);
  assert.deepEqual(one, one.map((_, i) => i + 1));
  assert.deepEqual(two, one);
});
test('a thousand students at once all get their own number', async () => {
  const people = Array.from({ length: 1000 }, (_, i) => ({ ...winner, name: `Student ${i}` }));
  const [s, { records }] = await call(certs, 'POST', { body: { people } });
  assert.equal(s, 201);
  assert.equal(new Set(records.map((r) => r.no)).size, 1000);
});
