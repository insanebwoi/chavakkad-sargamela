// The Results tab: for every item with winners, whether the public sees its result, and its photo from the event.
import { SARGAMELA } from './events.js';
import { certLink, itemName, categoryName, save, safeName } from './cert-render.js';
import { TOP, caption, cutPhoto, entriesOf, mark, paintResults, resultOver, toJpeg } from './poster-render.js';
import { drawFramed } from './frame-render.js';
import { resultsPdf } from './results-pdf.js';
import { fitShot, openPhoto, photoWindow, sharePoster, turnShot } from './photo.js';

/** results(): how each item stands; keep(change…): saves changes to them; photoOf(item, v) → the photo as a data URL. */
export function resultsTab({ $, esc, toast, records, info, results, keep, keepFrame, photoOf }) {
  let item = '';
  let side = 'names'; // the poster is shown without the photo, or with it: 'photo'
  let turn = 0;
  const NONE = { show: false, showPhoto: false, photo: '' };
  const state = (i) => results()[i] || NONE;
  const listed = () => {
    const have = new Set(records().filter((r) => r.position).map((r) => r.item));
    return SARGAMELA.events.map((e) => e[0]).filter((i) => have.has(i) || state(i).photo);
  };
  const entries = (i = item) => entriesOf(records(), i, info().madrasas);
  const pictures = new Map(); // version → the photo, opened
  async function picture(i) {
    const { photo } = state(i);
    if (!pictures.has(photo)) {
      const img = new Image();
      img.src = await photoOf(i, photo);
      await img.decode();
      pictures.set(photo, img);
    }
    return pictures.get(photo);
  }

  function row(i) {
    const s = state(i);
    const e = entries(i);
    const who = e.map((x) => `${{ 1: '1st', 2: '2nd', 3: '3rd' }[x.position]} ${x.team ? x.from : x.names[0]}`).join(' · ');
    return `<div class="res${i === item ? ' now' : ''}" data-i="${i}">
      <button type="button" class="res-name" data-do="pick" aria-pressed="${i === item}"><b>${esc(itemName(i))}</b><small>${esc(who || 'No 1st, 2nd or 3rd yet')}</small></button>
      <label class="check"><input type="checkbox" data-do="show"${s.show ? ' checked' : ''}${e.length ? '' : ' disabled'}><span>Show results</span></label>
      ${s.photo ? `<label class="check"><input type="checkbox" data-do="showPhoto"${s.showPhoto ? ' checked' : ''}${s.show ? '' : ' disabled'}><span>Show photo</span></label>` : '<button type="button" class="plain" data-do="photo">Add photo</button>'}</div>`;
  }
  let drawn = '';
  function render() {
    const all = listed();
    if (!all.includes(item)) item = all[0] || '';
    if (!state(item).photo) side = 'names';
    $('res-frame').checked = !!info().frame;
    const html = all.length
      ? SARGAMELA.categories.map((c) => {
          const mine = all.filter((i) => SARGAMELA.events.find((e) => e[0] === i)[1] === c.id);
          const ready = mine.filter((i) => entries(i).length);
          const on = ready.length && ready.every((i) => state(i).show);
          return mine.length ? `<div class="res-head"><h3>${c.en}</h3>${ready.length ? `<button type="button" class="plain" data-all="${c.id}" data-on="${on ? '' : 1}">${on ? 'Hide all results' : 'Show all results'}</button>` : ''}</div>${mine.map(row).join('')}` : '';
        }).join('')
      : '<p class="empty">Items appear here once a 1st, 2nd or 3rd is saved in “Add students”.</p>';
    if (html !== drawn) {
      // the same button or box keeps the keyboard's place
      const at = document.activeElement?.closest?.('#res-items') && [document.activeElement.closest('.res')?.dataset.i, document.activeElement.dataset.do, document.activeElement.dataset.all];
      $('res-items').innerHTML = drawn = html;
      if (at) $('res-items').querySelector(at[2] ? `[data-all="${at[2]}"]` : `[data-i="${at[0]}"] [data-do="${at[1]}"]`)?.focus();
    }
    const n = all.filter((i) => state(i).show).length;
    $('res-count').textContent = all.length ? `${n} of ${all.length} ${all.length === 1 ? 'item' : 'items'} public` : '';
    $('res-full').hidden = !all.some((i) => entries(i).length);
    $('res-acts').hidden = $('poster-sheet').hidden = !item;
    if (!item) return;
    const s = state(item);
    $('res-sides').hidden = !s.photo;
    for (const b of $('res-sides').children) b.setAttribute('aria-pressed', b.dataset.side === side);
    $('res-photo').textContent = s.photo ? 'Change photo' : 'Add photo';
    $('res-remove').hidden = !s.photo;
    $('res-title').textContent = `${itemName(item)}, ${categoryName(item)}`;
    preview();
  }
  async function make(canvas) {
    await paintResults(canvas, item, entries(), info(), side === 'photo' ? await picture(item) : null);
  }
  async function preview() {
    const mine = ++turn;
    try {
      const canvas = document.createElement('canvas');
      await make(canvas);
      if (mine !== turn || $('res').hidden) return;
      const c = $('poster-sheet').getContext('2d');
      c.drawImage(canvas, 0, 0);
    } catch (e) {
      if (mine === turn) toast(e.message, true);
    }
  }

  const guard = (fn) => async (e) => {
    try {
      await fn(e);
    } catch (err) {
      console.error(err);
      toast(err.message, true);
      render();
    }
  };
  $('res-items').addEventListener('click', guard(async (e) => {
    const all = e.target.closest('[data-all]');
    if (all) {
      const show = !!all.dataset.on;
      const mine = listed().filter((i) => SARGAMELA.events.find((x) => x[0] === i)[1] === all.dataset.all && entries(i).length && state(i).show !== show);
      return keep(...mine.map((i) => ({ item: i, show })));
    }
    const act = e.target.closest('button[data-do]')?.dataset.do;
    if (!act) return;
    item = e.target.closest('.res').dataset.i;
    if (act === 'pick') side = state(item).photo ? 'photo' : 'names';
    render();
    if (act === 'photo') choose();
  }));
  $('res-items').addEventListener('change', guard(async (e) => {
    const what = e.target.dataset.do;
    item = e.target.closest('.res').dataset.i;
    if (what === 'showPhoto') side = e.target.checked ? 'photo' : 'names';
    await keep({ item, [what]: e.target.checked });
  }));
  $('res-sides').addEventListener('click', (e) => {
    if (e.target.dataset.side) (side = e.target.dataset.side), render();
  });

  /* the photo: moved about right on the poster, then cut to its window */
  let target = '';
  let shot = null;
  let top = null;
  const choose = () => (($('res-file').value = ''), $('res-file').click());
  const drawIt = photoWindow($('ev-sheet'), $('ev-zoom'), () => ({ shot }), { w: 1620, h: 2025, k: 0.6, paint: (c, look) => drawFramed(c, look.shot, top) });
  $('res-photo').addEventListener('click', choose);
  $('ev-change').addEventListener('click', choose);
  $('res-file').addEventListener('change', guard(async () => {
    const file = $('res-file').files[0];
    if (!file || !item) return;
    toast('Opening the photo…');
    const [next, over] = await Promise.all([openPhoto(file, TOP, 2600), resultOver(item, entries(), info())]);
    toast('');
    [target, shot, top] = [item, next, over];
    $('ev-title').textContent = `${itemName(target)}, ${categoryName(target)}`;
    if (!$('ev-box').open) $('ev-box').showModal();
    drawIt();
  }));
  $('ev-less').addEventListener('click', () => drawIt.zoomBy(1 / 1.1));
  $('ev-more').addEventListener('click', () => drawIt.zoomBy(1.1));
  $('ev-fit').addEventListener('click', () => (fitShot(shot), drawIt()));
  $('ev-turn').addEventListener('click', () => (turnShot(shot), drawIt()));
  $('ev-cancel').addEventListener('click', () => $('ev-box').close());
  $('ev-box').addEventListener('close', () => (shot = top = null));
  $('ev-done').addEventListener('click', guard(async () => {
    const v = [...crypto.getRandomValues(new Uint32Array(2))].map((n) => n.toString(36)).join('').padEnd(8, '0');
    const data = cutPhoto(shot);
    $('ev-box').close();
    [item, side] = [target, 'photo'];
    await keep({ item, photo: { v, data } });
    toast('The photo is saved. The public sees it only after you tick Show photo.');
  }));
  $('res-remove').addEventListener('click', guard(async () => {
    if (!confirm(`Remove the photo of ${itemName(item)}? It cannot be brought back.`)) return;
    await keep({ item, photo: null });
  }));

  $('res-frame').addEventListener('change', guard(() => keepFrame($('res-frame').checked)));

  /* out */
  $('res-pdf').addEventListener('click', guard(async () => {
    const b = $('res-pdf');
    b.disabled = true;
    try {
      const list = listed().filter((i) => entries(i).length).map((i) => ({ item: i, entries: entries(i) }));
      save(await resultsPdf(list, info(), 'ml', (no) => certLink({ no }, info())), 'Madrasa Sargamela Results.pdf');
    } finally {
      b.disabled = false;
    }
  }));
  const name = () => safeName(`Sargamela Results - ${itemName(item)} ${categoryName(item)}`) + '.jpg';
  const poster = async () => {
    const canvas = document.createElement('canvas');
    await make(canvas);
    return toJpeg(canvas);
  };
  $('res-download').addEventListener('click', guard(async () => save(await poster(), name())));
  $('res-share').addEventListener('click', guard(async () => {
    const text = caption(info(), [`*${itemName(item, 'ml')} · ${categoryName(item, 'ml')}*`, ...entries().map((e) => `${mark(e.position)} ${e.big}${e.small ? ' – ' + e.small : ''}`)], 'ml');
    if ((await sharePoster(await poster(), name(), text, save)) === 'saved') toast('The poster is downloaded and the message is copied. Attach both in WhatsApp.');
  }));
  return { render };
}
