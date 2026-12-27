// The full results as one PDF: every item on A4 pages, section by section, with the first, second and third side by side in the
// colours of the posters. Pages are drawn by the browser, so Malayalam always joins correctly.
// Where certificate numbers are known (in the admin panel), every child has a button that opens their e-certificate.
// Positions are in units of 1/200 inch on a 1654 × 2339 sheet; K makes the drawing finer than that.
import { SARGAMELA } from './events.js';
import { PAPER, buildPdf } from './cert-pdf.js';
import { itemName } from './cert-render.js';
import { madrasaName } from './madrasas.js';
import { BLUE, INK, TONE, art, day, font, heavy, thin, toJpeg, toneOfPlace, write } from './poster-render.js';

const W = 1654;
const H = 2339;
const K = 1.3;
const PT = PAPER.a4.h / W; // the same in PDF points
const LEFT = 90;
const WIDE = W - LEFT * 2;
const ITEM = 372; // the width of the item's column; the three places share the rest
const COL = (WIDE - ITEM) / 3;
const FOOT = H - 128;
const T = {
  ml: { title: 'മത്സരഫലം', cert: 'ഇ-സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ്', tap: 'ബട്ടൺ തൊട്ടാൽ ഇ-സർട്ടിഫിക്കറ്റ് തുറക്കും', count: (n) => `${n} ഇനങ്ങൾ`, places: ['ഒന്നാം സ്ഥാനം', 'രണ്ടാം സ്ഥാനം', 'മൂന്നാം സ്ഥാനം'] },
  en: { title: 'Results', cert: 'Download e-certificate', tap: 'Tap a button to open the e-certificate', count: (n) => `${n} ${n === 1 ? 'item' : 'items'}`, places: ['First', 'Second', 'Third'] },
};
const NAME = heavy(33);
const TEXT = thin(27);
const BUTTON = { ...thin(25), high: 42, step: 52, inset: 46 };

/** Breaks text into lines of at most maxWidth. */
function wrap(c, text, o, maxWidth) {
  c.font = font(o.weight, o.size, o.face);
  const lines = [''];
  for (const word of String(text).trim().split(/\s+/)) {
    const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (lines.at(-1) && c.measureText(longer).width > maxWidth) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines.filter(Boolean);
}
/** Lines of text with how far each is below the one before it: [text, style, colour, step]. */
const cell = (c, parts, maxWidth) => parts.flatMap(([text, o, colour, gap]) => wrap(c, text, o, maxWidth).map((line, i) => [line, o, colour, o.size * 1.24 + (i ? 0 : gap)]));
const button = (text, link) => [text, BUTTON, BLUE, BUTTON.step, link];
const high = (lines) => lines.reduce((sum, l) => sum + l[3], lines.at(-1)?.[4] ? 14 : 0);
/** Writes the lines, and returns where the buttons are: { link, x, y, w, h }. */
function put(c, lines, x, y, maxWidth) {
  const links = [];
  for (const [text, o, colour, step, link] of lines) {
    y += step;
    if (!link) {
      write(c, text, x, y, { ...o, maxWidth }, colour);
      continue;
    }
    c.font = font(o.weight, o.size, o.face);
    const box = { link, x, y: y - 30, w: Math.min(maxWidth, c.measureText(text).width + o.inset + 18), h: o.high };
    c.fillStyle = '#e4ebf8';
    c.beginPath();
    c.roundRect(box.x, box.y, box.w, box.h, [0, box.h / 2, 0, 0]);
    c.fill();
    // an arrow down onto a line
    c.strokeStyle = BLUE;
    c.lineWidth = 3;
    c.beginPath();
    for (const [a, b, d, e] of [[24, 10, 24, 25], [17, 18, 24, 25], [31, 18, 24, 25], [15, 32, 33, 32]]) c.moveTo(box.x + a, box.y + b), c.lineTo(box.x + d, box.y + e);
    c.stroke();
    write(c, text, x + o.inset, y, { ...o, maxWidth: box.w - o.inset - 14 }, BLUE);
    links.push(box);
  }
  return links;
}

/** list: [{ item, entries }] in the order of the items, entries from entriesOf in poster-render.js; info: the public settings; linkOf(number) → the address of a certificate, or nothing. */
export async function resultsPdf(list, info, lang, linkOf) {
  const [logos, title] = await art();
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(W * K), height: Math.round(H * K) });
  const c = canvas.getContext('2d');
  c.scale(K, K);
  c.imageSmoothingQuality = 'high';
  const t = T[lang];
  const from = (e) => madrasaName(e.from, lang, info.madrasas);

  // what is on the pages is decided first, so that every page can say how many there are
  const START = 530;
  const AGAIN = 96;
  const HEAD = 104; // the line with the section and the three places
  const layout = (pad) => {
    const pages = [[]];
    let y = START;
    for (const s of SARGAMELA.categories) {
      const mine = list.filter((r) => SARGAMELA.events.find((e) => e[0] === r.item)[1] === s.id);
      mine.forEach((r, i) => {
        const cells = [1, 2, 3].map((p) => r.entries.filter((e) => +e.position === p).flatMap((e, j) => {
          const [big, small] = e.team ? [from(e), e.names.join(', ')] : [e.names[0], from(e)];
          const linked = linkOf && e.nos.every(Boolean);
          const words = cell(c, [[big, NAME, BLUE, j ? 16 : 0], ...(linked && e.team ? [] : [[small, TEXT, INK, 2]])], COL - 34);
          return linked ? [...words, ...e.nos.map((no, k) => button(e.team ? e.names[k] : t.cert, linkOf(no)))] : words;
        }));
        const name = cell(c, [[itemName(r.item, lang), NAME, INK, 0]], ITEM - 34);
        const tall = Math.max(high(name), ...cells.map(high)) + pad;
        const lead = i ? 0 : HEAD + (pages.at(-1).length ? 34 : 0);
        if (y + lead + tall > FOOT) pages.push([]), (y = AGAIN);
        if (!i || !pages.at(-1).length) {
          if (pages.at(-1).length) y += 34;
          pages.at(-1).push({ y, head: s[lang] });
          y += HEAD;
        }
        pages.at(-1).push({ y, tall, pad, name, cells });
        y += tall;
      });
    }
    return pages;
  };
  // rows come a little closer when only one or two would be left alone on the last page
  const pages = [28, 24, 20].map(layout).find((p) => p.length === 1 || p.at(-1).filter((r) => r.name).length > 2) || layout(28);

  const x = (p) => LEFT + ITEM + COL * p;
  const out = [];
  for (const [n, page] of pages.entries()) {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, W, H);
    if (!n) {
      c.drawImage(title, LEFT - 6, 84, 560, (560 * title.height) / title.width);
      const lh = (430 * logos.height) / logos.width;
      c.drawImage(logos, W - LEFT - 430, 84 + ((560 * title.height) / title.width - lh) / 2, 430, lh);
      write(c, t.title, LEFT, 428, heavy(150, { maxWidth: 900 }), BLUE);
      const lines = [lang === 'en' ? info.footer : info.complex, [day(info.date, lang), (info.venue || '').trim().replace(/\s*\n\s*/g, ', ')].filter(Boolean).join('  ·  '), t.count(list.length), linkOf && t.tap].filter(Boolean);
      lines.forEach((text, i) => write(c, text, x(1), 428 - (lines.length - 1 - i) * 48, thin(38, { maxWidth: COL * 2 }), INK));
    }
    const links = [];
    for (const r of page) {
      if (r.head) {
        write(c, r.head, LEFT, r.y + 58, heavy(56, { maxWidth: ITEM - 24 }), BLUE);
        t.places.forEach((text, p) => {
          c.fillStyle = TONE[toneOfPlace(p + 1)].block;
          c.beginPath();
          c.roundRect(x(p), r.y, COL, HEAD - 24, [0, 40, 0, 0]);
          c.fill();
          write(c, String(p + 1), x(p) + 18, r.y + 59, heavy(56), '#fff');
          write(c, text, x(p) + 66, r.y + 54, thin(34, { maxWidth: COL - 100 }), '#fff');
        });
        continue;
      }
      put(c, r.name, LEFT, r.y + 2, ITEM - 34);
      r.cells.forEach((lines, p) => links.push(...put(c, lines, x(p) + 18, r.y + 2, COL - 34)));
      c.fillStyle = '#d9d6d0';
      c.fillRect(LEFT, r.y + r.tall - r.pad * 0.36, WIDE, 1.5);
    }
    write(c, lang === 'en' ? info.footer : info.complex, LEFT, H - 62, thin(27, { maxWidth: 900 }), INK);
    c.textAlign = 'right';
    c.fillStyle = INK;
    c.fillText(`${n + 1} / ${pages.length}`, W - LEFT, H - 62);
    c.textAlign = 'left';
    const data = new Uint8Array(await (await toJpeg(canvas)).arrayBuffer());
    out.push([{ image: { kind: 'jpeg', data, pxW: canvas.width, pxH: canvas.height }, x: 0, y: 0, w: PAPER.a4.h, h: PAPER.a4.w }, ...links.map((l) => ({ link: l.link, x: l.x * PT, y: l.y * PT, w: l.w * PT, h: l.h * PT }))]);
  }
  return buildPdf(out, 'Madrasa Sargamela Results', { w: PAPER.a4.h, h: PAPER.a4.w, bare: true });
}
