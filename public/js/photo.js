// Winners' photos for the posters: opening, removing the background and positioning.
// Everything happens on the person's own device. Only an event photo that the team adds in Admin → Results is saved online.
import { FRAME, clampShot, cover, drawFrame } from './poster-render.js';

const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

const HEIC = /\.hei[cf]$/i;
/** iPhone photos (HEIC) open by themselves in Safari only; other browsers fetch a small converter for them. */
async function decode(file) {
  const open = (f) => createImageBitmap(f, { imageOrientation: 'from-image' });
  try {
    return await open(file);
  } catch (e) {
    if (!HEIC.test(file.name) && !/hei[cf]/.test(file.type)) throw e;
    const { heicTo } = await import('https://cdn.jsdelivr.net/npm/heic-to@1.1.13/+esm');
    return open(await heicTo({ blob: file, type: 'image/jpeg', quality: 0.92 }));
  }
}
/** A chosen file → a photo ready to place in the frame, at most `most` pixels long. Throws an Error with code 'notImage' or 'badImage'. */
export async function openPhoto(file, frame = FRAME, most = 1600) {
  const fail = (code) => Object.assign(new Error(code === 'notImage' ? 'That is not a photo. Choose a JPG or PNG.' : 'That photo could not be opened. Choose another one.'), { code });
  if (file.type && !file.type.startsWith('image/') && !HEIC.test(file.name)) throw fail('notImage');
  const src = await decode(file).catch(() => {
    throw fail('badImage');
  });
  const k = Math.min(1, most / Math.max(src.width, src.height));
  const photo = sheet(src.width * k, src.height * k);
  const c = photo.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(src, 0, 0, photo.width, photo.height);
  src.close?.();
  // faces sit in the upper part of a portrait, so it starts a little above the centre
  const spare = photo.height * Math.max(frame.w / photo.width, frame.h / photo.height) - frame.h;
  return { photo, frame, cut: undefined, useCut: false, zoom: 1, ox: 0, oy: Math.max(0, spare / 2) * 0.35, moved: false };
}

/** Places the photo by the person found in it: a whole photo fills the frame with the head in view, a cut-out stands in it. */
export function fitShot(shot) {
  Object.assign(shot, { zoom: 1, ox: 0, oy: 0, moved: false });
  const { person, photo, frame: FRAME } = shot;
  const base = cover(shot);
  const HEAD = 100; // where the top of the head goes, in the frame
  if (person && shot.cut && shot.useCut) {
    const wide = (FRAME.w * 0.84) / ((person.right - person.left) * photo.width);
    const reach = (FRAME.h - HEAD) / ((1 - person.top) * photo.height); // the photo has to reach the bottom of the frame
    shot.zoom = Math.min(4, Math.max(0.6, Math.max(wide, reach) / base));
  }
  const s = base * shot.zoom;
  if (person) {
    shot.ox = (0.5 - (person.left + person.right) / 2) * photo.width * s;
    shot.oy = HEAD - person.top * photo.height * s - (FRAME.h - photo.height * s) / 2;
  } else shot.oy = Math.max(0, photo.height * s - FRAME.h) * 0.175;
  clampShot(shot);
}
/** Shows the student with or without the background; a photo placed by hand stays where it is. */
export function showCut(shot, on) {
  shot.useCut = on;
  if (shot.moved) clampShot(shot);
  else fitShot(shot);
}
/** A quarter turn to the right, for a photo that lies on its side. */
export function turnShot(shot) {
  const turned = (from) => {
    if (!from) return from;
    const to = sheet(from.height, from.width);
    const c = to.getContext('2d');
    c.translate(to.width, 0);
    c.rotate(Math.PI / 2);
    c.drawImage(from, 0, 0);
    return to;
  };
  shot.photo = turned(shot.photo);
  shot.cut = undefined; // the person is looked for again, the right way up
  shot.person = null;
  fitShot(shot);
}

/* ── background removal: the engine and its small model are fetched the first time a photo is used ── */
const ENGINE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
let engine;
export function loadEngine() {
  engine ||= (async () => {
    const { ImageSegmenter, FilesetResolver } = await import(ENGINE + '/vision_bundle.mjs');
    return ImageSegmenter.createFromOptions(await FilesetResolver.forVisionTasks(ENGINE + '/wasm'), {
      baseOptions: { modelAssetPath: MODEL },
      runningMode: 'IMAGE',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  })();
  engine.catch(() => (engine = null)); // allow another try later
  return engine;
}
/** Evens out the outline: every point becomes the average of itself and its eight neighbours. */
function smooth(from, w) {
  const h = from.length / w;
  const to = new Float32Array(from.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0;
    let n = 0;
    for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) (sum += from[j * w + i]), n++;
    to[y * w + x] = sum / n;
  }
  return to;
}
/** Fills shot.cut with the person alone. Returns 'ok', 'noPerson' or 'failed'; the original photo stays usable. */
export async function removeBackground(shot) {
  try {
    const seg = await loadEngine();
    const { photo } = shot;
    const k = Math.min(1, 256 / Math.max(photo.width, photo.height)); // the size the model works at
    const small = sheet(photo.width * k, photo.height * k);
    small.getContext('2d').drawImage(photo, 0, 0, small.width, small.height);
    const result = seg.segment(small);
    const mask = result.confidenceMasks[0];
    const sure = smooth(smooth(mask.getAsFloat32Array(), mask.width), mask.width);
    const alpha = sheet(mask.width, mask.height);
    const ac = alpha.getContext('2d');
    const px = ac.createImageData(mask.width, mask.height);
    let person = 0;
    const rows = new Uint32Array(mask.height);
    for (let i = 0; i < sure.length; i++) {
      const t = Math.min(1, Math.max(0, (sure[i] - 0.3) / 0.4)); // soft edge
      px.data[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
      if (sure[i] > 0.5) (person++, rows[Math.floor(i / mask.width)]++);
    }
    shot.cut = null;
    if (person / sure.length < 0.03) return result.close?.(), 'noPerson';
    ac.putImageData(px, 0, 0);
    const out = sheet(photo.width, photo.height);
    const oc = out.getContext('2d');
    oc.drawImage(photo, 0, 0);
    oc.globalCompositeOperation = 'destination-in';
    oc.imageSmoothingQuality = 'high';
    oc.drawImage(alpha, 0, 0, out.width, out.height);
    shot.cut = out;
    // where the student is: the top of the head, and the sides of the head and shoulders just below it
    const top = rows.findIndex((n) => n > mask.width * 0.02);
    const from = top * mask.width;
    const headAndShoulders = Math.min(mask.height, top + Math.round(Math.max(...rows) * 1.3));
    let left = mask.width;
    let right = 0;
    for (let i = from; i < headAndShoulders * mask.width; i++) if (sure[i] > 0.5) (left = Math.min(left, i % mask.width)), (right = Math.max(right, i % mask.width));
    shot.person = { top: top / mask.height, left: left / mask.width, right: (right + 1) / mask.width };
    if (!shot.moved) fitShot(shot); // not placed by hand yet
    result.close?.();
    return 'ok';
  } catch (e) {
    console.warn('background removal', e);
    shot.cut = null;
    return 'failed';
  }
}

/**
 * The photo window: drag to move, pinch, wheel or slider to zoom, arrow keys too.
 * get() → { shot, avatar, tone } says what to draw. `view` is what the canvas shows, when it is more than the photo. Returns draw(), and draw.zoomBy(times) for buttons.
 */
export function photoWindow(canvas, slider, get, view = { ...FRAME, k: 2, paint: (c, { shot, avatar, tone }) => drawFrame(c, shot, avatar, tone) }) {
  canvas.width = view.w * view.k;
  canvas.height = view.h * view.k;
  const c = canvas.getContext('2d');
  const draw = () => {
    const { shot, ...look } = get();
    c.setTransform(view.k, 0, 0, view.k, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.clearRect(0, 0, view.w, view.h);
    view.paint(c, { shot, ...look });
    canvas.classList.toggle('movable', !!shot);
    canvas.tabIndex = shot ? 0 : -1;
    slider.min = shot?.useCut && shot.cut ? 0.6 : 1;
    if (shot) slider.value = shot.zoom;
  };
  const change = (fn) => {
    const { shot } = get();
    if (!shot) return;
    fn(shot);
    shot.moved = true;
    clampShot(shot);
    draw();
  };
  const zoomTo = (s, zoom) => { // keeps what is in the middle in the middle
    const k = Math.min(4, Math.max(+slider.min, zoom)) / s.zoom;
    s.ox *= k;
    s.oy *= k;
    s.zoom *= k;
  };
  const pts = new Map();
  let apart = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!get().shot) return;
    canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    apart = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const unit = view.w / canvas.getBoundingClientRect().width;
    const dx = (e.clientX - p[0]) * unit;
    const dy = (e.clientY - p[1]) * unit;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    change((s) => {
      if (pts.size === 1) return void ((s.ox += dx), (s.oy += dy));
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (apart) zoomTo(s, (s.zoom * d) / apart);
      apart = d;
    });
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => (pts.delete(e.pointerId), (apart = 0)));
  canvas.addEventListener('wheel', (e) => {
    if (!get().shot) return;
    e.preventDefault();
    change((s) => zoomTo(s, s.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06)));
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 40 : 12;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!move || !get().shot) return;
    e.preventDefault();
    change((s) => ((s.ox += move[0]), (s.oy += move[1])));
  });
  slider.addEventListener('input', () => change((s) => zoomTo(s, +slider.value)));
  draw.zoomBy = (times) => change((s) => zoomTo(s, s.zoom * times));
  return draw;
}

/** Sends a poster to WhatsApp and the like with its caption. Returns 'shared', 'saved' or 'cancelled'. */
export async function sharePoster(blob, filename, text, save) {
  const file = new File([blob], filename, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) {
    // WhatsApp often drops the words sent with a picture, so they are also copied, ready to paste
    navigator.clipboard?.writeText(text).catch(() => {});
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  }
  save(blob, filename);
  await navigator.clipboard?.writeText(text).catch(() => {});
  return 'saved';
}
