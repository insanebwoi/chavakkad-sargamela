// Winners' photos for the posters: opening, removing the background and positioning.
// Everything happens on the person's own device; a photo is never uploaded.
import { FRAME, clampShot, drawFrame } from './poster-render.js';

const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

/** A chosen file → a photo ready to place. Throws an Error with code 'notImage' or 'badImage'. */
export async function openPhoto(file) {
  const fail = (code) => Object.assign(new Error(code === 'notImage' ? 'That is not a photo. Choose a JPG or PNG.' : 'That photo could not be opened. Choose another one.'), { code });
  if (file.type && !file.type.startsWith('image/')) throw fail('notImage');
  let src;
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw fail('badImage');
  }
  const k = Math.min(1, 1600 / Math.max(src.width, src.height));
  const photo = sheet(src.width * k, src.height * k);
  const c = photo.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(src, 0, 0, photo.width, photo.height);
  src.close?.();
  // faces sit in the upper part of a portrait, so it starts a little above the centre
  const spare = photo.height * Math.max(FRAME.w / photo.width, FRAME.h / photo.height) - FRAME.h;
  return { photo, cut: undefined, useCut: true, zoom: 1, ox: 0, oy: Math.max(0, spare / 2) * 0.35 };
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
    const sure = mask.getAsFloat32Array();
    const alpha = sheet(mask.width, mask.height);
    const ac = alpha.getContext('2d');
    const px = ac.createImageData(mask.width, mask.height);
    let person = 0;
    let across = 0;
    for (let i = 0; i < sure.length; i++) {
      const t = Math.min(1, Math.max(0, (sure[i] - 0.3) / 0.4)); // soft edge
      px.data[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
      if (sure[i] > 0.5) (person++, (across += i % mask.width));
    }
    result.close?.();
    shot.cut = null;
    if (person / sure.length < 0.05) return 'noPerson';
    ac.putImageData(px, 0, 0);
    const out = sheet(photo.width, photo.height);
    const oc = out.getContext('2d');
    oc.drawImage(photo, 0, 0);
    oc.globalCompositeOperation = 'destination-in';
    oc.imageSmoothingQuality = 'high';
    oc.drawImage(alpha, 0, 0, out.width, out.height);
    shot.cut = out;
    if (shot.zoom === 1 && !shot.ox) {
      // not moved by hand yet: a wide photo is moved so the person stands in the middle
      shot.ox = (0.5 - across / person / mask.width) * photo.width * Math.max(FRAME.w / photo.width, FRAME.h / photo.height);
      clampShot(shot);
    }
    return 'ok';
  } catch (e) {
    console.warn('background removal', e);
    shot.cut = null;
    return 'failed';
  }
}

/**
 * The photo window: drag to move, pinch, wheel or slider to zoom, arrow keys too.
 * get() → { shot, avatar, tone } says what to draw. Returns draw().
 */
export function photoWindow(canvas, slider, get) {
  canvas.width = FRAME.w * 2;
  canvas.height = FRAME.h * 2;
  const c = canvas.getContext('2d');
  const draw = () => {
    const { shot, avatar, tone } = get();
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.clearRect(0, 0, FRAME.w, FRAME.h);
    drawFrame(c, shot, avatar, tone);
    canvas.classList.toggle('movable', !!shot);
    canvas.tabIndex = shot ? 0 : -1;
    if (shot) slider.value = shot.zoom;
  };
  const change = (fn) => {
    const { shot } = get();
    if (!shot) return;
    fn(shot);
    clampShot(shot);
    draw();
  };
  const zoomTo = (s, zoom) => { // keeps what is in the middle in the middle
    const k = Math.min(3, Math.max(1, zoom)) / s.zoom;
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
    const unit = FRAME.w / canvas.getBoundingClientRect().width;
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
