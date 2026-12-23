/**
 * PDF writer: A4 landscape pages built from placed pictures, no dependencies (from the GEN M Certificate Maker).
 *
 * A picture is one of
 *   { kind: 'jpeg', data, pxW, pxH }               the background, shared by every page
 *   { kind: 'mask', rgb: [r,g,b], alpha, pxW, pxH } one colour shaped by an alpha mask: every line of text
 *   { kind: 'rgba', color, alpha, pxW, pxH }        a see-through picture: signatures and seal
 * (alpha and color are zlib-compressed). Text is drawn by the browser, so Malayalam always joins correctly.
 * A page is a list of { image, x, y, w, h, opacity? } in points from its top-left corner.
 * { link, x, y, w, h } makes that part of the page open a web address when it is tapped.
 */

/** A4 landscape in PDF points. */
export const A4L = { w: 841.89, h: 595.28 };

        

/** zlib (RFC 1950) compression, which is what PDF's FlateDecode reads. */
export async function deflate(data) {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function buildPdf(pages, title = 'Certificates') {
  const enc = new TextEncoder();
  const parts = [];
  let offset = 0;
  const offsets = [];
  const push = (b) => {
    const u = typeof b === 'string' ? enc.encode(b) : b;
    parts.push(u);
    offset += u.length;
  };
  let next = 1;
  const alloc = () => next++;
  const obj = (n, body) => {
    offsets[n] = offset;
    push(`${n} 0 obj\n`);
    body();
    push('\nendobj\n');
  };
  const stream = (n, dict, data) => {
    const u = typeof data === 'string' ? enc.encode(data) : data;
    obj(n, () => {
      push(`<< ${dict} /Length ${u.length} >>\nstream\n`);
      push(u);
      push('\nendstream');
    });
  };

  push('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  const catalog = alloc();
  const pageTree = alloc();
  const info = alloc();

  // Colour planes for the masked text images: one flat colour at the mask's size, which compresses
  // to almost nothing. (A 1×1 plane stretched under a larger mask is legal PDF but not every printer
  // driver honours it.)
  const planes = new Map();
  for (const img of new Set(pages.flat().flatMap((d) => d.image || []))) {
    if (img.kind !== 'mask') continue;
    const key = `${img.pxW}x${img.pxH}:${img.rgb.join(',')}`;
    if (planes.has(key)) continue;
    const raw = new Uint8Array(img.pxW * img.pxH * 3);
    for (let i = 0; i < raw.length; i += 3) raw.set(img.rgb, i);
    planes.set(key, await deflate(raw));
  }

  // Images are written once each, however many pages use them (the base design is shared).
  const imageIds = new Map();
  const imageId = (img) => {
    let id = imageIds.get(img);
    if (id) return id;
    id = alloc();
    imageIds.set(img, id);
    if (img.kind === 'jpeg') {
      stream(id, `/Type /XObject /Subtype /Image /Width ${img.pxW} /Height ${img.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, img.data);
    } else {
      const smask = alloc();
      stream(smask, `/Type /XObject /Subtype /Image /Width ${img.pxW} /Height ${img.pxH} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode`, img.alpha);
      const plane = img.kind === 'rgba' ? img.color : planes.get(`${img.pxW}x${img.pxH}:${img.rgb.join(',')}`);
      stream(id, `/Type /XObject /Subtype /Image /Width ${img.pxW} /Height ${img.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask ${smask} 0 R`, plane);
    }
    return id;
  };

  const pageIds = [];
  const fmt = (v) => (Math.round(v * 1000) / 1000).toString();
  const esc = (s) => s.replace(/[\\()]/g, (c) => '\\' + c).replace(/[^\x20-\x7e]/g, '?');
  const annot = (d) => `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${[d.x, A4L.h - d.y - d.h, d.x + d.w, A4L.h - d.y].map(fmt).join(' ')}] /A << /S /URI /URI (${esc(d.link)}) >> >>`;
  for (const draws of pages) {
    const pageId = alloc();
    const contentId = alloc();
    pageIds.push(pageId);
    const xo = [];
    const gs = [];
    let ops = '';
    const links = draws.filter((d) => d.link);
    draws.forEach((d, i) => {
      if (d.link) return;
      const id = imageId(d.image);
      xo.push(`/Im${i} ${id} 0 R`);
      let g = '';
      if (d.opacity !== undefined && d.opacity < 1) {
        gs.push(`/G${i} << /Type /ExtGState /CA ${fmt(d.opacity)} /ca ${fmt(d.opacity)} >>`);
        g = `/G${i} gs `;
      }
      const yb = A4L.h - d.y - d.h;
      ops += `q ${g}${fmt(d.w)} 0 0 ${fmt(d.h)} ${fmt(d.x)} ${fmt(yb)} cm /Im${i} Do Q\n`;
    });
    stream(contentId, '', ops);
    obj(pageId, () =>
      push(
        `<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 ${A4L.w} ${A4L.h}] /Contents ${contentId} 0 R ` +
          `/Resources << /XObject << ${xo.join(' ')} >>${gs.length ? ` /ExtGState << ${gs.join(' ')} >>` : ''} >>` +
          (links.length ? ` /Annots [${links.map(annot).join(' ')}]` : '') +
          ' >>',
      ),
    );
  }
  obj(catalog, () => push(`<< /Type /Catalog /Pages ${pageTree} 0 R /ViewerPreferences << /PrintScaling /None >> >>`));
  obj(pageTree, () => push(`<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((p) => `${p} 0 R`).join(' ')}] >>`));
  obj(info, () => push(`<< /Title (${esc(title)}) /Producer (Sargamela Certificates) >>`));

  const xref = offset;
  push(`xref\n0 ${next}\n0000000000 65535 f \n`);
  for (let i = 1; i < next; i++) push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${next} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
