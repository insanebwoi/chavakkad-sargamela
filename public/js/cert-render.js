// Draws a winner's certificate: on screen, as an image and as a PDF, for both the admin panel and the
// public page. There are three designs: 'tiles' (a frame of Sargamela tiles), 'poster' (from the Palakkad
// winner poster; gold, green or blue by result) and 'quilt' (the designer's PDF). The background picture holds the artwork, logos, title and signature lines; everything that changes (complex, the winner's
// details, number, QR code, signatures, seal) is placed here. Positions are in points: a page is 842.25 × 595.5.
import { A4L, buildPdf, deflate } from './cert-pdf.js';
import { SARGAMELA } from './events.js';
import { madrasaName } from './madrasas.js';
import { qrSquares } from './qr.js';

export const D = { w: 842.25, h: 595.5 };
const PT = A4L.w / D.w;
const MM = 297 / D.w; // mm per design point
const PDF_K = 400 / 25.4 * MM; // text is drawn at 400 dpi for PDFs

const INK = [35, 31, 32];
const VALUE = [12, 78, 158]; // the blue of the title's first letter
const FONT = '"Poppins", "Anek SC"';
const LEFT = 345;
const RIGHT = 779; // where the dotted lines end
const ROWS = [
  ['Name:', 313],
  ['Position:', 346],
  ['Category:', 379],
  ['Item:', 411.9],
  ['Madrasa:', 444.6],
];
// The designs. Pictures: signatures stand on their lines, the seal is centred between them. qr: the code that
// opens the e-certificate, with its left, top and size. link: the same address in words, on the baseline given.
export const TEMPLATES = {
  tiles: {
    name: 'Tiles',
    look: (r, design) => (design.qr ? '/assets/img/tiles-qr' : '/assets/img/tiles'), // tiles-qr has the blue corner for the code
    write: tiles,
    pictures: {
      sig1: { x: 177, y: 414, w: 120, h: 58, foot: true },
      sig2: { x: 545.25, y: 414, w: 120, h: 58, foot: true },
      seal: { x: 382.1, y: 422, w: 78, h: 78 },
    },
    qr: { x: 22.65, y: 491.25, size: 75 },
    link: { center: 421.125, base: 528.5, max: 460, size: 8 },
  },
  poster: {
    name: 'Poster',
    look: (r) => `/assets/img/poster-${toneOf(r)}`,
    write: poster,
    pictures: {
      sig1: { x: 153.75, y: 464, w: 120, h: 55, foot: true },
      sig2: { x: 386.25, y: 464, w: 120, h: 55, foot: true },
      seal: { x: 289, y: 463, w: 82, h: 82 },
    },
    qr: { x: 529, y: 522, size: 56 },
    link: { x: 142.5, base: 578, max: 370, size: 8 },
  },
  quilt: {
    name: 'Quilt',
    look: () => '/assets/img/base',
    write: quilt,
    pictures: {
      sig1: { x: 345, y: 458, w: 105, h: 64, foot: true },
      sig2: { x: 620.5, y: 458, w: 105, h: 64, foot: true },
      seal: { x: 489.5, y: 463, w: 93, h: 93 },
    },
    qr: { x: 123.4, y: 442, size: 74 },
    link: { x: LEFT, base: 580, max: 320, size: 8 },
  },
};
export const DEFAULT_TEMPLATE = 'tiles';
const templateOf = (design) => TEMPLATES[design.template] || TEMPLATES[DEFAULT_TEMPLATE];
const resultOf = (r) => r?.position || r?.grade || '';
const toneOf = (r) => ({ 2: 'green', B: 'green', 3: 'blue', C: 'blue' })[resultOf(r)] || 'gold'; // the empty design is gold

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
/** A dotted line, from `from` to `right`; dots of every row line up with each other. */
function dots(from, base, k, right = RIGHT) {
  const step = widthOf('.', css(400, 23.92));
  const n = Math.floor((right - from) / step);
  return n < 2 ? null : line('.'.repeat(n), { weight: 400, size: 23.92, x: right - n * step, base }, k);
}

/** Several pieces in one centred row: [[text, weight], …], made smaller together until they fit. */
function row(segs, { center, base, size, min = 8, max, color = INK }, k) {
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

function quilt(out, r, design, mode, k) {
  const printed = mode !== 'print';
  if (printed) {
    out.push(once(`c|${design.complex}|${k}`, () => line(design.complex, { weight: 500, size: 20.08, min: 10, x: 348.3, base: 152.8, max: 400, family: '"Anek SC"' }, k)));
    ROWS.forEach(([label, base]) => out.push(once(`l|${label}|${k}`, () => line(label, { weight: 400, size: 23.92, x: LEFT, base }, k))));
  }
  const vals = r ? values(r, design) : [];
  ROWS.forEach(([label, base], i) => {
    const from = LEFT + widthOf(label + ' ', css(400, 23.92));
    let end = from;
    if (vals[i]) {
      // on ready-printed paper the words sit just above the dotted line instead of replacing it
      const v = line(vals[i], { weight: 600, size: 21, min: 11, x: from + 2, base: printed ? base : base - 4, max: RIGHT - from - 2, color: VALUE }, k);
      out.push(v);
      end = v.end + 5;
    }
    if (printed) out.push(end === from ? once(`d|${label}|${k}`, () => dots(from, base, k)) : dots(end, base, k));
  });
  if (r?.no) out.push(line(`Certificate No: ${r.no}`, { weight: 500, size: 8.5, x: LEFT, base: 568 }, k));
}

/* ── the Tiles design: everything centred, the number in the yellow corner and the QR code in the blue one ── */
const MID = 421.125;
// 1st, 2nd, 3rd: the small letters, the left edge of the number and of the letters
const NTH = { 1: ['st', 749.1, 780.7], 2: ['nd', 733, 783.6], 3: ['rd', 736, 787.9] };
const GET = { en: 'Download e-certificate', ml: 'ഇ-സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ്' };
function tiles(out, r, design, mode, k) {
  const lang = design.lang === 'ml' ? 'ml' : 'en';
  if (mode !== 'print') {
    out.push(...once(`tc|${design.complex}|${k}`, () => row([[design.complex, 500]], { center: MID, base: 144.5, size: 19.5, max: 600 }, k)));
    const words = { en: 'This certificate is awarded to', ml: 'വിജയി' }[lang];
    out.push(...once(`tw|${lang}|${k}`, () => row([[words, 500]], { center: MID, base: 292.5, size: 12 * native(words), max: 400, color: SOFT }, k)));
    if (design.qr) out.push(...once(`tq|${lang}|${k}`, () => row([[GET[lang], 600]], { center: 60.15, base: 587, size: 8.4, min: 5, max: 108, color: [255, 255, 255] }, k)));
  }
  if (mode !== 'print') {
    // under each signature line: the name, if there is one in Settings, then the office
    for (const [center, name, office] of [[237, design.name1, 'Convener'], [605.25, design.name2, 'Chairman']]) {
      out.push(...once(`ts|${name}|${office}|${k}`, () => [
        ...(name ? row([[name, 600]], { center, base: 490, size: 10.5 * native(name), max: 160 }, k) : []),
        ...row([[office, 500]], { center, base: name ? 503 : 491.3, size: name ? 9.5 : 10.5, max: 160, color: name ? SOFT : INK }, k),
      ]));
    }
  }
  if (!r) {
    for (const [base, half] of [[343, 200], [383, 200], [406, 150]]) out.push(dots(MID - half, base, k, MID + half));
    return;
  }
  out.push(...row([[r.name, 700]], { center: MID, base: 338, size: 42, min: 15, max: 520, color: [29, 71, 146] }, k));
  const [, position, category, item, madrasa] = values(r, design);
  const said = (v, word, known) => (known.test(v) ? v : `${v} ${word}`); // no "Madrasa Madrasa" when the name already has it
  const what = lang === 'ml' ? [[item + ',', 600], [position, 600]] : [[position, 600], ['in', 500], [item, 600]];
  const where = lang === 'ml'
    ? `${category} വിഭാഗം, ${said(madrasa, 'മദ്റസ', /മദ്[രറ]സ|madra?s/i)}`
    : `${category} category, ${said(madrasa, 'Madrasa', /madra?s|മദ്[രറ]സ/i)}`;
  out.push(...row(what, { center: MID, base: 378.5, size: 13.9 * native(item), max: 520 }, k));
  out.push(...row([[where, 500]], { center: MID, base: 401.5, size: 13.9 * native(where), max: 520 }, k));
  if (r.no) out.push(...row([[`Certificate No: ${r.no}`, 600]], { center: MID, base: design.qr ? 516 : 521, size: 9, max: 400 }, k));
  const red = [234, 76, 70];
  const [nth, x, sx] = NTH[r.position] || [];
  if (nth) {
    out.push(line(r.position, { weight: 800, size: 92, x, base: 570, color: red }, k), line(nth, { weight: 800, size: 34, x: sx, base: 527, color: red }, k));
  } else if (!nth && r.grade) out.push(line(r.grade, { weight: 800, size: 103.5, x: 782 - widthOf(r.grade, css(800, 103.5)) / 2, base: 571.5, color: red }, k));
}

/* ── the way to the e-certificate: a QR code to scan and the address in words (both can be tapped in the PDF) ── */
export const certLink = (r, design) => `${design.site || location.origin}/?no=${r.no}`;
function qrCode(url, { x, y, size }) {
  const rows = qrSquares(url);
  const n = rows.length;
  const px = Math.max(4, Math.ceil((size * PDF_K) / n)); // whole pixels for each square, so its edges stay sharp
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n * px;
  const c = canvas.getContext('2d');
  c.fillStyle = `rgb(${INK})`;
  rows.forEach((row, j) => row.forEach((dark, i) => dark && c.fillRect(i * px, j * px, px, px)));
  return { canvas, color: INK, x, y, w: size, h: size };
}
/** The Quilt design has no place kept for the code, so it gets a white card on the pattern. */
function card({ x, y, size }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 8, 8);
  return { canvas, color: [255, 255, 255], x: x - 9, y: y - 9, w: size + 18, h: size + 18 };
}
function eCertificate(out, r, design, mode, k) {
  if (!design.qr) return; // switched off in Settings
  const { write, qr, link } = templateOf(design);
  if (write === quilt && mode !== 'print') out.push(once('card', () => card(qr)));
  if (!r?.no) return;
  const url = certLink(r, design);
  const text = `Download the e-certificate: ${url.replace(/^https?:\/\//, '')}`;
  const at = link.center ? link : { ...link, center: link.x + Math.min(link.max, widthOf(text, css(500, link.size))) / 2 };
  const words = row([[text, 500]], { ...at, min: 6 }, k);
  out.push(qrCode(url, qr), ...words);
  if (mode === 'full') out.push({ link: url, ...boxOf(qr) }, { link: url, x: words[0].x, y: link.base - link.size, w: words[0].w, h: link.size * 1.5 });
}
const boxOf = ({ x, y, size }) => ({ x, y, w: size, h: size });

/* ── the Poster design: gold for first and A grade, green for second and B, blue for third and C ── */
const DEEP = { gold: [138, 92, 11], green: [42, 87, 11], blue: [20, 71, 156] };
const SOFT = [96, 90, 87];
const LABELS = {
  en: ['This certificate is awarded to', 'Position', 'Item', 'Category', 'Madrasa'],
  ml: ['വിജയി', 'സ്ഥാനം', 'മത്സര ഇനം', 'വിഭാഗം', 'മദ്റസ'],
};
const FACTS = [[142.5, 200, 400], [355, 215, 400], [142.5, 200, 450], [355, 215, 450]]; // left, width, baseline: position, item, category, madrasa
const NUMERAL = { x: 660, y: 288, h: 139.5 }; // its centre, top and height
const numerals = {};
function poster(out, r, design, mode, k) {
  const printed = mode !== 'print';
  const words = LABELS[design.lang === 'ml' ? 'ml' : 'en'];
  const label = (text, x, base, size) => out.push(once(`pl|${text}|${x}|${k}`, () => line(text, { weight: 500, size: size * native(text), x, base, color: SOFT }, k)));
  if (printed) {
    out.push(once(`pc|${design.complex}|${k}`, () => line(design.complex, { weight: 500, size: 21, min: 10, x: 142.5, base: 122, max: 480, family: '"Anek SC"' }, k)));
    label(words[0], 142.5, 287, 12.75);
    FACTS.forEach(([x, , base], i) => label(words[i + 1], x, base - 18.5, 9.75));
  }
  if (!r) {
    out.push(dots(142.5, 341, k, 565));
    for (const [x, w, base] of FACTS) out.push(dots(x, base + 4, k, x + w));
    return;
  }
  const color = printed ? DEEP[toneOf(r)] : INK; // ready-printed paper is gold for everyone
  out.push(line(r.name, { weight: 700, size: 39.75 * native(r.name), min: 15, x: 142.5, base: 335, max: 425, color }, k));
  const [, position, category, item, madrasa] = values(r, design);
  [position, item, category, madrasa].forEach((v, i) => v && out.push(line(v, { weight: 600, size: 13.5 * native(v), min: 8, x: FACTS[i][0], base: FACTS[i][2], max: FACTS[i][1] }, k)));
  const img = numerals[resultOf(r)];
  if (img) {
    const w = (img.width / img.height) * NUMERAL.h;
    out.push({ img, x: NUMERAL.x - w / 2, y: NUMERAL.y, w, h: NUMERAL.h });
  }
  if (r.no) out.push(line(`Certificate No: ${r.no}`, { weight: 500, size: 9, x: 142.5, base: 565.5 }, k));
}
/** The result numerals must be loaded before parts() can place them. */
const ready = (records, design) =>
  Promise.all([fontsReady(), ...(templateOf(design).write === poster ? [...new Set(records.map(resultOf))].filter(Boolean).map(async (n) => (numerals[n] ||= await loadImage(`/assets/img/numeral-${n}.webp`))) : [])]);

/**
 * Everything placed on one certificate, in order.
 * mode: 'full'  the finished certificate
 *       'print' only the winner's details, for paper that already has the design on it
 *       'blank' the design with empty dotted lines, to print that paper
 */
export function parts(r, design, mode, k) {
  const out = [];
  const { write, pictures } = templateOf(design);
  write(out, mode === 'blank' ? null : r, design, mode, k);
  eCertificate(out, mode === 'blank' ? null : r, design, mode, k);
  if (mode !== 'print') {
    for (const [name, box] of Object.entries(pictures)) {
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
const bases = {};
const baseImage = (src) => (bases[src] ||= loadImage(src));
let turn = 0;
export async function paint(canvas, r, design, mode = 'full', sharp = false) {
  const mine = (canvas.dataset.turn = String(++turn));
  const [img] = await Promise.all([baseImage(templateOf(design).look(r, design) + (sharp ? '-300dpi.jpg' : '-preview.webp')), ready([r], design)]);
  if (canvas.dataset.turn !== mine) return; // a newer drawing has started
  const c = canvas.getContext('2d');
  const k = canvas.width / D.w;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  if (mode !== 'print') c.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const p of parts(r, design, mode, k)) if (!p.link) c.drawImage(p.canvas || p.img, p.x * k, p.y * k, p.w * k, p.h * k);
}
export async function toPng(r, design) {
  const c = document.createElement('canvas');
  c.width = 3508; // A4 at 300 dpi
  c.height = 2480;
  await paint(c, r, design, 'full', true);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The image could not be made.'))), 'image/png'));
}

/* ── as a PDF ── */
const jpegs = {};
async function base(design, r) {
  const src = templateOf(design).look(r, design) + '-300dpi.jpg';
  if (jpegs[src]) return jpegs[src];
  const res = await fetch(src);
  if (!res.ok) throw new Error('The certificate design could not be loaded.');
  return (jpegs[src] = { kind: 'jpeg', data: new Uint8Array(await res.arrayBuffer()), pxW: 3510, pxH: 2482 });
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
/** mode as in parts(), or 'test': the details over a faint design. shift is [right, down] in mm. */
export async function toPdf(records, design, mode = 'full', { shift = [0, 0], onProgress, title } = {}) {
  await ready(records, design);
  const pages = [];
  const place = async (p, move, opacity) => ({
    ...(p.link ? { link: p.link } : { image: await pdfImage(p) }),
    x: (p.x + (move ? shift[0] / MM : 0)) * PT,
    y: (p.y + (move ? shift[1] / MM : 0)) * PT,
    w: p.w * PT,
    h: p.h * PT,
    opacity,
  });
  for (let i = 0; i < records.length; i++) {
    const page = [];
    const faint = mode === 'test' ? 0.25 : undefined;
    if (mode !== 'print') page.push({ image: await base(design, mode === 'test' ? null : records[i]), x: 0, y: 0, w: A4L.w, h: A4L.h, opacity: faint });
    if (mode === 'test') for (const p of parts(null, design, 'blank', PDF_K)) page.push(await place(p, false, faint));
    const how = mode === 'test' ? 'print' : mode;
    for (const p of parts(records[i], design, how, PDF_K)) page.push(await place(p, how === 'print'));
    pages.push(page);
    onProgress?.(i + 1, records.length);
    if (i % 5 === 4) await new Promise((r) => setTimeout(r));
  }
  return buildPdf(pages, title);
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
