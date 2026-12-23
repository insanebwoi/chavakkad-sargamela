// Turns rows pasted from Excel, or a CSV file, into winners. Each row says what is wrong with it, if anything.
import { SARGAMELA } from './events.js';
import { fold } from './madrasas.js';

export function cells(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const delim = first.includes('\t') ? '\t' : first.includes(';') && !first.includes(',') ? ';' : ',';
  const rows = [];
  let row = [];
  let f = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') f += c;
      else if (text[i + 1] === '"') (f += '"'), i++;
      else quoted = false;
    } else if (c === '"' && !f.trim()) (quoted = true), (f = '');
    else if (c === delim) row.push(f), (f = '');
    else if (c === '\n') row.push(f), rows.push(row), (row = []), (f = '');
    else if (c !== '\r') f += c;
  }
  row.push(f);
  rows.push(row);
  return rows.map((r) => r.map((x) => x.replace(/\s+/g, ' ').trim())).filter((r) => r.some(Boolean));
}

// Whole-cell matches only, so a first row of real winners is never taken for the column titles.
const HEADS = [
  ['name', /^((full|student|participant|winner)('?s)? )?names?$|^പേര്$/i],
  ['item', /^(item|event|program|programme)( (name|code|no\.?))?$|^ഇനം$/i],
  ['category', /^(category|section)$|^വിഭാഗം$/i],
  ['position', /^(position|place|rank|prize)$|^സ്ഥാനം$/i],
  ['grade', /^grade$|^ഗ്രേഡ്$/i],
  ['madrasa', /^(madrasa|madrassa|madrasah)( name)?$|^(മദ്റസ|മദ്രസ)$/i],
];
function position(s) {
  const f = fold(s);
  if (!f || f === '0') return '';
  if (/^(1|1st|i|first|firstplace|firstprize|ഒന്ന്|ഒന്നാം|ഒന്നാംസ്ഥാനം)$/.test(f)) return '1';
  if (/^(2|2nd|ii|second|secondplace|secondprize|രണ്ട്|രണ്ടാം|രണ്ടാംസ്ഥാനം)$/.test(f)) return '2';
  if (/^(3|3rd|iii|third|thirdplace|thirdprize|മൂന്ന്|മൂന്നാം|മൂന്നാംസ്ഥാനം)$/.test(f)) return '3';
  return null;
}
function grade(s) {
  const f = fold(s).replace(/grade|ഗ്രേഡ്/, '');
  return f === '' ? '' : /^[abc]$/.test(f) ? f.toUpperCase() : null;
}
function item(text, category) {
  if (!text) return { error: 'item is missing' };
  if (/^\d{1,2}$/.test(text)) {
    const code = text.padStart(2, '0');
    return SARGAMELA.events.some((e) => e[0] === code) ? { code } : { error: `there is no item ${text}` };
  }
  const cat = category && SARGAMELA.categories.find((c) => [c.id, c.en, c.ml].some((n) => fold(n) === fold(category)));
  if (category && !cat) return { error: `category “${category}” is not known` };
  const pool = SARGAMELA.events.filter((e) => !cat || e[1] === cat.id);
  let hits = pool.filter((e) => [e[2], e[3]].some((n) => fold(n) === fold(text)));
  // "Hifz" for Senior finds "Hifz with Tajweed"; "Speech" fits three items, so it asks which
  if (!hits.length && cat && fold(text).length > 2) hits = pool.filter((e) => [e[2], e[3]].some((n) => fold(n).startsWith(fold(text))));
  if (hits.length === 1) return { code: hits[0][0] };
  if (!hits.length) return { error: `item “${text}” is not in the manual` };
  return { error: cat ? `which item: ${hits.map((e) => e[3]).join(', ')}?` : 'which category?' };
}

/** → [{ name, item, position, grade, madrasa, error }] */
export function readList(text) {
  const rows = cells(text);
  if (!rows.length) return [];
  let col = Object.fromEntries(HEADS.map(([k], i) => [k, i]));
  if (rows[0].some((c) => HEADS[0][1].test(c)) && rows[0].filter((c) => HEADS.some(([, re]) => re.test(c))).length > 1) {
    const head = rows.shift();
    col = Object.fromEntries(HEADS.map(([k, re]) => [k, head.findIndex((c) => re.test(c))]));
  }
  return rows.map((r) => {
    const get = (k) => r[col[k]] || '';
    const it = item(get('item'), get('category'));
    const pos = position(get('position'));
    const gr = grade(get('grade'));
    const errors = [];
    if (!get('name')) errors.push('name is missing');
    if (it.error) errors.push(it.error);
    if (pos === null) errors.push(`position “${get('position')}” is not first, second or third`);
    if (gr === null) errors.push(`grade “${get('grade')}” is not A, B or C`);
    if (pos === '' && gr === '') errors.push('position or grade is missing');
    if (!get('madrasa')) errors.push('madrasa is missing');
    return { name: get('name'), item: it.code || '', itemText: get('item'), position: pos || '', grade: gr || '', madrasa: get('madrasa'), error: errors.join(', ') };
  });
}
