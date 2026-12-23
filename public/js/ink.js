// A photo or scan of a signature or seal on white paper → a see-through picture of the ink alone.
const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export async function inkOnly(file, size = 640) {
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('That file is not a picture this browser can open. Use a JPG or PNG.');
  }
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * s));
  const h = Math.max(1, Math.round(bmp.height * s));
  const c = sheet(w, h);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(bmp, 0, 0, w, h);
  const img = x.getImageData(0, 0, w, h);
  const d = img.data;
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 20) clear++;

  if (clear < w * h * 0.1) {
    // How bright the paper is in each part of the photo (it is rarely lit evenly), as a soft map.
    const n = 10;
    const map = sheet(n, n);
    const mx = map.getContext('2d');
    for (let gy = 0; gy < n; gy++)
      for (let gx = 0; gx < n; gx++) {
        const seen = [];
        const x1 = Math.max(((gx + 1) * w) / n, (gx * w) / n + 1), y1 = Math.max(((gy + 1) * h) / n, (gy * h) / n + 1);
        for (let py = Math.floor((gy * h) / n); py < y1 && py < h; py += 3) for (let px = Math.floor((gx * w) / n); px < x1 && px < w; px += 3) seen.push(lum(d, (py * w + px) * 4));
        const v = Math.round(seen.sort((a, b) => a - b)[Math.floor(seen.length * 0.9)] ?? 255);
        mx.fillStyle = `rgb(${v},${v},${v})`;
        mx.fillRect(gx, gy, 1, 1);
      }
    const big = sheet(w, h);
    const bx = big.getContext('2d');
    bx.imageSmoothingQuality = 'high';
    bx.drawImage(map, 0, 0, w, h);
    const paper = bx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < d.length; i += 4) {
      const p = paper[i] || 255;
      const a = Math.min(1, Math.max(0, (p * 0.88 - lum(d, i)) / (p * 0.4)));
      d[i + 3] = Math.round(a * 255);
    }
    x.putImageData(img, 0, 0);
  }

  // trim to the ink
  let l = w, t = h, r = -1, b = -1;
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) if (d[(py * w + px) * 4 + 3] > 60) (l = Math.min(l, px)), (r = Math.max(r, px)), (t = Math.min(t, py)), (b = Math.max(b, py));
  if (r < l) throw new Error('No ink was found in that picture. Use a clear photo on white paper.');
  for (let max = size; ; max *= 0.8) {
    const k = Math.min(1, max / Math.max(r - l + 1, b - t + 1));
    const out = sheet(Math.max(1, Math.round((r - l + 1) * k)), Math.max(1, Math.round((b - t + 1) * k)));
    const o = out.getContext('2d');
    o.imageSmoothingQuality = 'high';
    o.drawImage(c, l, t, r - l + 1, b - t + 1, 0, 0, out.width, out.height);
    const url = out.toDataURL('image/png');
    if (url.length < 550_000 || max < 150) return url;
  }
}
