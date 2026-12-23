// Draws the congratulation posters: one winner, or the results of one item. Taken from the Palakkad
// poster maker, with the same six backgrounds and positions. The poster is always in Malayalam.
// Positions are pixels on the 1620 × 2025 background.
import { SARGAMELA } from './events.js';
import { madrasaName } from './madrasas.js';

export const W = 1620;
export const H = 2025;
export const FRAME = { x: 334, y: 778, w: 572, h: 663, r: 42 }; // the photo
const TEXT = {
  event: { cx: 1216, base: 1378, size: 68, weight: 600, maxWidth: 560, maxLines: 2, twoScale: 0.86, lift: 8 },
  category: { size: 42, weight: 500, maxWidth: 520, gap: 54 },
  name: { cx: 620, base: 1551, size: 84, weight: 600, maxWidth: 660, maxLines: 1 },
  madrasa: { cx: 620, base: 1624, size: 55, weight: 500, maxWidth: 550, maxLines: 2, twoScale: 0.86 },
};
const SHEET = {
  left: 330, right: 1480,
  label: { text: 'മത്സരഫലം', base: 742, size: 38 },
  title: { base: 828, size: 84, weight: 700, maxWidth: 770, maxLines: 2, twoScale: 0.82 }, // stays left of the pen's thread
  category: { size: 46, gap: 60 },
  cols: { bottom: 1516, gap: 30, photo: 244, badge: 94, name: 48, madrasa: 31, height: 574 },
};
export const MOST = 5; // winners that fit side by side on a results poster
const RESULT = { 'rank-1': 'gold', 'rank-2': 'green', 'rank-3': 'blue', 'grade-a': 'gold', 'grade-b': 'green', 'grade-c': 'blue' };
const ACCENT = { gold: '#c9932f', green: '#32620e', blue: '#3285fd' };
const DEEP = { gold: '#946510', green: '#2a570b', blue: '#14479c' }; // for names and items
const BACKDROP = { gold: ['#fdf7e8', '#ead6a4'], green: ['#f1f7ea', '#c6dbb1'], blue: ['#f0f6ff', '#b9d2f9'] };
const AVATARS = {
  common: [
    ['#e4e4e4', 'M0 0H572V663H0Z'],
    ['#8f8f8f', 'M286 138a104 104 0 1 0 0 208a104 104 0 1 0 0-208Z'],
    ['#8f8f8f', 'M56 663C56 524 152 432 286 432S516 524 516 663Z'],
  ],
  girl: [
    ['#e4e4e4', 'M0 0H572V663H0Z'],
    ['#959595', 'M18 663C24 584 78 532 168 504L286 476L404 504C494 532 548 584 554 663Z'],
    ['#7c7c7c', 'M286 96C222 96 184 150 180 232C177 300 172 350 150 400C140 424 120 446 112 470L460 470C452 446 432 424 422 400C400 350 395 300 392 232C388 150 350 96 286 96Z'],
    ['#6c6c6c', 'M168 392C140 420 112 452 108 490C104 528 160 562 286 566C412 562 468 528 464 490C460 452 432 420 404 392C372 436 200 436 168 392Z'],
    ['#7c7c7c', 'M120 510C168 574 404 574 452 510C466 556 424 606 286 612C148 606 106 556 120 510Z'],
    ['#5f5f5f', 'M146 478C210 532 362 532 426 478C362 548 210 548 146 478Z'],
    ['#e4e4e4', 'M286 152C262 172 222 200 222 262C222 322 250 368 286 368C322 368 350 322 350 262C350 200 310 172 286 152Z'],
  ],
};

const items = new Map(SARGAMELA.events.map(([code, cat, ml]) => [code, { ml, cat: SARGAMELA.categories.find((c) => c.id === cat).ml }]));
/** A winner's background: the position decides, or the grade when there is no position. */
export const resultOf = (r) => (r.position ? 'rank-' + r.position : 'grade-' + r.grade.toLowerCase());
export const avatarFor = (item) => (SARGAMELA.girlsOnly.includes(item) ? 'girl' : 'common');
export const isGroup = (item) => SARGAMELA.groups.includes(item);

const FONT = '"Anek SC", "Noto Sans Malayalam", sans-serif';
const font = (weight, size) => `${weight} ${size}px ${FONT}`;
const loaded = {};
const image = (name) =>
  (loaded[name] ||= new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => {
      delete loaded[name]; // so a later try can succeed
      no(new Error('The poster design could not be loaded. Check the internet and try again.'));
    };
    i.src = `/assets/poster/${name}`;
  }));
const fontsReady = () =>
  Promise.all([500, 600, 700].flatMap((w) => [document.fonts.load(font(w, 50), 'KNM 2026'), document.fonts.load(font(w, 50), 'ചാവക്കാട്')]).concat(document.fonts.load('400 26px "Poppins"', 'Kerala')));
export const warmUp = (result) => image(result + '.jpg').catch(() => {});

/* ── fitting text ── */
const tidy = (s) => String(s).trim().replace(/\s+/g, ' ');
function fit(c, text, o) {
  const measure = (s) => ((c.font = font(o.weight, o.size)), c.measureText(s).width);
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
/** A centred block; returns the baseline of its last line. */
function block(c, value, o, extra = 0, colour = '#111') {
  const L = fit(c, tidy(value), o);
  c.font = font(o.weight, L.size);
  c.textAlign = 'center';
  c.fillStyle = colour;
  let y = L.lines.length === 1 ? o.base - (o.size - L.size) * 0.3 - extra * 0.45 : o.base - (o.size - L.size) * 0.72 - (o.lift || 0) - extra;
  for (const line of L.lines) {
    c.fillText(line, o.cx, y);
    y += L.size * 1.2;
  }
  return y - L.size * 1.2;
}

/* ── the photo, in the frame's own units ── */
export function clampShot(shot) {
  shot.zoom = Math.min(3, Math.max(1, shot.zoom));
  const s = Math.max(FRAME.w / shot.photo.width, FRAME.h / shot.photo.height) * shot.zoom;
  const mx = Math.max(0, (shot.photo.width * s - FRAME.w) / 2);
  const my = Math.max(0, (shot.photo.height * s - FRAME.h) / 2);
  shot.ox = Math.min(mx, Math.max(-mx, shot.ox));
  shot.oy = Math.min(my, Math.max(-my, shot.oy));
}
/** shot: { photo, cut, useCut, zoom, ox, oy }, or null for the profile picture. */
export function drawFrame(c, shot, avatar, tone) {
  if (!shot) {
    for (const [colour, outline] of AVATARS[avatar]) {
      c.fillStyle = colour;
      c.fill(new Path2D(outline));
    }
    return;
  }
  const s = Math.max(FRAME.w / shot.photo.width, FRAME.h / shot.photo.height) * shot.zoom;
  const w = shot.photo.width * s;
  const h = shot.photo.height * s;
  const cut = shot.useCut && shot.cut;
  if (cut) {
    const glow = c.createRadialGradient(FRAME.w / 2, FRAME.h * 0.36, 30, FRAME.w / 2, FRAME.h * 0.5, FRAME.h * 0.78);
    BACKDROP[tone].forEach((colour, i) => glow.addColorStop(i, colour));
    c.fillStyle = glow;
    c.fillRect(0, 0, FRAME.w, FRAME.h);
  }
  c.drawImage(cut || shot.photo, (FRAME.w - w) / 2 + shot.ox, (FRAME.h - h) / 2 + shot.oy, w, h);
}
function framed(c, x, y, w, ...what) {
  const k = w / FRAME.w;
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, FRAME.h * k, FRAME.r * k);
  c.clip();
  c.translate(x, y);
  c.scale(k, k);
  drawFrame(c, ...what);
  c.restore();
}

/* ── what every poster carries: complex, date, venue, footer ── */
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
function common(c, info, accent) {
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.font = font(500, 56.46);
  c.font = font(500, 56.46 * Math.min(1.06, 752 / c.measureText(info.complex).width));
  c.fillStyle = '#545454';
  c.fillText(info.complex, 413, 338);

  // The background has ruled lines on both sides of the date. With nothing to put there, they are covered.
  const venue = (info.venue || '').split('\n').filter(Boolean);
  c.fillStyle = '#fff';
  if (!info.date) c.fillRect(408, 486, 204, 120);
  if (!info.date || !venue.length) c.fillRect(996, 512, 164, 90);
  if (info.date) {
    const [y, m, d] = info.date.split('-').map(Number);
    c.textAlign = 'right';
    c.fillStyle = '#545454';
    [String(y), MONTHS[m - 1], DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]].forEach((line, i) => {
      const max = [92, 150, 150][i]; // each line stops at its own ruled line
      c.font = font(500, 41.5);
      c.font = font(500, Math.min(41.5, (41.5 * max) / c.measureText(line).width));
      c.fillText(line, 693, [530, 564, 598][i]);
    });
    c.textAlign = 'center';
    c.fillStyle = accent;
    c.font = font(700, 154);
    c.fillText(String(d).padStart(2, '0'), 782, 596);
    if (venue.length) {
      const lines = venue.map((t) => t.toUpperCase());
      c.textAlign = 'left';
      c.font = font(700, 58.2);
      const size = Math.min(58.2, ...lines.map((t, i) => (58.2 * (lines.length === 1 ? 127 : [127, 173][i])) / c.measureText(t).width));
      c.font = font(700, size);
      lines.forEach((t, i) => c.fillText(t, 867, lines.length === 1 ? 572 : [545, 592][i]));
    }
  }
  c.textAlign = 'left';
  c.fillStyle = '#737373';
  c.font = '400 25px "Poppins", sans-serif';
  c.fillText('Kerala Nadvathul Mujahideen (KNM)', 162, 1886);
  c.font = '400 20px "Poppins", sans-serif';
  c.fillText(info.footer || '', 162, 1912);
}
function start(canvas, bg) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(bg, 0, 0, W, H);
  return c;
}

/** winner: { name, item, position, grade, madrasa }; look: { shot, avatar }; info: the public settings. */
export async function paintPoster(canvas, winner, look, info) {
  const result = resultOf(winner);
  const tone = RESULT[result];
  const [bg] = await Promise.all([image(result + '.jpg'), fontsReady()]);
  const c = start(canvas, bg);
  common(c, info, ACCENT[tone]);
  framed(c, FRAME.x, FRAME.y, FRAME.w, look.shot, look.avatar || avatarFor(winner.item), tone);
  const it = items.get(winner.item);
  const last = block(c, it.ml, TEXT.event, 28, DEEP[tone]);
  c.font = font(TEXT.category.weight, TEXT.category.size);
  c.fillStyle = '#3d3d3d';
  c.fillText(it.cat, TEXT.event.cx, last + TEXT.category.gap);
  block(c, winner.name, TEXT.name, 0, DEEP[tone]);
  block(c, madrasaName(winner.madrasa, 'ml', info.madrasas), TEXT.madrasa);
}
export const toneOf = (winner) => RESULT[resultOf(winner)];

/** rows: up to five { position, big, small, shot }, in order. */
export async function paintResults(canvas, item, rows, info) {
  const [bg, badges] = await Promise.all([image('results.jpg'), Promise.all([1, 2, 3].map((n) => image(`badge-${n}.webp`))), fontsReady()]);
  const c = start(canvas, bg);
  common(c, info, ACCENT.gold);
  const it = items.get(item);
  c.font = font(600, SHEET.label.size);
  c.fillStyle = '#737373';
  c.fillText(SHEET.label.text, SHEET.left, SHEET.label.base);
  const T = SHEET.title;
  const L = fit(c, it.ml, T);
  c.font = font(T.weight, L.size);
  c.fillStyle = DEEP.gold;
  let y = L.lines.length === 1 ? T.base : T.base - 14;
  for (const line of L.lines) (c.fillText(line, SHEET.left, y), (y += L.size * 1.16));
  y += SHEET.category.gap - L.size * 1.16;
  c.font = font(500, SHEET.category.size);
  c.fillStyle = '#3d3d3d';
  c.fillText(it.cat, SHEET.left, y);
  c.fillStyle = ACCENT.gold;
  c.fillRect(SHEET.left, y + 26, 190, 5);

  // Side by side: photo, rank, name, madrasa. One or two winners keep the size of three and are centred.
  const C = SHEET.cols;
  const top = y + 58;
  const span = SHEET.right - SHEET.left;
  const n = rows.length;
  const col = (span - (Math.max(3, n) - 1) * C.gap) / Math.max(3, n);
  const x0 = SHEET.left + (span - (n * col + (n - 1) * C.gap)) / 2;
  const k = Math.min(1, (C.bottom - top) / C.height, col / 300);
  c.textAlign = 'center';
  rows.forEach((row, i) => {
    const tone = RESULT['rank-' + row.position];
    const mid = x0 + i * (col + C.gap) + col / 2;
    const pw = C.photo * k;
    framed(c, mid - pw / 2, top, pw, row.shot, avatarFor(item), tone);
    let at = top + (pw * FRAME.h) / FRAME.w + 10 * k;
    const box = C.badge * k;
    const img = badges[row.position - 1];
    const s = Math.min(box / img.width, box / img.height);
    c.drawImage(img, mid - (img.width * s) / 2, at + (box - img.height * s) / 2, img.width * s, img.height * s);
    at += box + 4 * k;
    const N = fit(c, tidy(row.big), { size: C.name * k, weight: 600, maxWidth: col, maxLines: 2, twoScale: 0.88 });
    c.font = font(600, N.size);
    c.fillStyle = DEEP[tone];
    for (const line of N.lines) c.fillText(line, mid, (at += N.size * 1.06));
    if (!row.small) return;
    const M = fit(c, tidy(row.small), { size: C.madrasa * Math.max(k, 0.8), weight: 500, maxWidth: col, maxLines: 2, twoScale: 0.92 });
    c.font = font(500, M.size);
    c.fillStyle = '#333';
    at += 6 * k;
    for (const line of M.lines) c.fillText(line, mid, (at += M.size * 1.2));
  });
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
