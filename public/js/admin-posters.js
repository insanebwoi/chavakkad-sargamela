// The Posters tab: a results poster for one item, filled in from the saved certificates.
import { SARGAMELA } from './events.js';
import { itemName, categoryName, save, safeName } from './cert-render.js';
import { madrasaName } from './madrasas.js';
import { paintResults, toJpeg, avatarFor, isGroup, drawFrame, toneOfPlace, withMadrasa, FRAME, MOST, caption, mark } from './poster-render.js';
import { openPhoto, removeBackground, loadEngine, photoWindow, sharePoster, fitShot, turnShot, showCut } from './photo.js';

export function postersTab({ $, esc, toast, copy, records, info, toSettings }) {
  let item = '';
  let turn = 0;
  let filled = ''; // what the message was last written from, so typing in it is not lost
  const shots = new Map(); // entry key → photo
  const off = new Set(); // entries the person unticked

  /** Winners with a position, in order. A group's children from one madrasa are one entry: the team. */
  function entries() {
    const out = new Map();
    for (const r of records()) {
      if (r.item !== item || !r.position) continue;
      const key = isGroup(item) ? `${item}|${r.position}|${r.madrasa}` : r.no;
      const e = out.get(key) || { key, position: r.position, madrasa: withMadrasa(madrasaName(r.madrasa, 'ml', info().madrasas)), names: [] };
      e.names.push(r.name);
      out.set(key, e);
    }
    return [...out.values()].sort((a, b) => a.position - b.position).map((e) => {
      const team = isGroup(item) && e.names.length > 1;
      return { ...e, big: team ? e.madrasa : e.names[0], small: team ? (e.names.length <= 3 ? e.names.join(', ') : '') : e.madrasa, shot: shots.get(e.key) || null };
    });
  }
  const chosen = () => entries().filter((e) => !off.has(e.key)).slice(0, MOST);

  function render() {
    const have = new Set(records().filter((r) => r.position).map((r) => r.item));
    if (!have.has(item)) item = SARGAMELA.events.find((e) => have.has(e[0]))?.[0] || '';
    $('p-nodate').hidden = !!info().date;
    $('p-items').innerHTML = have.size
      ? SARGAMELA.categories.map((c) => {
          const list = SARGAMELA.events.filter((e) => e[1] === c.id && have.has(e[0]));
          return list.length ? `<h3>${c.en}</h3><div class="pick">${list.map((e) => `<button type="button" data-i="${e[0]}" aria-pressed="${e[0] === item}"><small>${e[0]}</small>${esc(e[3])}</button>`).join('')}</div>` : '';
        }).join('')
      : '<p class="empty">Items appear here once their students are saved in “Add students”.</p>';
    $('p-box').hidden = !item;
    $('poster-sheet').hidden = !item;
    if (!item) return;
    $('p-title').textContent = `${itemName(item)}, ${categoryName(item)}`;
    const all = entries();
    const on = chosen();
    $('p-entries').innerHTML = all.map((e, i) => `<div class="entry" data-n="${i}">
      <input type="checkbox"${on.some((x) => x.key === e.key) ? ' checked' : ''} aria-label="Show ${esc(e.big)} on the poster">
      <canvas width="112" height="140" data-do="${e.shot ? 'crop' : 'photo'}"></canvas>
      <div><b>${esc(e.big)}</b><small>${{ 1: 'First', 2: 'Second', 3: 'Third' }[e.position]}${e.small ? ' · ' + esc(e.small) : ''}</small>
        <div class="acts"><button type="button" data-do="photo">${e.shot ? 'Change photo' : 'Add photo'}</button>${e.shot ? '<button type="button" data-do="crop">Crop</button><button type="button" class="del" data-do="drop">Remove</button>' : ''}</div></div></div>`).join('');
    all.forEach((e, i) => {
      const c = $('p-entries').children[i].querySelector('canvas').getContext('2d');
      c.scale(112 / FRAME.w, 140 / FRAME.h);
      drawFrame(c, e.shot, avatarFor(item), toneOfPlace(e.position));
    });
    $('p-note').textContent = all.length > MOST ? `A poster holds up to ${MOST}. Untick some to choose who is shown.` : '';
    for (const id of ['p-share', 'p-download', 'p-copy']) $(id).disabled = !on.length;
    const text = caption(info(), [`*${itemName(item, 'ml')} · ${categoryName(item, 'ml')}*`, ...on.map((e) => `${mark(e.position)} ${e.big}${e.small ? ' – ' + e.small : ''}`)], 'ml');
    if (text !== filled) $('p-caption').value = filled = text;
    preview(on);
  }
  async function preview(rows) {
    const mine = ++turn;
    try {
      const canvas = document.createElement('canvas');
      await paintResults(canvas, item, rows, info());
      if (mine === turn) $('poster-sheet').getContext('2d').drawImage(canvas, 0, 0);
    } catch (e) {
      toast(e.message, true);
    }
  }

  $('p-dates').addEventListener('click', toSettings);
  $('p-items').addEventListener('click', (e) => {
    const i = e.target.closest('[data-i]')?.dataset.i;
    if (i) (item = i), render();
  });

  /* photos */
  let target = null;
  const entryOf = (el) => entries()[el.closest('.entry')?.dataset.n];
  $('p-entries').addEventListener('change', (e) => {
    const entry = entryOf(e.target);
    if (!entry) return;
    if (!e.target.checked) off.add(entry.key);
    else {
      off.delete(entry.key);
      if (!chosen().some((x) => x.key === entry.key)) toast(`Untick someone first: a poster holds up to ${MOST}.`, true);
    }
    render();
  });
  $('p-entries').addEventListener('click', (e) => {
    const act = e.target.dataset.do;
    if (!act) return;
    target = entryOf(e.target);
    if (act === 'photo') choose();
    else if (act === 'crop') crop();
    else shots.delete(target.key), render();
  });
  const drawCrop = photoWindow($('crop'), $('crop-zoom'), () => ({ shot: target && shots.get(target.key), avatar: 'common', tone: toneOfPlace(target?.position || 1) }));
  function choose() {
    loadEngine().catch(() => {}); // so it is ready by the time a photo is chosen
    $('p-file').value = ''; // the same photo can be chosen again
    $('p-file').click();
  }
  function crop() {
    const shot = shots.get(target.key);
    $('crop-turn').disabled = shot.cut === undefined; // still looking for the person
    $('crop-cut').disabled = !shot.cut;
    $('crop-cut').checked = !!shot.cut && shot.useCut;
    $('crop-cut-text').textContent = { undefined: 'Removing the background…', ok: 'Remove the background', noPerson: 'No person was found, so the background stays', failed: 'The background could not be removed' }[shot.how];
    if (!$('crop-box').open) $('crop-box').showModal();
    drawCrop();
  }
  $('p-file').addEventListener('change', async () => {
    const file = $('p-file').files[0];
    if (!file || !target) return;
    const { key } = target;
    toast('Opening the photo…');
    try {
      const shot = await openPhoto(file);
      shots.set(key, shot);
      toast('');
      await cut(key, shot);
    } catch (e) {
      if ($('crop-box').open) $('crop-cut-text').textContent = e.message; // the message would be behind the window
      else toast(e.message, true);
    }
  });
  /** Opens the crop window at once and finds the person meanwhile. */
  async function cut(key, shot) {
    shot.how = undefined;
    crop();
    shot.how = await removeBackground(shot);
    if (shots.get(key) !== shot) return;
    if ($('crop-box').open && target.key === key) crop();
    else render();
  }
  $('crop-less').addEventListener('click', () => drawCrop.zoomBy(1 / 1.1));
  $('crop-more').addEventListener('click', () => drawCrop.zoomBy(1.1));
  $('crop-fit').addEventListener('click', () => (fitShot(shots.get(target.key)), drawCrop()));
  $('crop-turn').addEventListener('click', () => {
    const shot = shots.get(target.key);
    turnShot(shot);
    cut(target.key, shot);
  });
  $('crop-change').addEventListener('click', choose);
  $('crop-cut').addEventListener('change', () => {
    showCut(shots.get(target.key), $('crop-cut').checked);
    drawCrop();
  });
  $('crop-done').addEventListener('click', () => $('crop-box').close());
  $('crop-box').addEventListener('close', render);

  /* out */
  const name = () => safeName(`Sargamela Results - ${itemName(item)} ${categoryName(item)}`) + '.jpg';
  async function make() {
    const canvas = document.createElement('canvas');
    await paintResults(canvas, item, chosen(), info());
    return toJpeg(canvas);
  }
  const guard = (id, fn) => $(id).addEventListener('click', () => fn().catch((e) => toast(e.message, true)));
  guard('p-download', async () => save(await make(), name()));
  guard('p-share', async () => {
    const how = await sharePoster(await make(), name(), $('p-caption').value, save);
    if (how === 'saved') toast('The poster is downloaded and the message is copied. Attach both in WhatsApp.');
    if (how === 'shared') toast('The message is copied too. Paste it in WhatsApp.');
  });
  guard('p-copy', () => copy($('p-caption').value, 'Message copied.'));
  return { render };
}
