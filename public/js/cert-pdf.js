/**
 * PDF writer: certificate pages built from placed pictures, no dependencies (from the GEN M Certificate Maker).
 *
 * A picture is one of
 *   { kind: 'jpeg', data, pxW, pxH }               the background, shared by every page
 *   { kind: 'mask', rgb: [r,g,b], alpha, pxW, pxH } one colour shaped by an alpha mask: every line of text
 *   { kind: 'rgba', color, alpha, pxW, pxH }        a see-through picture: signatures and seal
 * (alpha and color are zlib-compressed). Text is drawn by the browser, so Malayalam always joins correctly.
 * A page is a list of { image, x, y, w, h, opacity? } in points from its top-left corner.
 * { link, x, y, w, h } makes that part of the page open a web address when it is tapped.
 * paper is a4() or one of PAPER, for a certificate; with paper.bare the pages are the paper itself, and nothing is moved.
 */

/** The size of the certificate, 11 × 7.8 inches, in PDF points. tools/build_tiles.py has the same size for the press. */
export const PAGE = { w: 11 * 72, h: 7.8 * 72 };
/**
 * The paper in the printer. The certificate is near its right edge, the side that goes into the team's printer first, with only
 * the margin chosen in Print there; from top to bottom it is in the middle. The rest of the unused paper is on the left.
 */
export const PAPER = { a4: { w: (297 / 25.4) * 72, h: (210 / 25.4) * 72 }, own: PAGE };
/** A4 with a margin on the right, in mm. */
export const a4 = (mm) => ({ ...PAPER.a4, margin: (mm / 25.4) * 72 });

        

/** zlib (RFC 1950) compression, which is what PDF's FlateDecode reads. */
export async function deflate(data) {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function buildPdf(pages, title = 'Certificates', paper = PAGE) {
  const left = paper.bare ? 0 : paper.w - PAGE.w - (paper.margin || 0);
  const foot = paper.bare ? paper.h - PAGE.h : (paper.h - PAGE.h) / 2;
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
  for (const draws of pages) {
    const pageId = alloc();
    const contentId = alloc();
    pageIds.push(pageId);
    const xo = [];
    const gs = [];
    const links = [];
    let ops = '';
    draws.forEach((d, i) => {
      if (d.link) {
        const at = [left + d.x, foot + PAGE.h - d.y - d.h, left + d.x + d.w, foot + PAGE.h - d.y].map(fmt).join(' ');
        links.push(`<< /Type /Annot /Subtype /Link /Rect [${at}] /Border [0 0 0] /A << /S /URI /URI (${esc(d.link)}) >> >>`);
        return;
      }
      const id = imageId(d.image);
      xo.push(`/Im${i} ${id} 0 R`);
      let g = '';
      if (d.opacity !== undefined && d.opacity < 1) {
        gs.push(`/G${i} << /Type /ExtGState /CA ${fmt(d.opacity)} /ca ${fmt(d.opacity)} >>`);
        g = `/G${i} gs `;
      }
      const yb = foot + PAGE.h - d.y - d.h;
      ops += `q ${g}${fmt(d.w)} 0 0 ${fmt(d.h)} ${fmt(left + d.x)} ${fmt(yb)} cm /Im${i} Do Q\n`;
    });
    stream(contentId, '', ops);
    obj(pageId, () =>
      push(
        `<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 ${fmt(paper.w)} ${fmt(paper.h)}] /Contents ${contentId} 0 R ` +
          `/Resources << /XObject << ${xo.join(' ')} >>${gs.length ? ` /ExtGState << ${gs.join(' ')} >>` : ''} >>${links.length ? ` /Annots [${links.join(' ')}]` : ''} >>`,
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
