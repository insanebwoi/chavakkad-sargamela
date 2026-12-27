// Draws the congratulation posters. One system for both kinds: a sheet of three columns, a photo as it was taken, one plain
// colour for the place, and the place itself as the one huge thing. Every text starts on a column line.
// One winner alone, or the first, second and third of one item, with or without a photo from the event above them. The poster
// is always in Malayalam. The public results, the Results tab and the Posters tab all use these same drawings.
// Positions are pixels on a 1620 × 2025 sheet (4:5, for WhatsApp and Instagram).
import { SARGAMELA } from './events.js';
import { positionText } from './cert-render.js';
import { madrasaName } from './madrasas.js';

export const W = 1620;
export const H = 2025;
export const FRAME = { w: 540, h: 675 }; // the shape of every photo; drawn bigger or smaller on the posters
export const TOP = { x: 0, y: 0, w: W, h: 930 }; // the event photo of a result
export const MOST = 5; // winners that fit side by side on a results poster
export const INK = '#231f20';
export const BLUE = '#1d4792';
// the colour of a place, and its light shade behind a cut-out student or a drawn figure
export const TONE = {
  first: { block: '#ea4c46', soft: '#f9d3cd' },
  second: { block: '#1e9e5a', soft: '#c9e8d3' },
  third: { block: '#68348c', soft: '#dccde8' },
};
const RESULT = { 'rank-1': 'first', 'rank-2': 'second', 'rank-3': 'third', 'grade-a': 'first', 'grade-b': 'second', 'grade-c': 'third' };
export const toneOfPlace = (position) => RESULT['rank-' + position];

/* ── pictures for a winner without a photo: simple figures without a face, in the colour of the place ── */
// 'block' and 'soft' are the two shades of the place, 'mid' is between them
const SKIN = 'mid';
const SHADE = 'block';
const SHOULDERS = 'M30 663C34 560 92 512 196 486H376C480 512 538 560 542 663Z';
const FIGURES = {
  common: [['block', 'M286 120a118 118 0 1 0 0 236a118 118 0 1 0 0-236Z'], ['block', 'M44 663C44 508 146 408 286 408S528 508 528 663Z']],
  boy: [
    ['#fff', SHOULDERS],
    [SHADE, 'M226 390H346V486C346 520 316 548 286 548S226 520 226 486Z'],
    ['block', 'M196 486L226 468L286 562L346 468L376 486L330 610L286 562L242 610Z'],
    ['block', 'M164 236C164 150 214 112 286 112S408 150 408 236V300H164Z'],
    [SKIN, 'M176 252C158 250 150 272 158 296C162 312 172 322 184 320ZM396 252C414 250 422 272 414 296C410 312 400 322 388 320Z'],
    [SKIN, 'M180 226H392V310C392 384 342 432 286 432S180 384 180 310Z'],
    ['#fff', 'M166 220C162 132 206 84 286 84S410 132 406 220C330 196 242 196 166 220Z'],
    ['block', 'M165 214C242 190 330 190 407 214L406 236C330 212 242 212 166 236Z'],
  ],
  girl: [
    ['block', SHOULDERS],
    ['#fff', 'M286 84C190 84 146 152 146 246C146 330 132 396 104 470C92 520 150 600 286 622C422 600 480 520 468 470C440 396 426 330 426 246C426 152 382 84 286 84Z'],
    [SKIN, 'M286 154C226 154 194 196 194 262C194 342 238 402 286 402S378 342 378 262C378 196 346 154 286 154Z'],
    ['soft', 'M180 408C214 448 250 466 286 466S358 448 392 408C372 474 336 502 286 502S200 474 180 408Z'],
  ],
};

export const items = new Map(SARGAMELA.events.map(([code, cat, ml]) => [code, { ml, cat: SARGAMELA.categories.find((c) => c.id === cat).ml }]));
/** A winner's background: the position decides, or the grade when there is no position. */
export const resultOf = (r) => (r.position ? 'rank-' + r.position : 'grade-' + r.grade.toLowerCase());
export const avatarFor = (item) => (SARGAMELA.girlsOnly.includes(item) ? 'girl' : 'common');
export const isGroup = (item) => SARGAMELA.groups.includes(item);

const FONT = '"Anek SC", "Noto Sans Malayalam", sans-serif';
const HEAVY = 'Dhikk, ' + FONT; // names, items and places; everything else is thin Anek
export const font = (weight, size, face = FONT) => `${weight} ${size}px ${face}`;
const loaded = {};
export const image = (name) =>
  (loaded[name] ||= new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => {
      delete loaded[name]; // so a later try can succeed
      no(new Error('The poster design could not be loaded. Check the internet and try again.'));
    };
    i.src = `/assets/img/${name}`;
  }));
const fontsReady = () =>
  Promise.all([font(300, 50), font(900, 50, 'Dhikk')].flatMap((f) => [document.fonts.load(f, 'KNM 2026'), document.fonts.load(f, 'ചാവക്കാട്')]));
export const art = () => Promise.all([image('logos.webp'), image('title.webp'), fontsReady()]);
export const warmUp = () => art().catch(() => {});

/* ── fitting text ── */
export const tidy = (s) => String(s).trim().replace(/\s+/g, ' ');
export function fit(c, text, o) {
  const measure = (s) => ((c.font = font(o.weight, o.size, o.face)), c.measureText(s).width);
  const full = measure(text);
  if (full <= o.maxWidth) return { size: o.size, lines: [text] };
  const one = (o.size * o.maxWidth) / full;
  const words = text.split(' ');
  if (o.maxLines > 1 && words.length > 1 && one < o.size * 0.82) {
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const w = Math.max(...lines.map(measure));
      if (!best || w < best.w) best = { w, lines };
    }
    const two = Math.min(o.size * o.twoScale, (o.size * o.maxWidth) / best.w);
    if (two > one) return { size: two, lines: best.lines };
  }
  return { size: one, lines: [text] };
}
/** One line whose ink, not its side space, starts exactly at x. */
function line(c, text, x, y, colour) {
  c.fillStyle = colour;
  c.fillText(text, x + c.measureText(text).actualBoundingBoxLeft, y);
}
/** Text in one or two lines, the last (or, with o.down, the first) baseline at y. Returns the last baseline. */
export function write(c, text, x, y, o, colour) {
  const L = fit(c, tidy(text), o);
  const step = L.size * (o.step || 1.1);
  if (!o.down) y -= step * (L.lines.length - 1);
  c.font = font(o.weight, L.size, o.face);
  L.lines.forEach((words, i) => line(c, words, x, y + step * i, colour));
  return y + step * (L.lines.length - 1);
}

/* ── the photo, in the frame's own units ── */
const frameOf = (shot) => shot.frame || FRAME; // an event photo has its own shape
export const cover = (shot) => Math.max(frameOf(shot).w / shot.photo.width, frameOf(shot).h / shot.photo.height);
const cutOf = (shot) => (shot.useCut && shot.cut) || null;
/** Keeps the photo where it can be: a whole photo always fills the frame; a cut-out may be smaller and moved about, but reaches the bottom. */
export function clampShot(shot) {
  const FRAME = frameOf(shot);
  const free = !!cutOf(shot);
  shot.zoom = Math.min(4, Math.max(free ? 0.6 : 1, shot.zoom));
  const s = cover(shot) * shot.zoom;
  const mx = Math.abs(shot.photo.width * s - FRAME.w) / 2 + (free ? FRAME.w * 0.3 : 0);
  const my = (shot.photo.height * s - FRAME.h) / 2;
  shot.ox = Math.min(mx, Math.max(-mx, shot.ox));
  shot.oy = Math.max(-my, Math.min(free ? Math.max(my, 0) + FRAME.h * 0.4 : my, shot.oy));
}
/** The one shape taken from the tiles: a photo's top right corner is a quarter circle. */
const CURVE = FRAME.w / 2;
/** shot: { photo, cut, useCut, zoom, ox, oy }, or null for the drawn figure. */
function portrait(c, shot, avatar, tone) {
  const { block, soft } = TONE[tone];
  c.save();
  c.beginPath();
  c.roundRect(0, 0, FRAME.w, FRAME.h, [0, CURVE, 0, 0]);
  c.clip();
  c.fillStyle = soft;
  c.fillRect(0, 0, FRAME.w, FRAME.h);
  if (shot) {
    const s = cover(shot) * shot.zoom;
    const w = shot.photo.width * s;
    const h = shot.photo.height * s;
    c.drawImage(cutOf(shot) || shot.photo, (FRAME.w - w) / 2 + shot.ox, (FRAME.h - h) / 2 + shot.oy, w, h);
  } else {
    c.translate((FRAME.w - 572 * 0.92) / 2, FRAME.h - 663 * 0.92);
    c.scale(0.92, 0.92);
    for (const [colour, outline] of FIGURES[avatar]) {
      const path = new Path2D(outline);
      c.fillStyle = { block, soft, mid: soft }[colour] || colour;
      c.fill(path);
      if (colour === 'mid') (c.globalAlpha = 0.45), (c.fillStyle = block), c.fill(path), (c.globalAlpha = 1);
    }
  }
  c.restore();
}
/** The photo window and the small pictures in Admin: the photo on the colour of the place. */
export function drawFrame(c, shot, avatar, tone) {
  c.fillStyle = TONE[tone].block;
  c.fillRect(0, 0, FRAME.w, FRAME.h);
  portrait(c, shot, avatar, tone);
}
/** The photo `w` wide with its top left corner at x, y. */
function place(c, x, y, w, ...what) {
  c.save();
  c.translate(x, y);
  c.scale(w / FRAME.w, w / FRAME.w);
  portrait(c, ...what);
  c.restore();
}
/** Salafiyya, Thiruvatra → Salafiyya Madrasa, Thiruvatra, unless the name already says so. */
export const withMadrasa = (name) => (/മദ്റസ|മദ്രസ|madras/i.test(name) ? name : name.replace(/,|$/, ' മദ്റസ$&'));
/** 1st, 2nd, 3rd, or a grade, as large as the room allows: standing on y, its ink from x, the small letters level with its top. */
function numeral(c, mark, x, y, wide, high) {
  const nth = { 1: 'st', 2: 'nd', 3: 'rd' }[mark];
  const small = nth ? { text: nth, face: HEAVY, weight: 900, k: 0.42 } : { text: 'ഗ്രേഡ്', face: FONT, weight: 300, k: 0.2 };
  const of = (text, weight, size, face) => ((c.font = font(weight, size, face)), c.measureText(text));
  const ink = (m) => m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const a = of(mark, 900, 100, HEAVY);
  const b = of(small.text, small.weight, 100 * small.k, small.face);
  const size = Math.min((100 * wide) / (ink(a) + 6 + ink(b)), (100 * high) / a.actualBoundingBoxAscent);
  const big = of(mark, 900, size, HEAVY);
  line(c, mark, x, y, '#fff');
  const up = of(small.text, small.weight, size * small.k, small.face);
  line(c, small.text, x + ink(big) + size * 0.06, y - big.actualBoundingBoxAscent + up.actualBoundingBoxAscent, '#fff');
}

/* ── the sheet ── */
const COL = W / 3;
const LEFT = 84; // from a column's edge to its text line
const X = [LEFT, COL + LEFT, COL * 2 + LEFT]; // the three lines every text starts from
const WIDE = W - LEFT * 2;
const ONE = COL - LEFT * 2; // the width of the last column's text
export const thin = (size, more) => ({ size, weight: 300, maxWidth: WIDE, maxLines: 1, ...more });
export const heavy = (size, more) => ({ size, weight: 900, face: HEAVY, maxWidth: WIDE, maxLines: 1, ...more });
const MONTHS = ['ജനുവരി', 'ഫെബ്രുവരി', 'മാർച്ച്', 'ഏപ്രിൽ', 'മെയ്', 'ജൂൺ', 'ജൂലൈ', 'ഓഗസ്റ്റ്', 'സെപ്റ്റംബർ', 'ഒക്ടോബർ', 'നവംബർ', 'ഡിസംബർ'];
/** 2026-12-25 → 2026 ഡിസംബർ 25, or 25 December 2026. Nothing when there is no date. */
export function day(date, lang) {
  const [y, m, d] = (date || '').split('-').map(Number);
  if (!y) return '';
  return lang === 'en' ? new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : `${y} ${MONTHS[m - 1]} ${d}`;
}
/** A white sheet with what every poster carries at its foot, one thing in each column: title; complex, date and place; logos. */
async function start(canvas, info) {
  const [logos, title] = await art();
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  c.fillStyle = INK;
  c.fillRect(LEFT, 1858, WIDE, 2);
  const middle = 1937;
  const th = (400 * title.height) / title.width;
  c.drawImage(title, X[0] - 5, middle - th / 2, 400, th);
  const lh = (ONE * logos.height) / logos.width;
  c.drawImage(logos, X[2], middle - lh / 2, ONE, lh);
  const lines = [info.complex, day(info.date), tidy((info.venue || '').replace(/\n/g, ', '))].filter(Boolean);
  lines.forEach((text, i) => write(c, text, X[1], middle + 14 + (i - (lines.length - 1) / 2) * 45, thin(37, { maxWidth: COL - 36 }), INK));
  return c;
}
/** One winner: the photo over two columns, the place in the third. */
function alone(c, w, tone, mark) {
  const foot = 1350;
  c.fillStyle = TONE[tone].block;
  c.fillRect(0, 0, W, foot);
  place(c, 0, 0, COL * 2, w.shot, w.avatar, tone);
  write(c, 'അഭിനന്ദനങ്ങൾ', X[2], 142, thin(64, { maxWidth: ONE }), '#fff');
  numeral(c, mark, X[2], foot - 56, ONE, 420);
  write(c, w.big, X[0], 1568, heavy(208, { maxLines: 2, twoScale: 0.48, step: 1.1 }), BLUE);
  if (w.small) write(c, w.small, X[0], 1672, thin(58), INK);
  if (w.grade) write(c, w.grade, X[2], 1672, thin(58, { maxWidth: ONE }), INK);
  write(c, w.item, X[0], 1800, heavy(92, { maxWidth: COL * 2 - LEFT, maxLines: 1 }), INK);
  write(c, w.cat, X[2], 1800, thin(58, { maxWidth: ONE }), INK);
}

/** winner: { name, item, position, grade, madrasa }; look: { shot, avatar }; info: the public settings. */
export async function paintPoster(canvas, winner, look, info) {
  const c = await start(canvas, info);
  const it = items.get(winner.item);
  const who = { big: winner.name, small: withMadrasa(madrasaName(winner.madrasa, 'ml', info.madrasas)), grade: winner.position ? positionText({ grade: winner.grade }, 'ml') : '', item: it.ml, cat: it.cat, shot: look.shot, avatar: look.avatar || avatarFor(winner.item) };
  alone(c, who, toneOf(winner), String(winner.position || winner.grade));
}
export const toneOf = (winner) => RESULT[resultOf(winner)];

/**
 * rows: { position, big, small, shot }, in order, as from entriesOf. Everyone stands on the podium, the first in the middle; when
 * there are more than MOST, those who share a place share its column. photo: the event photo, a shot being placed in TOP, 'hole'
 * to leave its window open, or nothing.
 */
export async function paintResults(canvas, item, rows, info, photo) {
  const c = await start(canvas, info);
  const it = items.get(item);
  const looks = (row) => row.avatar || avatarFor(item);
  if (!photo && rows.length === 1) return alone(c, { ...rows[0], item: it.ml, cat: it.cat, avatar: looks(rows[0]) }, toneOfPlace(rows[0].position), String(rows[0].position));
  const heading = photo ? 1016 : 142;
  write(c, `${it.cat}  ·  മത്സരഫലം`, X[0], heading, thin(58, { maxWidth: COL * 2 - LEFT }), INK);
  if (photo || rows.length > 2) write(c, 'അഭിനന്ദനങ്ങൾ', X[2], heading, thin(64, { maxWidth: ONE }), INK);
  write(c, it.ml, X[0], photo ? 1150 : 302, heavy(photo ? 124 : 150), BLUE);

  const by = (p) => rows.filter((r) => +r.position === p);
  const people = rows.length > MOST ? [1, 2, 3].map(by).filter((l) => l.length) : rows.map((r) => [r]);
  const at = (p) => people.filter(([r]) => +r.position === p);
  const row = at(1).length ? [...at(2), ...at(1), ...at(3)] : people;
  const n = row.length;
  const most = Math.max(1, ...row.map((l) => l.length));
  // up to three fill the sheet's own columns, one beside a photo all of it; four or five share the width between the margins
  const full = n <= 3;
  const gap = full ? 0 : 20;
  const col = n === 1 && photo ? W : full ? COL : (WIDE - gap * (n - 1)) / n;
  const x0 = full ? 0 : LEFT;
  const inset = full ? LEFT : 0;
  const ground = photo ? 1420 : most > 1 ? 1180 : 1476;
  const top = photo ? 1204 : 384;
  const step = photo ? 26 : most > 1 ? 40 : 84;
  const best = Math.min(...row.map(([r]) => +r.position));
  row.forEach(([r], i) => {
    const x = x0 + i * (col + gap);
    const y = top + (r.position - best) * step;
    const tone = toneOfPlace(r.position);
    const wide = most > 1 && !photo ? col * 0.76 : col; // lower figures leave room for the names
    const high = photo ? 0 : (wide * FRAME.h) / FRAME.w;
    const from = x + (inset || 24);
    c.fillStyle = TONE[tone].block;
    c.beginPath();
    if (photo) c.roundRect(x, y, col, ground - y, [0, Math.min(col, COL) * 0.2, 0, 0]);
    else c.rect(x, y + high - 1, col, ground - y - high + 1);
    c.fill();
    if (!photo) place(c, x, y, wide, r.shot, looks(r), tone);
    numeral(c, String(r.position), from, ground - (photo ? 30 : 36), x + col - from - 24, ground - y - high - (photo ? 60 : 72));
  });
  if (n === 2) {
    // the third column is not left empty: it carries the congratulations, or beside a photo, where they are above, only its colour
    const y = top + step * 2;
    c.fillStyle = BLUE;
    c.beginPath();
    c.roundRect(COL * 2, y, COL, ground - y, [0, photo ? COL * 0.2 : CURVE, 0, 0]);
    c.fill();
    if (!photo) write(c, 'അഭിനന്ദനങ്ങൾ', X[2], ground - 40, thin(64, { maxWidth: ONE }), '#fff');
  }
  // names start on one line, and so do the madrasas; those who share a column are smaller, one under the other
  const maxWidth = col - inset - (full ? 20 : 4);
  const lone = n === 1 && most === 1; // beside a photo; its name has the whole width
  const k = (lone ? 1.7 : photo ? 0.84 : 1) * (most > 1 ? Math.min(0.62, 2.6 / most) : 1);
  const name = heavy((full ? 92 : 76) * k, { maxWidth, maxLines: most > 1 ? 1 : 2, twoScale: 1, step: 1.12, down: true });
  const small = thin((full ? 46 : 38) * (most > 1 ? Math.max(k, 0.5) : lone ? 1.25 : photo ? 0.9 : 1), { maxWidth, maxLines: most > 1 ? 1 : 2, twoScale: 1, step: 1.2, down: true });
  const text = (i) => x0 + i * (col + gap) + inset;
  if (most > 1) {
    const room = (1810 - ground) / most;
    row.forEach((l, i) => l.forEach((r, j) => {
      const y = ground + room * j + name.size;
      write(c, r.big, text(i), y, name, BLUE);
      if (r.small) write(c, r.small, text(i), y + small.size * 1.25, small, INK);
    }));
  } else {
    const under = Math.max(...row.map(([r], i) => write(c, r.big, text(i), ground + (lone ? 170 : photo ? 92 : 108), name, BLUE)));
    row.forEach(([r], i) => r.small && write(c, r.small, text(i), under + (lone ? 100 : photo ? 66 : 84), small, INK));
  }
  if (!photo) return;
  const window = new Path2D();
  window.roundRect(TOP.x, TOP.y, TOP.w, TOP.h, [0, CURVE, 0, 0]);
  c.fillStyle = BLUE;
  c.fillRect(TOP.x, TOP.y, TOP.w, TOP.h);
  c.save();
  if (photo === 'hole') {
    c.globalCompositeOperation = 'destination-out';
    c.fill(window);
  } else {
    c.clip(window);
    placeIn(c, photo, TOP);
  }
  c.restore();
}
/** Everything of a result but the photo, to lay over one that is being placed. */
export async function resultOver(item, rows, info) {
  const canvas = document.createElement('canvas');
  await paintResults(canvas, item, rows, info, 'hole');
  return canvas;
}

/* ── photos in a window ── */
/** what: a shot { photo, zoom, ox, oy, frame }, or a picture, which fills the box. */
export function placeIn(c, what, box) {
  if (!what) return;
  c.save();
  c.beginPath();
  c.rect(box.x, box.y, box.w, box.h);
  c.clip();
  const pic = what.photo || what;
  const s = what.photo ? cover(what) * what.zoom : Math.max(box.w / pic.width, box.h / pic.height);
  const [w, h] = [pic.width * s, pic.height * s];
  c.drawImage(pic, box.x + (box.w - w) / 2 + (what.ox || 0), box.y + (box.h - h) / 2 + (what.oy || 0), w, h);
  c.restore();
}
/** Only the part of an event photo that is on the poster, as a small enough JPEG data URL. */
export function cutPhoto(shot) {
  const canvas = Object.assign(document.createElement('canvas'), { width: TOP.w, height: TOP.h });
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  placeIn(c, shot, TOP);
  for (let q = 0.86; q > 0.2; q -= 0.08) {
    const data = canvas.toDataURL('image/jpeg', q);
    if (data.length < 880_000) return data;
  }
  throw new Error('That photo could not be made small enough. Try another one.');
}
export const toJpeg = (canvas) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('The poster could not be made.'))), 'image/jpeg', 0.92));

/* ── the message that goes with a poster ── */
const MARK = { 1: '🥇', 2: '🥈', 3: '🥉' };
const year = (info) => (info.date ? ' ' + info.date.slice(0, 4) : '');
export function caption(info, lines, lang) {
  return [
    lang === 'en' ? `*Madrasa Sargamela${year(info)}*` : `*മദ്റസ സർഗ്ഗമേള${year(info)}*`,
    lang === 'en' ? info.footer : info.complex,
    '',
    ...lines,
    '',
    lang === 'en' ? 'Congratulations! 🎉' : 'ഒരായിരം അഭിനന്ദനങ്ങൾ! 🎉',
  ].join('\n');
}
export const mark = (position) => MARK[position] || '🏅';

/** The winners of one item who have a position, in order. A group's children from one madrasa are one entry: the team. */
export function entriesOf(records, item, madrasas) {
  const out = new Map();
  records.forEach((r, i) => {
    if ((r.item || item) !== item || !r.position) return;
    const key = isGroup(item) ? `${item}|${r.position}|${r.madrasa}` : r.no || String(i);
    const e = out.get(key) || { key, position: r.position, from: r.madrasa, madrasa: withMadrasa(madrasaName(r.madrasa, 'ml', madrasas)), names: [], nos: [] };
    e.names.push(r.name);
    e.nos.push(r.no); // not known on the public pages
    out.set(key, e);
  });
  return [...out.values()].sort((a, b) => a.position - b.position).map((e) => {
    const team = isGroup(item) && e.names.length > 1;
    return { ...e, team, big: team ? e.madrasa : e.names[0], small: team ? (e.names.length <= 3 ? e.names.join(', ') : '') : e.madrasa };
  });
}
