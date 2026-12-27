// Lets the admin panel work without internet. This browser keeps a copy of the register and the settings, and a queue of
// what was changed here. What the panel shows is always the copy with the queue on top; whenever there is a connection the
// queue is sent, in order, and the copy brought up to date.
//
// A change is one of
//   { add: [certificate, …] }   { edit: certificate }   { del: number }   { set: { some settings } }   { result: one item's change }
// Certificates get their number here, and an `id`, so that sending one twice (the answer got lost) still makes only one.
// The SI number (1, 2, 3 …) comes from the server, when the certificate is sent.

import { resultAfter } from './rules.js';

/* ── the store (IndexedDB): 'kept' has 'copy', 'lock' and 'photo:<item>', 'queue' the changes ── */
let db;
const open = () =>
  (db ||= new Promise((ok, no) => {
    const q = indexedDB.open('sargamela', 1);
    q.onupgradeneeded = () => (q.result.createObjectStore('kept'), q.result.createObjectStore('queue', { keyPath: 'n', autoIncrement: true }));
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(new Error('This browser does not allow the panel to keep anything. Use a normal window, not a private one.'));
  }));
/** Runs fn with both stores; everything in it is saved, or nothing. fn returns requests to read results from. */
async function tx(mode, fn) {
  const t = (await open()).transaction(['kept', 'queue'], mode);
  const got = fn(t.objectStore('kept'), t.objectStore('queue'));
  return new Promise((ok, no) => {
    t.oncomplete = () => ok(Array.isArray(got) ? got.map((q) => q.result) : got?.result);
    t.onerror = t.onabort = () => no(new Error('This device has no room to keep the change. Free some space and try again.'));
  });
}

function apply({ records, settings, results = {} }, change) {
  if (change.add) {
    const have = new Set(records.map((r) => r.no));
    records = [...records, ...change.add.filter((r) => !have.has(r.no))];
  }
  if (change.edit) records = records.map((r) => (r.no === change.edit.no ? { ...r, ...change.edit } : r));
  if (change.del) records = records.filter((r) => r.no !== change.del);
  if (change.set) settings = { ...settings, ...change.set };
  if (change.result) results = { ...results, [change.result.item]: resultAfter(results[change.result.item], change.result) };
  return { records, settings, results };
}
const size = (c) => c.add?.length || 1;
/** → { records, settings, results, waiting: how many changes are not sent yet }, or null if this browser has no copy. */
export async function read() {
  const [copy, queue] = await tx('readonly', (k, q) => [k.get('copy'), q.getAll()]);
  return copy ? { results: {}, ...queue.reduce(apply, copy), waiting: queue.reduce((n, c) => n + size(c), 0) } : null;
}
/** Keeps changes on this device. It has them for good once this returns. */
export const change = (...changes) =>
  tx('readwrite', (k, q) => {
    for (const c of changes) {
      q.add(c);
      const { item, photo } = c.result || {};
      if (photo) k.put(photo, 'photo:' + item);
      else if (photo === null) k.delete('photo:' + item);
    }
  });
/** The event photo of an item, as a data URL: from this device, or else from the server and then kept here. */
export async function photoOf(api, item, v) {
  const had = await tx('readonly', (k) => k.get('photo:' + item));
  if (had?.v === v) return had.data;
  const { photo } = await api('results?photo=' + item);
  await tx('readwrite', (k) => void k.put(photo, 'photo:' + item));
  return photo.data;
}

/* ── sending ── */
/** True for trouble that passes by itself or with the right passcode; the change then stays in the queue. */
const passes = (e) => !e.status || e.status >= 500 || [401, 403, 408, 429].includes(e.status);
let run = Promise.resolve();
/** One at a time, also when the panel is open in two tabs. */
const alone = (fn) => (navigator.locks ? navigator.locks.request('sargamela-send', fn) : (run = run.then(fn, fn)));

/**
 * Sends the queue; with `fresh`, also gets the latest from the server. api(path, method, body) throws Errors with a status.
 * → what the person should know: [text, …]. Throws when there is no connection; nothing is lost then.
 */
export const send = (api, { fresh = false } = {}) =>
  alone(async () => {
    const news = [];
    for (let next; (next = (await tx('readonly', (_, q) => q.getAll()))[0]); ) {
      const { n, ...c } = next;
      let done = c; // how the change looks on the server
      const moved = new Map();
      try {
        if (c.add) {
          const { records } = await api('certificates', 'POST', { people: c.add });
          records.forEach((r, i) => r.no !== c.add[i].no && moved.set(c.add[i].no, r.no));
          for (const [was, now] of moved) news.push(`The number ${was} was already taken. It is now ${now}.`);
          const other = records.filter((r, i) => c.add[i].si && r.si !== c.add[i].si).length;
          if (other) news.push(`${other} SI ${other === 1 ? 'number was' : 'numbers were'} already used here, so ${other === 1 ? 'it is' : 'they are'} different now.`);
          done = { add: records };
        } else if (c.edit) done = { edit: (await api('certificates', 'PUT', c.edit)).record };
        else if (c.del) await api('certificates', 'DELETE', { no: c.del });
        else if (c.set) done = { set: await api('settings', 'PUT', c.set) };
        else await api('results', 'PUT', c.result);
      } catch (e) {
        if (e.status !== 404 || c.add || c.set || c.result) {
          if (!passes(e)) e.stuck = true;
          throw e;
        }
        // someone removed this certificate on another device
        done = { del: c.del || c.edit.no };
        if (c.edit) news.push(`The certificate of ${c.edit.name} was deleted on another device, so the correction was not kept.`);
      }
      await tx('readwrite', (k, q) => {
        q.delete(n);
        const copy = k.get('copy');
        copy.onsuccess = () => copy.result && k.put(apply(copy.result, done), 'copy');
        if (!moved.size) return;
        const rest = q.openCursor();
        rest.onsuccess = () => {
          const at = rest.result;
          if (!at) return;
          const v = at.value;
          if (moved.has(v.del)) at.update({ ...v, del: moved.get(v.del) });
          if (moved.has(v.edit?.no)) at.update({ ...v, edit: { ...v.edit, no: moved.get(v.edit.no) } });
          at.continue();
        };
      });
    }
    if (fresh) {
      const [{ records }, settings, { results }] = await Promise.all([api('certificates'), api('settings'), api('results')]);
      await tx('readwrite', (k) => k.put({ records, settings, results }, 'copy'));
    }
    return news;
  });

/* ── the passcode, for opening the panel without internet: only a fingerprint of it is kept ── */
async function print(pass, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 300_000 }, key, 256)).join();
}
export async function rememberPass(pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const mark = await print(pass, salt);
  await tx('readwrite', (k) => k.put({ salt, mark }, 'lock'));
}
/** → 'yes', 'no', or 'new' if the panel was never opened in this browser. */
export async function opensWith(pass) {
  const [lock, copy] = await tx('readonly', (k) => [k.get('lock'), k.get('copy')]);
  return !lock || !copy ? 'new' : (await print(pass, lock.salt)) === lock.mark ? 'yes' : 'no';
}

/** For the public pages on the team's own device, without internet or (`unsent`) before a certificate was sent. → { cert, design } or null. */
export async function find(no, unsent = false) {
  try {
    if (indexedDB.databases && !(await indexedDB.databases()).some((d) => d.name === 'sargamela')) return null; // not a team device
    const now = await read();
    if (unsent && !(await tx('readonly', (_, q) => q.getAll())).some((c) => c.add?.some((r) => r.no === no))) return null;
    const cert = now?.records.find((r) => r.no === no);
    return now && (cert || !no) ? { cert, design: now.settings } : null;
  } catch {
    return null;
  }
}
