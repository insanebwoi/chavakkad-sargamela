// Draws a student's certificate: on screen, as an image and as a PDF, for both the admin panel and the public page.
// The background picture holds the frame of Sargamela tiles, the logos, the title and the signature lines; everything that
// changes (complex, the student's details, number, signatures, seal) is placed here. Positions are in design points: the
// design is 842.25 × 595.5 (A4) and is made to fit the size of the certificate, PAGE in cert-pdf.js. The two shapes differ by 0.3%.
import { PAGE, buildPdf, deflate } from './cert-pdf.js';
import { SARGAMELA } from './events.js';
import { madrasaName } from './madrasas.js';

export const D = { w: 842.25, h: 595.5 };
const X = PAGE.w / D.w; // design points → points on the page, across and down
const Y = PAGE.h / D.h;
const MM = 25.4 / 72; // mm in a point
const PDF_K = 400 / 72 * Y; // text is drawn at 400 dpi for PDFs

const INK = [35, 31, 32];
const SOFT = [96, 90, 87];
const FONT = '"Poppins", "Anek SC"';
const LOOK = '/assets/img/tiles';
// Signatures stand on their lines, the seal is centred between them.
const PICTURES = {
  sig1: { x: 177, y: 414, w: 120, h: 58, foot: true },
  sig2: { x: 545.25, y: 414, w: 120, h: 58, foot: true },
  seal: { x: 382.1, y: 422, w: 78, h: 78 },
};

/* ── the words on the certificate ── */
const items = new Map(SARGAMELA.events.map((e) => [e[0], e]));
const cats = new Map(SARGAMELA.categories.map((c) => [c.id, c]));
const POS = { en: { 1: 'First', 2: 'Second', 3: 'Third' }, ml: { 1: 'ഒന്നാം സ്ഥാനം', 2: 'രണ്ടാം സ്ഥാനം', 3: 'മൂന്നാം സ്ഥാനം' } };
export const itemName = (code, lang = 'en') => items.get(code)?.[lang === 'ml' ? 2 : 3] || '';
export const categoryOf = (code) => cats.get(items.get(code)?.[1]);
export const categoryName = (code, lang = 'en') => categoryOf(code)?.[lang] || '';
export function positionText(r, lang = 'en') {
  const place = POS[lang][r.position] || '';
  const grade = r.grade ? (lang === 'ml' ? `${r.grade} ഗ്രേഡ്` : `${r.grade} Grade`) : '';
  return place && grade ? `${place} (${grade})` : place || grade;
}
const values = (r, { lang, madrasas }) => [r.name, positionText(r, lang), categoryName(r.item, lang), itemName(r.item, lang), madrasaName(r.madrasa, lang, madrasas)];

/* ── one line of text, on its own small canvas ── */
const pen = document.createElement('canvas').getContext('2d');
const css = (weight, size, family = FONT) => `${weight} ${size}px ${family}`;
const widthOf = (text, font) => ((pen.font = font), pen.measureText(text).width);
function line(text, { weight, size, min = size, x, base, max = Infinity, family = FONT, color = INK }, k) {
  let w = widthOf(text, css(weight, size, family));
  while (w > max && size > min) w = widthOf(text, css(weight, (size -= 0.25), family));
  const squeeze = Math.min(1, max / w); // an extremely long text is narrowed rather than cut off
  const pad = size * 0.25;
  const up = size * 1.15;
  const h = up + size * 0.6;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((w * squeeze + pad * 2) * k);
  canvas.height = Math.ceil(h * k);
  const c = canvas.getContext('2d');
  c.scale(k, k);
  c.translate(pad, up);
  c.scale(squeeze, 1);
  c.font = css(weight, size, family);
  c.fillStyle = `rgb(${color})`;
  c.fillText(text, 0, 0);
  return { canvas, color, x: x - pad, y: base - up, w: canvas.width / k, h: canvas.height / k, end: x + w * squeeze };
}
/** Several pieces in one centred row: [[text, weight], …], made smaller together until they fit. */
function row(segs, { center, base, size, min = 8, max, color = INK }, k) {
  segs = segs.filter(([text]) => text); // details not filled in yet: an empty text has no width to fit or draw
  if (!segs.length) return [];
  const full = (s) => segs.reduce((n, [t, w]) => n + widthOf(t, css(w, s)), 0) + (segs.length - 1) * s * 0.27;
  while (full(size) > max && size > min) size -= 0.25;
  const fit = Math.min(1, max / full(size));
  let x = center - (full(size) * fit) / 2;
  return segs.map(([text, weight]) => {
    const l = line(text, { weight, size, x, base, max: widthOf(text, css(weight, size)) * fit, color }, k);
    x = l.end + size * 0.27 * fit;
    return l;
  });
}
const native = (v) => (/[\u0d00-\u0d7f]/.test(v) ? 1.14 : 1); // Malayalam letters look smaller at the same size

/* The parts that are the same on every certificate are drawn once and shared. */
const shared = new Map();
const once = (key, make) => shared.get(key) || (shared.set(key, make()), shared.get(key));

/** The top layer has the name and the place; the lines and the number are chosen in Print. A finished certificate has everything. */
export const TOP = { lines: true, si: true, number: false };
const carries = (what, design, mode) => mode !== 'print' || (design.top || TOP)[what];

/* ── everything centred, the result in the yellow corner ── */
const MID = 421.125;
// 1st, 2nd, 3rd: the small letters, the left edge of the number and of the letters
const NTH = { 1: ['st', 749.1, 780.7], 2: ['nd', 733, 783.6], 3: ['rd', 736, 787.9] };
function rule(x, y, w) {
  const color = [138, 132, 123];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4;
  const c = canvas.getContext('2d');
  c.fillStyle = `rgb(${color})`;
  c.fillRect(0, 0, 4, 4);
  return { canvas, color, x, y, w, h: 0.25 };
}
function write(out, r, design, mode, k) {
  const lang = design.lang === 'ml' ? 'ml' : 'en';
  if (mode !== 'print') {
    out.push(...once(`tc|${design.complex}|${k}`, () => row([[design.complex, 500]], { center: MID, base: 144.5, size: 19.5, max: 600 }, k)));
    const words = { en: 'This certificate is awarded to', ml: 'വിജയി' }[lang];
    out.push(...once(`tw|${lang}|${k}`, () => row([[words, 500]], { center: MID, base: 292.5, size: 12 * native(words), max: 400, color: SOFT }, k)));
    // under each signature line: the name, if there is one in Settings, then the office
    for (const [center, name, office] of [[237, design.name1, 'Convener'], [605.25, design.name2, 'Chairman']]) {
      out.push(...once(`ts|${name}|${office}|${k}`, () => [
        ...(name ? row([[name, 600]], { center, base: 490, size: 10.5 * native(name), max: 160 }, k) : []),
        ...row([[office, 500]], { center, base: name ? 503 : 491.3, size: name ? 9.5 : 10.5, max: 160, color: name ? SOFT : INK }, k),
      ]));
    }
  }
  if (!r) {
    // the same very thin lines as on the press file (tools/build_tiles.py): for writing by hand if the printer fails
    for (const y of [351.5, 384.5, 408]) out.push(once(`tl|${y}`, () => rule(160, y, 522)));
    return;
  }
  out.push(...row([[r.name, 700]], { center: MID, base: 338, size: 42, min: 15, max: 520, color: [29, 71, 146] }, k));
  const [, position, category, item, madrasa] = values(r, design);
  const said = (v, word, known) => (known.test(v) ? v : v.replace(/,|$/, ` ${word}$&`)); // before the place; no "Madrasa Madrasa" when the name already has it
  // in the preview some details may still be missing, so the words that join them appear only when they are needed
  const both = position && item;
  const what = lang === 'ml' ? [[both ? item + ',' : item, 600], [position, 600]] : [[position, 600], [both && 'in', 500], [item, 600]];
  const where = [
    category && `${category} ${lang === 'ml' ? 'വിഭാഗം' : 'category'}`,
    madrasa && said(madrasa, lang === 'ml' ? 'മദ്റസ' : 'Madrasa', /മദ്[രറ]സ|madra?s/i),
  ].filter(Boolean).join(', ');
  if (carries('lines', design, mode)) {
    out.push(...row(what, { center: MID, base: 378.5, size: 13.9 * native(item), max: 520 }, k));
    out.push(...row([[where, 500]], { center: MID, base: 401.5, size: 13.9 * native(where), max: 520 }, k));
  }
  const numbers = [r.si && carries('si', design, mode) && `SI No: ${r.si}`, r.no && carries('number', design, mode) && `Certificate No: ${r.no}`].filter(Boolean);
  if (numbers.length) out.push(...row([[numbers.join('   ·   '), 600]], { center: MID, base: 521, size: 9, max: 400 }, k));
  const red = [234, 76, 70];
  const [nth, x, sx] = NTH[r.position] || [];
  if (nth) {
    out.push(line(r.position, { weight: 800, size: 92, x, base: 570, color: red }, k), line(nth, { weight: 800, size: 34, x: sx, base: 527, color: red }, k));
  } else if (!nth && r.grade) out.push(line(r.grade, { weight: 800, size: 103.5, x: 782 - widthOf(r.grade, css(800, 103.5)) / 2, base: 571.5, color: red }, k));
}

export const certLink = (r, design) => `${design.site || location.origin}/?no=${r.no}`;

/**
 * Everything placed on one certificate, in order.
 * mode: 'full'  the finished certificate
 *       'print' only the winner's details, for paper that already has the design on it
 *       'blank' the design with empty lines, to print that paper
 */
export function parts(r, design, mode, k) {
  const out = [];
  write(out, mode === 'blank' ? null : r, design, mode, k);
  if (mode !== 'print') {
    for (const [name, box] of Object.entries(PICTURES)) {
      const img = design.pics?.[name];
      if (!img) continue;
      const s = Math.min(box.w / img.width, box.h / img.height);
      const w = img.width * s;
      const h = img.height * s;
      out.push({ img, x: box.x + (box.w - w) / 2, y: box.foot ? box.y + box.h - h : box.y + (box.h - h) / 2, w, h });
    }
  }
  return out.filter(Boolean);
}

/**
 * What goes on a page: a mode of parts(), or 'sheet', the student's details on the ready-printed sheet as it will look in the end.
 */
const compose = (r, design, mode, k) => (mode === 'sheet' ? [...parts(null, design, 'blank', k), ...parts(r, design, 'print', k)] : parts(r, design, mode, k));

/* ── getting ready ── */
let fonts;
export const fontsReady = () =>
  (fonts ||= Promise.all([
    ...[400, 500, 600, 700].map((w) => document.fonts.load(`${w} 24px "Poppins"`, 'Aa.')),
    document.fonts.load('800 24px "Poppins"', '1'),
    ...[500, 600, 700].flatMap((w) => [document.fonts.load(`${w} 24px "Anek SC"`, 'KNM'), document.fonts.load(`${w} 24px "Anek SC"`, 'ചാവക്കാട്')]),
  ]));
const loadImage = (src) =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error('A picture could not be loaded.'));
    i.src = src;
  });
/** Settings from the server → a design ready to draw (its pictures loaded). */
export async function prepare(settings) {
  const pics = {};
  await Promise.all(['sig1', 'sig2', 'seal'].map(async (n) => settings[n] && (pics[n] = await loadImage(settings[n]))));
  return { ...settings, pics };
}

/* ── on screen, and as an image ── */
const backs = {};
const back = (src) => (backs[src] ||= loadImage(src));
let turn = 0;
export async function paint(canvas, r, design, mode = 'full', { sharp = false } = {}) {
  const mine = (canvas.dataset.turn = String(++turn));
  const [img] = await Promise.all([back(LOOK + (sharp ? '-300dpi.jpg' : '-preview.webp')), fontsReady()]);
  if (canvas.dataset.turn !== mine) return; // a newer drawing has started
  const c = canvas.getContext('2d');
  const k = canvas.width / D.w;
  const ky = canvas.height / D.h;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  if (mode !== 'print') c.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const p of compose(r, design, mode, k)) c.drawImage(p.canvas || p.img, p.x * k, p.y * ky, p.w * k, p.h * ky);
}
export async function toPng(r, design) {
  const c = document.createElement('canvas');
  c.width = (PAGE.w / 72) * 300; // 300 dpi
  c.height = (PAGE.h / 72) * 300;
  await paint(c, r, design, 'full', { sharp: true });
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The image could not be made.'))), 'image/png'));
}

/* ── as a PDF ── */
let jpeg;
async function base() {
  if (jpeg) return jpeg;
  const res = await fetch(LOOK + '-300dpi.jpg');
  if (!res.ok) throw new Error('The certificate design could not be loaded.');
  return (jpeg = { kind: 'jpeg', data: new Uint8Array(await res.arrayBuffer()), pxW: 3510, pxH: 2482 });
}
const made = new WeakMap(); // canvas or picture → its PDF form, so shared parts are written once
async function pdfImage(p) {
  const src = p.canvas || p.img;
  if (made.has(src)) return made.get(src);
  let c = p.canvas;
  if (!c) {
    c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
  }
  const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const n = px.length / 4;
  const alpha = new Uint8Array(n);
  for (let i = 0; i < n; i++) alpha[i] = px[i * 4 + 3];
  const out = { pxW: c.width, pxH: c.height, alpha: await deflate(alpha) };
  if (p.canvas) Object.assign(out, { kind: 'mask', rgb: p.color });
  else {
    const color = new Uint8Array(n * 3);
    for (let i = 0; i < n; i++) color.set(px.subarray(i * 4, i * 4 + 3), i * 3);
    Object.assign(out, { kind: 'rgba', color: await deflate(color) });
  }
  made.set(src, out);
  return out;
}
/** mode as in compose(). For printing: shift is [right, down] in mm and moves the whole page, to make up for the printer; paper is a4() or one of PAPER. */
export async function toPdf(records, design, mode = 'full', { shift = [0, 0], onProgress, title, paper } = {}) {
  await fontsReady();
  const pages = [];
  const [dx, dy] = [shift[0] / MM / X, shift[1] / MM / Y];
  const place = async (p) => ({ image: await pdfImage(p), x: (p.x + dx) * X, y: (p.y + dy) * Y, w: p.w * X, h: p.h * Y });
  for (let i = 0; i < records.length; i++) {
    const page = [];
    if (mode !== 'print') page.push({ image: await base(), x: dx * X, y: dy * Y, w: PAGE.w, h: PAGE.h });
    for (const p of compose(records[i], design, mode, PDF_K)) page.push(await place(p));
    pages.push(page);
    onProgress?.(i + 1, records.length);
    if (i % 5 === 4) await new Promise((r) => setTimeout(r));
  }
  return buildPdf(pages, title, paper);
}

export function save(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export const safeName = (s) => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
