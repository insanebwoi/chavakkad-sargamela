// What may be saved, for the server and for the admin panel. Both use this file, so what is saved without internet
// is never refused when it is sent later.
import { SARGAMELA } from './events.js';

export class Refused extends Error {}
export const clean = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const ITEMS = new Set(SARGAMELA.events.map((e) => e[0]));

export function person(p, where = '') {
  const r = {
    name: clean(p?.name, 120),
    item: clean(p?.item, 2),
    position: clean(p?.position, 1),
    grade: clean(p?.grade, 1).toUpperCase(),
    madrasa: clean(p?.madrasa, 140),
  };
  const bad = (m) => new Refused(`${where}${m}`);
  if (!r.name) throw bad('the name is missing.');
  if (!ITEMS.has(r.item)) throw bad('choose the item from the list.');
  if (!['', '1', '2', '3'].includes(r.position)) throw bad('the position must be first, second or third.');
  if (!['', 'A', 'B', 'C'].includes(r.grade)) throw bad('the grade must be A, B or C.');
  if (!r.position && !r.grade) throw bad('give a position or a grade.');
  if (!r.madrasa) throw bad('the madrasa is missing.');
  return r;
}

/** KNM/SM/2026/5830: the same start for everyone, then four random digits (random because several devices number without internet). */
const START = 'KNM/SM/2026/';
export const newNumber = () => START + (1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
export const isNumber = (no) => typeof no === 'string' && no.startsWith(START) && /^[1-9]\d{3}$/.test(no.slice(START.length));
/** However it was typed ("knm sm 2026 5830", "2026-5830", "5830") → the number, or '' if it can't be one. */
export function readNumber(raw) {
  const digits = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '').match(/^(?:KNM)?(?:SM)?(?:2026)?(\d{4})$/)?.[1];
  return isNumber(START + digits) ? START + digits : '';
}

export const PICTURES = ['sig1', 'sig2', 'seal'];
/** Changes to the settings, tidied. A picture is a PNG data URL, or null to remove it. */
export function settingsChange(b) {
  if (!b || typeof b !== 'object') throw new Refused('Nothing to save.');
  const next = {};
  if ('complex' in b) {
    next.complex = clean(b.complex, 80);
    if (!next.complex) throw new Refused('The complex needs a name.');
  }
  for (const k of ['name1', 'name2', 'footer']) if (k in b) next[k] = clean(b[k], 60);
  if ('date' in b) {
    next.date = clean(b.date, 10);
    if (next.date && !(/^\d{4}-\d\d-\d\d$/.test(next.date) && !isNaN(new Date(next.date)))) throw new Refused('That date is not right.');
  }
  if ('venue' in b) next.venue = String(b.venue ?? '').split('\n').map((l) => clean(l, 24)).filter(Boolean).slice(0, 2).join('\n');
  if ('frame' in b) next.frame = b.frame === true; // the photo frame on the website
  if ('lang' in b) next.lang = b.lang === 'ml' ? 'ml' : 'en';
  if ('madrasas' in b) {
    if (!Array.isArray(b.madrasas)) throw new Refused('The madrasas must be a list.');
    next.madrasas = [...new Set(b.madrasas.map((m) => clean(m, 140)).filter(Boolean))].slice(0, 300);
  }
  for (const k of PICTURES) {
    if (!(k in b)) continue;
    if (b[k] !== null && !(typeof b[k] === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(b[k]) && b[k].length < 600_000)) throw new Refused('That picture could not be used. Try a smaller PNG or JPG.');
    next[k] = b[k];
  }
  return next;
}

/* ── results: for each item, what the public may see. { show, showPhoto, photo: the version of its event photo, or '' } ── */
/** A change to one item: { item, show?, showPhoto?, photo?: { v, data } or null to remove it }, tidied. */
export function resultChange(b) {
  const next = { item: clean(b?.item, 2) };
  if (!ITEMS.has(next.item)) throw new Refused('Choose the item from the list.');
  for (const k of ['show', 'showPhoto']) if (k in b) next[k] = b[k] === true;
  if ('photo' in b) {
    const p = b.photo;
    if (p !== null && !(/^[a-z0-9]{6,20}$/.test(p?.v) && typeof p.data === 'string' && p.data.length < 900_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.data))) throw new Refused('That photo could not be used. Try another one.');
    next.photo = p && { v: p.v, data: p.data };
  }
  return next;
}
/** How an item stands after a change. A new photo is never public until someone allows that photo. */
export function resultAfter(was, { item, photo, ...ticks }) {
  const now = { show: false, showPhoto: false, photo: '', ...was };
  if (photo !== undefined) Object.assign(now, { photo: photo?.v || '', showPhoto: false });
  Object.assign(now, ticks);
  if (!now.photo) now.showPhoto = false;
  return now;
}
