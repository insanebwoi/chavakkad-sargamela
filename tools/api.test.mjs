// npm test: checks the API and the list import against a throwaway store.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
process.env.SG_DATA = path.join(os.tmpdir(), `sg-test-${process.pid}.json`);
process.env.ADMIN_PASSCODE = 'test-pass';
const certs = await import('../api/certificates.js');
const sets = await import('../api/settings.js');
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
  assert.match(records[0].no, /^CKD\/29\/\d{6}$/);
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
  for (const [m, method] of [[certs, 'GET'], [certs, 'POST'], [certs, 'PUT'], [certs, 'DELETE'], [sets, 'GET'], [sets, 'PUT']])
    assert.equal((await call(m, method, { pass: 'no', ip: '2.2.2.2', body: method === 'GET' ? undefined : {} }))[0], 401, method);
});
test('guessing is slowed down, for that visitor only', async () => {
  for (let i = 0; i < 40; i++) assert.equal((await call(certs, 'GET', { q: '?verify=CKD/29/1', ip: '3.3.3.3' }))[0], 404);
  assert.equal((await call(certs, 'GET', { q: '?verify=CKD/29/1', ip: '3.3.3.3' }))[0], 429);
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
test('the certificate design is one of the three', async () => {
  assert.equal((await call(sets, 'PUT', { body: { template: 'quilt' } }))[1].template, 'quilt');
  assert.equal((await call(sets, 'PUT', { body: { complex: 'C' } }))[1].template, 'quilt');
  assert.equal((await call(sets, 'PUT', { body: { template: 'other' } }))[1].template, 'tiles');
});
test('the names under the signatures can be changed, and stay off the poster page', async () => {
  assert.equal((await call(sets, 'PUT', { body: { name2: ' A  B ' } }))[1].name2, 'A B');
  const [, open] = await call(sets, 'GET', { q: '?public', pass: '' });
  assert.equal('name1' in open || 'name2' in open, false);
});
test('the QR code is hidden until it is switched on', async () => {
  assert.equal((await call(sets, 'GET'))[1].qr, false);
  assert.equal((await call(sets, 'PUT', { body: { qr: true } }))[1].qr, true);
  assert.equal((await call(sets, 'PUT', { body: { qr: false } }))[1].qr, false);
});
test('the QR code uses the lasting address, which is never saved', async () => {
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'example.test';
  assert.equal((await call(sets, 'PUT', { body: { complex: 'C' } }))[1].site, 'https://example.test');
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  assert.equal((await call(sets, 'GET', {}))[1].site, '');
});
test('madrasa names in either script are the same madrasa', () => {
  const list = ['Thiruvatra | തിരുവത്ര', 'Plain'];
  assert.equal(listedName(' thiruvatra', list), 'Thiruvatra');
  assert.equal(listedName('തിരുവത്ര', list), 'Thiruvatra');
  assert.equal(madrasaName('Thiruvatra', 'ml', list), 'തിരുവത്ര');
  assert.equal(madrasaName('Plain', 'ml', list), 'Plain');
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
