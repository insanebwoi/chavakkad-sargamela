// Draws two posters in one white frame: the title and KNM above, and a window that rises between them.
//   paintResult   first, second and third of an item, straight from the saved certificates, as a small madrasa of toy blocks: the
//                 Sargamela tiles, three high for the first, two for the second, one for the third; an event photo may fill the upper part
//   paintFrame    the common frame that anyone can put around their own photo, with only their name on it
// Positions are pixels on the same 1620 × 2025 sheet as the other posters (poster-render.js), always in Malayalam.
import { W, H, BLUE, INK, art, cover, fit, font, heavy, image, items, thin, tidy, write } from './poster-render.js';

const YELLOW = '#ffd04f';
export const BOX = { x: 34, y: 34, w: 1552, h: 1957 }; // around the window: the photo of the common frame
export const TOP = { ...BOX, h: 1130 }; // its upper part: the event photo of a result
const R = 46;
const SHELF = 262; // the window's top, except where it rises
const RISE = [640, 1294];

let knm;
const letters = () =>
  (knm ||= fetch('/assets/img/initials.svg')
    .then((r) => r.text())
    .then((t) => new Path2D(t.match(/id="knm" d="([^"]+)"/)[1])));
letters().catch(() => (knm = null)); // so a later try can succeed
const ready = async () => {
  const [[logos, title], word] = await Promise.all([art(), letters().catch((e) => ((knm = null), Promise.reject(e))), document.fonts.load('500 30px Montserrat', 'C'), document.fonts.load('800 30px Montserrat', 'D')]);
  return { logos, title, word };
};

function windowShape() {
  const [L, T, r, b] = [BOX.x, BOX.y, BOX.x + BOX.w, BOX.y + BOX.h];
  const [A, C] = RISE;
  const p = new Path2D();
  p.moveTo(L + R, SHELF);
  for (const [x, y, x2, y2] of [[A, SHELF, A, T], [A, T, C, T], [C, T, C, SHELF], [C, SHELF, r, SHELF], [r, SHELF, r, b], [r, b, L, b], [L, b, L, SHELF], [L, SHELF, A, SHELF]]) p.arcTo(x, y, x2, y2, R);
  p.closePath();
  return p;
}
/** The white frame, with a soft shadow into the window, and what stands on it. Transparent in the window. */
function frame({ logos, title, word }) {
  const sheet = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = sheet.getContext('2d');
  c.imageSmoothingQuality = 'high';
  const around = new Path2D();
  around.rect(-80, -80, W + 160, H + 160);
  around.addPath(windowShape());
  c.save();
  c.shadowColor = 'rgb(20 53 113 / .38)';
  c.shadowBlur = 26;
  c.shadowOffsetY = 5;
  c.fillStyle = '#fff';
  c.fill(around, 'evenodd');
  c.restore();
  const wide = 500;
  c.drawImage(title, 66, 40, wide, (wide * title.height) / title.width);
  c.drawImage(logos, 72, 178, 430, (430 * logos.height) / logos.width);
  // KNM CHAVAKKAD, both as wide as each other
  const [x, w] = [1362, 188];
  c.fillStyle = BLUE;
  c.save();
  c.translate(x, 72);
  c.scale(w / 223, w / 223);
  c.fill(word);
  c.restore();
  c.font = '500 30px Montserrat';
  const k = w / c.measureText('CHAVAKKAD').width;
  c.font = `500 ${30 * k}px Montserrat`;
  c.fillText('CHAVAKKAD', x, 196);
  return sheet;
}
let made; // the frame is the same every time
const framed = async () => (made ||= frame(await ready()));
export const warmFrame = () => framed();

function sheetOf(canvas) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.textBaseline = 'alphabetic';
  return c;
}

/* ── a result ── */
const LEFT = 104;
const pictures = (kind) => Promise.all([1, 2, 3].map((n) => image(`${kind}-${n}.webp`)));
// the pictures of the blocks: one block is 262 wide; they stand on a line GROUND from the top of a tower's picture, BLOCK from the top of a single block's
const PIC = { w: 760, tower: { h: 1240, ground: 1101 }, block: { h: 480, ground: 341 } };
/** Text in the middle of x, in one or two lines, the first baseline at y. Returns the last baseline. */
function middle(c, text, x, y, o, colour) {
  const L = fit(c, tidy(text), o);
  const step = L.size * (o.step || 1.12);
  c.font = font(o.weight, L.size, o.face);
  c.fillStyle = colour;
  c.textAlign = 'center';
  L.lines.forEach((line, i) => c.fillText(line, x, y + step * i));
  c.textAlign = 'left';
  return y + step * (L.lines.length - 1);
}
/** The names of one place, one under the other. k makes everything smaller when places are shared; madrasas are long names, so they are smaller from the start. */
function names(c, people, x, y, wide, k) {
  let at = y;
  people.forEach((r, i) => {
    if (i) at += 116 * k; // clear of a madrasa's name in two lines
    at = middle(c, r.big, x, at, heavy((r.team ? 58 : 84) * k, { maxWidth: wide, maxLines: 2, twoScale: 0.96 }), BLUE);
    if (r.small) at = middle(c, r.small, x, at + 60 * k, thin(46 * Math.max(k, 0.8), { maxWidth: wide, maxLines: 2, twoScale: 0.9 }), INK);
  });
  return at;
}
/** rows: from entriesOf in poster-render.js; photo: the event photo, cut to TOP, or a shot being placed there; or nothing. */
export async function paintResult(canvas, item, rows, photo) {
  const kind = photo ? 'block' : 'tower';
  const [top, blocks] = await Promise.all([framed(), pictures(kind)]);
  const c = sheetOf(canvas);
  const glow = c.createRadialGradient(620, 900, 100, 810, 1050, 1350);
  glow.addColorStop(0, '#ffd866');
  glow.addColorStop(0.55, '#ffcb45');
  glow.addColorStop(1, '#f7b52c');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
  const it = items.get(item);
  const places = [1, 2, 3].map((p) => ({ people: rows.filter((r) => +r.position === p), art: blocks[p - 1] })).filter((p) => p.people.length);
  // steps going down from left to right, the first the highest
  const xs = places.length === 3 ? [326, 810, 1294] : places.length === 2 ? [390, 1130] : [photo ? W / 2 : 390];
  const wide = places.length === 3 ? 428 : photo && places.length === 1 ? 1200 : 560;
  const most = Math.max(1, ...places.map((p) => p.people.length));
  const k = most > 3 ? 0.56 : most > 2 ? 0.68 : most > 1 ? 0.86 : 1;
  const stand = (z, ground) => places.forEach((p, i) => c.drawImage(p.art, xs[i] - (PIC.w * z) / 2, ground - PIC[kind].ground * z, PIC.w * z, PIC[kind].h * z));
  if (photo) {
    const under = TOP.y + TOP.h;
    if (photo !== 'hole') placeIn(c, photo, TOP);
    // the item stands on the edge of the photo
    c.fillStyle = BLUE;
    c.fillRect(0, under - 20, W, 200);
    write(c, it.ml, LEFT, under + 108, heavy(112, { maxWidth: 1010 }), '#fff');
    write(c, it.cat, 1180, under + 104, thin(58, { maxWidth: W - LEFT - 1180 }), YELLOW);
    const ground = most > 1 ? 1530 : 1614;
    stand(most > 1 ? 0.5 : 0.76, ground);
    places.forEach((p, i) => names(c, p.people, xs[i], ground + (most > 1 ? 86 : 100), wide, k * 0.94));
  } else {
    middle(c, 'മത്സരഫലം', (RISE[0] + RISE[1]) / 2, 180, heavy(106, { maxWidth: 560 }), BLUE);
    write(c, it.cat, 594, 372, thin(66, { maxWidth: 900 }), INK);
    write(c, it.ml, 590, 694, heavy(190, { maxWidth: 926, maxLines: 2, twoScale: 0.76, step: 1.08 }), BLUE);
    const z = most > 2 ? 0.8 : most > 1 ? 0.86 : 1;
    const ground = most > 2 ? 1290 : most > 1 ? 1360 : 1490;
    stand(z, ground);
    if (places.length === 1) names(c, places[0].people, 1060, 980, 860, Math.min(1.5, k * 1.6));
    else places.forEach((p, i) => names(c, p.people, xs[i], ground + 118 * (0.4 + 0.6 * k), wide, k * 1.08));
  }
  if (photo === 'hole') c.clearRect(TOP.x, TOP.y, TOP.w, TOP.h - 20);
  c.drawImage(top, 0, 0);
}
/** Everything of a result but the photo, to lay over one that is being placed. */
export async function resultOver(item, rows) {
  const canvas = document.createElement('canvas');
  await paintResult(canvas, item, rows, 'hole');
  return canvas;
}

/* ── the common frame ── */
/** Everything of it but the photo, on a transparent sheet: quick to draw again while the photo is moved. */
export async function frameWith(name) {
  const canvas = document.createElement('canvas');
  const c = sheetOf(canvas);
  c.drawImage(await framed(), 0, 0);
  if (!tidy(name)) return canvas;
  const o = heavy(100, { maxWidth: 1250 });
  const L = fit(c, tidy(name), o);
  c.font = font(900, L.size, o.face);
  const wide = Math.max(420, c.measureText(tidy(name)).width + 112);
  const [x, high] = [72, 164];
  const y = BOX.y + BOX.h - 38 - high;
  c.save();
  c.shadowColor = 'rgb(20 53 113 / .35)';
  c.shadowBlur = 24;
  c.shadowOffsetY = 6;
  c.fillStyle = YELLOW; // a yellow end, like the date on the plates of the Profcon posters
  c.beginPath();
  c.roundRect(x, y, wide + 44, high, 44);
  c.fill();
  c.restore();
  c.fillStyle = BLUE;
  c.beginPath();
  c.roundRect(x, y, wide, high, 44);
  c.fill();
  write(c, name, x + 54, y + high / 2 + L.size * 0.32, o, '#fff');
  return canvas;
}
/** A photo under its frame or its result. shot: { photo, zoom, ox, oy, frame: BOX or TOP }, or null. */
export function drawFramed(c, shot, over) {
  c.fillStyle = '#e8ecf4';
  c.fillRect(0, 0, W, H);
  placeIn(c, shot, shot?.frame);
  if (over) c.drawImage(over, 0, 0);
}
export async function paintFrame(canvas, shot, name) {
  const over = await frameWith(name);
  drawFramed(sheetOf(canvas), shot, over);
}

/* ── photos in a window ── */
/** what: a shot { photo, zoom, ox, oy, frame }, or a picture that was cut to the box before. */
function placeIn(c, what, box) {
  if (!what) return;
  c.save();
  c.beginPath();
  c.rect(box.x, box.y, box.w, box.h);
  c.clip();
  if (what.photo) {
    const s = cover(what) * what.zoom;
    const [w, h] = [what.photo.width * s, what.photo.height * s];
    c.drawImage(what.photo, box.x + (box.w - w) / 2 + what.ox, box.y + (box.h - h) / 2 + what.oy, w, h);
  } else c.drawImage(what, box.x, box.y, box.w, box.h);
  c.restore();
}
/** Only the part of an event photo that is on the poster, as a small enough JPEG data URL. */
export function cutPhoto(shot) {
  const canvas = Object.assign(document.createElement('canvas'), { width: TOP.w, height: TOP.h });
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  placeIn(c, shot, { ...TOP, x: 0, y: 0 });
  for (let q = 0.86; q > 0.2; q -= 0.08) {
    const data = canvas.toDataURL('image/jpeg', q);
    if (data.length < 880_000) return data;
  }
  throw new Error('That photo could not be made small enough. Try another one.');
}
