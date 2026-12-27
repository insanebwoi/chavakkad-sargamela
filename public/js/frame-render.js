// Draws the common frame that anyone can put around their own photo, with only their name on it: the title and KNM on white
// above, and a window that rises between them. Positions are pixels on the same 1620 × 2025 sheet as the posters
// (poster-render.js), always in Malayalam.
import { W, H, BLUE, art, fit, font, heavy, placeIn, tidy, write } from './poster-render.js';

const YELLOW = '#ffd04f';
export const BOX = { x: 34, y: 34, w: 1552, h: 1957 }; // around the window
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
/** A photo under its frame, or an event photo under its result. shot: { photo, zoom, ox, oy, frame }, or null. */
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
