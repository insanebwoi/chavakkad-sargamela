// The admin panel: add students, keep the register, print, share links, and set the certificate up.
// Everything is kept on this device first and then sent, so it all works without internet too (see offline.js).
import { SARGAMELA } from './events.js';
import { PAPER, a4 } from './cert-pdf.js';
import { certLink, paint, prepare, TOP, toPdf, save, safeName, positionText, itemName, categoryName, categoryOf } from './cert-render.js';
import { readList } from './import-list.js';
import { fold, listedName, madrasaList } from './madrasas.js';
import { postersTab } from './admin-posters.js';
import { resultsTab } from './admin-results.js';
import { inkOnly } from './ink.js';
import { PICTURES, newNumber, person, resultChange, settingsChange } from './rules.js';
import * as offline from './offline.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem('sg-admin:' + k)); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem('sg-admin:' + k) : localStorage.setItem('sg-admin:' + k, JSON.stringify(v)); } catch {} },
};

const TABS = ['add', 'reg', 'prt', 'res', 'pos', 'set'];
let pass = '';
let saved = [];
let settings = null;
let results = {}; // item → { show, showPhoto, photo }
let design = null;
let tab = 'add';
let item = '';
let category = 'kids';
let shownAt = 0; // which certificate the preview shows
const selected = new Set();
// first, second, third, and a row for the other students, who get a grade
const freshRows = () => [...['1', '2', '3'].map((position) => ({ position, grade: '', name: '', madrasa: '' })), { position: '', grade: 'A', name: '', madrasa: '' }];
let draft = freshRows();

/* ── talking to the server ── */
const HERE = /^(localhost|127\.|\[::1\])/.test(location.hostname); // the copy on this computer, not the online site
async function api(path, method = 'GET', body) {
  let res;
  try {
    res = await fetch('/api/' + path, {
      method,
      headers: { 'X-Passcode': encodeURIComponent(pass), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error(HERE ? 'The program on this computer is not running.' : 'No internet connection.');
  }
  const data = await res.json().catch(() => null);
  if (!data) throw new Error('No connection to the site.'); // some other page answered, such as a Wi-Fi sign-in
  if (!res.ok) throw Object.assign(new Error(data.error || `The server answered ${res.status}.`), { status: res.status });
  return data;
}
let toastTimer;
function toast(text, err = false) {
  $('toast').textContent = text;
  $('toast').className = err ? 'err' : '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').textContent = ''), err ? 9000 : 5000);
}
function status(id, text, tone = '') {
  $(id).textContent = text;
  $(id).className = 'status ' + tone;
}
/** Runs a button's job once at a time and shows what went wrong, if anything. */
function job(id, fn) {
  $(id).addEventListener('click', async () => {
    const was = $(id).disabled;
    $(id).disabled = true;
    try {
      await fn();
    } catch (e) {
      console.error(e);
      toast(e.message, true);
    } finally {
      $(id).disabled = was;
    }
  });
}

/* ── opening ── */
const locked = (text) => {
  $('gate').hidden = false;
  $('app').hidden = true;
  status('gate-status', text, text && 'err');
  $('pass').focus();
};
async function open(p, typed) {
  pass = p;
  if (typed) status('gate-status', 'Opening…');
  try {
    const known = await offline.opensWith(p);
    // with a copy on this device the panel opens at once, and asks the server afterwards
    if (known !== 'yes') {
      try {
        await offline.send(api, { fresh: true });
        await offline.rememberPass(p);
      } catch (e) {
        if (e.status === 401) store.set('pass', null);
        throw e.status ? e : new Error(known === 'no' ? 'That passcode is not right.' : `${e.message} The panel needs it the first time on this device.`);
      }
    }
    await refresh();
    store.set('pass', p);
    $('gate').hidden = true;
    $('app').hidden = false;
    renderItems();
    renderWinners();
    renderRegister();
    show(saved.length ? 'reg' : 'add');
    if (known === 'yes') await sync(true);
    else said('');
    ready();
  } catch (e) {
    console.error(e);
    locked(e.message);
  }
}

/* ── keeping and sending ── */
let waiting = 0;
/** Shows what is on this device now: the last copy from the server with the changes made here. */
async function refresh(all) {
  const now = await offline.read();
  waiting = now.waiting;
  const moreRecords = JSON.stringify(now.records) !== JSON.stringify(saved);
  const newSettings = JSON.stringify(now.settings) !== JSON.stringify(settings);
  const newResults = JSON.stringify(now.results) !== JSON.stringify(results);
  saved = now.records;
  results = now.results;
  for (const no of selected) if (!saved.some((r) => r.no === no)) selected.delete(no);
  if (newSettings || all) await useSettings(now.settings, all);
  return moreRecords || newSettings || newResults;
}
let trouble = null; // why the last try to send failed
let offlineReady = false;
function said(state) {
  const n = many(waiting, 'change');
  $('net').className = state || (trouble ? 'off' : '');
  $('net').textContent =
    state === 'busy' ? (waiting ? `Sending ${n}…` : 'Checking…')
    : trouble?.stuck ? `${n} not sent: ${trouble.message}`
    : trouble?.status ? `${waiting ? n + ' not sent yet. ' : ''}${trouble.message}`
    : trouble && HERE ? `${trouble.message}${waiting ? ` ${n} not sent yet` : ''}`
    : trouble ? (waiting ? `Offline. ${n} will be sent when you are online` : 'Offline. You can keep working')
    : (HERE ? 'Saved on this computer' : 'All saved online') + (offlineReady ? ' · works offline' : '');
}
let sending = null;
/** Sends what is waiting; with `fresh`, also gets what others changed. Never throws. */
function sync(fresh = false) {
  if (sending) return sending.then(() => (waiting || fresh ? sync(fresh) : undefined));
  if (waiting || fresh) said('busy');
  sending = (async () => {
    try {
      const news = await offline.send(api, { fresh });
      trouble = null;
      if (news.length) toast(news.join(' '), true);
    } catch (e) {
      trouble = e;
    }
    try {
      if (await refresh()) {
        renderRegister();
        draw();
      }
    } catch (e) {
      console.error(e);
    }
    said('');
    if (trouble?.status === 401) {
      store.set('pass', null);
      locked('The passcode was changed. Type the new one. Nothing is lost.');
    }
  })().finally(() => (sending = null));
  return sending;
}
/** Keeps changes on this device, shows them, and sends them. Waits for the answer a moment only: they are safe already. */
async function keepChange(...changes) {
  await offline.change(...changes);
  await refresh();
  await Promise.race([sync(), new Promise((r) => setTimeout(r, 4000))]);
}
let lastFresh = Date.now();
const again = (e) => {
  if ($('app').hidden || document.hidden) return;
  const fresh = e?.type === 'online' || !!trouble || Date.now() - lastFresh > 60000;
  if (fresh) lastFresh = Date.now();
  if (fresh || waiting) sync(fresh);
};
addEventListener('online', again);
addEventListener('offline', () => !$('app').hidden && sync(true));
document.addEventListener('visibilitychange', again);
setInterval(again, 30000);
$('net').addEventListener('click', () => sync(true));

/** Puts the site itself on this device too. */
async function ready() {
  navigator.storage?.persist?.().catch(() => {}); // so the browser does not clear it when it needs room
  if (!navigator.serviceWorker) return;
  try {
    await navigator.serviceWorker.register('/sw.js');
    const { active } = await navigator.serviceWorker.ready;
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => ((offlineReady = true), said(sending ? 'busy' : ''));
    active.postMessage('refresh', [port2]);
  } catch (e) {
    console.error(e);
  }
}
$('gate').addEventListener('submit', (e) => {
  e.preventDefault();
  open($('pass').value, true);
});
$('lock').addEventListener('click', () => {
  if (waiting && !confirm(`${many(waiting, 'change is', 'changes are')} not sent yet. They stay on this device and are sent the next time you open the panel here. Lock now?`)) return;
  store.set('pass', null);
  location.reload();
});

function show(which) {
  tab = which;
  if (tab !== 'prt') $('prt-more').hidden = true;
  for (const t of TABS) {
    $(t).hidden = t !== which;
    $('tab-' + t).setAttribute('aria-selected', t === which);
  }
  shownAt = 0;
  draw();
}
for (const t of TABS) $('tab-' + t).addEventListener('click', () => show(t));
$('notice-go').addEventListener('click', () => show('set'));

/* ── preview ── */
const SAMPLE = { name: 'Name of the student', item: '29', position: '1', grade: 'A', madrasa: 'Name of the madrasa', no: 'KNM/SM/2026/0000', si: 1 };
/** A row of the form → one winner for each name written in it. */
const namesOf = (row) => row.name.split('\n').map((n) => norm(n.replace(/^\s*\d+\s*[.)-]\s*/, ''))).filter(Boolean);
const drafted = () => draft.flatMap((d) => namesOf(d).map((name) => ({ name, item, position: d.position, grade: d.grade, madrasa: listedName(norm(d.madrasa), settings?.madrasas) })));
const picked = () => saved.filter((r) => selected.has(r.no));
let previewed = [];
function draw() {
  $('sheet').hidden = $('stepper').hidden = ['pos', 'res'].includes(tab);
  $('poster-sheet').hidden = !$('sheet').hidden;
  $('res-acts').hidden = tab !== 'res';
  if (tab === 'res') return publicResults.render();
  if (tab === 'pos') return posters.render();
  const printing = tab === 'prt';
  if (printing) {
    const now = picked();
    if (!now.every(SETS[kind])) kind = 'all'; // others were ticked one by one
    for (const b of $('prt-sets').children) {
      const set = saved.filter(SETS[b.dataset.set]);
      b.disabled = !set.length;
      b.lastElementChild.textContent = set.length;
      b.setAttribute('aria-pressed', !!now.length && b.dataset.set === kind);
    }
    const bare = picked().filter((r) => !r.si).length;
    $('prt-picked').textContent = selected.size ? `${many(selected.size, 'certificate')} selected` : 'No certificates selected';
    $('prt-bare').hidden = !bare;
    $('prt-bare').textContent = `${bare} of them ${bare === 1 ? 'has' : 'have'} no SI number yet. It comes when there is a connection.`;
    renderSections();
  }
  const list = tab === 'add' ? drafted() : tab === 'reg' ? (selected.size ? picked() : listed()) : printing ? inOrder(picked()) : [];
  previewed = list;
  shownAt = Math.min(Math.max(0, shownAt), Math.max(0, list.length - 1));
  const r = list[shownAt];
  const sample = !r;
  // the move is not shown: it only makes up for the printer, so on paper the words land where they are here
  paint($('sheet'), r || SAMPLE, layered(), printing && what === 'names' ? 'sheet' : 'full').catch((e) => toast(e.message, true));
  $('where').textContent = sample ? 'Sample' : `${r.name} · ${shownAt + 1} of ${list.length}${tab === 'add' ? ', not saved yet' : ''}`;
  $('prev').disabled = shownAt === 0;
  $('next').disabled = shownAt >= list.length - 1;
  markNow();
}
/** What can be chosen at once in Print. */
const SETS = { all: () => true, places: (r) => r.position, grades: (r) => !r.position };
let kind = 'all'; // which of them the ticks of the sections and items are about
/* Sections and items in Print. The boxes show what is selected; `off` remembers what was unticked, for when the kind changes. */
const off = new Set(); // items
const opened = new Set(); // sections that show their items
let ours = ''; // the selection as Print left it; if it was changed elsewhere, `off` no longer counts
const place = new Map(SARGAMELA.categories.flatMap((c) => SARGAMELA.events.filter((e) => e[1] === c.id)).map((e, i) => [e[0], i]));
/** Section by section, item by item, the first before the second: ready to hand out. */
const inOrder = (rs) => [...rs].sort((a, b) => place.get(a.item) - place.get(b.item) || (a.position || 9) - (b.position || 9) || (a.grade || 'Z').localeCompare(b.grade || 'Z'));
function renderSections() {
  const can = saved.filter(SETS[kind]);
  const box = (rs, attr, name, more, cls = '') => {
    const n = rs.filter((r) => selected.has(r.no)).length;
    return `<div class="sec${cls}${rs.length ? '' : ' off'}"><label><input type="checkbox" ${attr}${rs.length && n === rs.length ? ' checked' : ''}${n && n < rs.length ? ' data-some' : ''}${rs.length ? '' : ' disabled'}><b>${esc(name)}</b><small>${n} of ${rs.length}</small></label>${more}</div>`;
  };
  const at = document.activeElement?.closest?.('#prt-secs') && document.activeElement.dataset;
  $('prt-secs').innerHTML = SARGAMELA.categories.filter((c) => saved.some((r) => categoryOf(r.item)?.id === c.id)).map((c) => {
    const open = opened.has(c.id);
    const mine = can.filter((r) => categoryOf(r.item)?.id === c.id);
    const items = SARGAMELA.events.filter((e) => e[1] === c.id && saved.some((r) => r.item === e[0]));
    return box(mine, `data-sec="${c.id}"`, c.en, `<button type="button" class="plain" data-only="${c.id}"${mine.length ? '' : ' disabled'} aria-label="Only ${c.en}">Only this</button><button type="button" class="plain" data-open="${c.id}" aria-expanded="${open}" aria-label="Items of ${c.en}">${open ? 'Hide' : 'Items'}</button>`)
      + (open ? items.map((e) => box(mine.filter((r) => r.item === e[0]), `data-item="${e[0]}"`, e[3], '', ' item')).join('') : '');
  }).join('') || '<p class="empty">Sections appear here once students are saved in “Add students”.</p>';
  for (const b of $('prt-secs').querySelectorAll('[data-some]')) b.indeterminate = true;
  if (at) for (const k of ['sec', 'item', 'only', 'open']) if (at[k]) $('prt-secs').querySelector(`[data-${k}="${at[k]}"]`)?.focus();
  $('secs-all').disabled = $('secs-none').disabled = !saved.length;
}
/** Ticks or unticks items; the kind chosen above still holds. */
function tick(items, on) {
  if (ours !== [...selected].sort().join()) off.clear();
  for (const i of items) on ? off.delete(i) : off.add(i);
  for (const r of saved) if (items.has(r.item)) on && SETS[kind](r) ? selected.add(r.no) : selected.delete(r.no);
  chosen();
}
function chosen() {
  ours = [...selected].sort().join();
  shownAt = 0;
  renderRegister();
  draw();
}
const itemsOf = (test) => new Set(SARGAMELA.events.filter(test).map((e) => e[0]));
const markNow = () => {
  for (const tr of $('rows').children) tr.classList.toggle('now', tab === 'reg' && tr.dataset.no === previewed[shownAt]?.no);
};
$('prev').addEventListener('click', () => (shownAt--, draw()));
$('next').addEventListener('click', () => (shownAt++, draw()));

/* ── adding winners ── */
function renderItems() {
  $('cats').innerHTML = SARGAMELA.categories.map((c) => `<button type="button" data-c="${c.id}" aria-pressed="${c.id === category}">${c.en}</button>`).join('');
  $('items').innerHTML = SARGAMELA.events
    .filter((e) => e[1] === category)
    .map((e) => `<button type="button" data-i="${e[0]}" aria-pressed="${e[0] === item}"><small>${e[0]}</small>${esc(e[3])}</button>`)
    .join('');
  $('winners-title').textContent = item ? `Students in ${itemName(item)}, ${categoryName(item)}` : 'Students';
}
$('cats').addEventListener('click', (e) => {
  const c = e.target.closest('[data-c]')?.dataset.c;
  if (!c) return;
  if (c !== category) item = '';
  category = c;
  renderItems();
  draw();
});
$('items').addEventListener('click', (e) => {
  const i = e.target.closest('[data-i]')?.dataset.i;
  if (!i) return;
  item = i;
  status('save-status', '');
  renderItems();
  draw();
});
const options = (list, v) => list.map(([val, text]) => `<option value="${val}"${val === v ? ' selected' : ''}>${text}</option>`).join('');
const POSITIONS = [['1', 'First'], ['2', 'Second'], ['3', 'Third'], ['', 'None']];
const GRADES = [['', 'None'], ['A', 'A'], ['B', 'B'], ['C', 'C']];
const grow = (t) => {
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 3 + 'px';
};
function renderWinners(focus) {
  $('winners').innerHTML = draft
    .map(
      (d, i) => `<div class="winner" data-i="${i}">
      <select data-f="position" aria-label="Position, row ${i + 1}">${options(POSITIONS, d.position)}</select>
      <select data-f="grade" aria-label="Grade, row ${i + 1}">${options(GRADES, d.grade)}</select>
      <textarea data-f="name" rows="1" placeholder="Name" aria-label="Name, row ${i + 1}">${esc(d.name)}</textarea>
      <input class="mad" data-f="madrasa" list="madrasas" placeholder="Madrasa" aria-label="Madrasa, row ${i + 1}" value="${esc(d.madrasa)}">
      <button type="button" class="x" data-x="${i}" aria-label="Remove row ${i + 1}">×</button></div>`,
    )
    .join('');
  for (const t of $('winners').querySelectorAll('textarea')) if (t.value.includes('\n')) grow(t);
  if (focus !== undefined) $('winners').children[focus]?.querySelector('textarea').focus();
}
$('winners').addEventListener('input', (e) => {
  const row = e.target.closest('.winner');
  if (!row) return;
  draft[+row.dataset.i][e.target.dataset.f] = e.target.value;
  if (e.target.matches('textarea')) grow(e.target);
  // show the row being typed
  shownAt = draft.slice(0, +row.dataset.i).reduce((n, d) => n + namesOf(d).length, 0);
  draw();
});
$('winners').addEventListener('click', (e) => {
  const x = e.target.closest('[data-x]');
  if (!x) return;
  draft.splice(+x.dataset.x, 1);
  if (!draft.length) draft = freshRows().slice(0, 1);
  renderWinners();
  draw();
});
$('add-row').addEventListener('click', () => {
  draft.push({ position: '', grade: draft.at(-1)?.grade || '', name: '', madrasa: '' });
  renderWinners(draft.length - 1);
});

const sameAs = (r) => [fold(r.name), r.item, fold(r.madrasa)].join('|');
/** Certificates ready to keep: each gets its number and an id here. */
function numbered(people) {
  const used = new Set(saved.map((r) => r.no));
  const createdAt = new Date().toISOString();
  return people.map((p, i) => {
    const r = person(p, people.length > 1 ? `Student ${i + 1}: ` : '');
    let no;
    do no = newNumber();
    while (used.has(no));
    used.add(no);
    return { no, ...r, createdAt, id: crypto.randomUUID() };
  });
}
const inParts = (records) => Array.from({ length: Math.ceil(records.length / 200) }, (_, i) => ({ add: records.slice(i * 200, i * 200 + 200) }));
/** Saves students and selects them; false if the person decided not to. */
async function saveWinners(people) {
  const had = new Set(saved.map(sameAs));
  const again = people.filter((p) => had.has(sameAs(p)));
  if (again.length && !confirm(`${again[0].name}${again.length > 1 ? ` and ${again.length - 1} more` : ''} already ${again.length > 1 ? 'have certificates' : 'has a certificate'} for the same item. Make another one anyway?`)) return false;
  const records = numbered(people);
  await keepChange(...inParts(records));
  selected.clear();
  const ids = new Set(records.map((r) => r.id)); // a number may have changed on the way
  for (const r of saved) if (ids.has(r.id)) selected.add(r.no);
  for (const id of ['q', 'f-cat', 'f-mad']) $(id).value = '';
  renderRegister();
  return true;
}
function saidSaved(id, text) {
  status(id, text + ' ', 'ok');
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Print or share';
  b.onclick = () => show('reg');
  $(id).append(b);
}
job('save', async () => {
  const no = (text) => status('save-status', text, 'err');
  if (!item) return no('Choose the item first.');
  const lost = draft.find((d) => !namesOf(d).length && d.madrasa.trim());
  if (lost) return no(`Type the name for ${norm(lost.madrasa)}.`);
  const people = drafted();
  if (!people.length) return no('Type at least one name.');
  const without = people.find((p) => !p.madrasa);
  if (without) return no(`Add the madrasa of ${without.name}.`);
  const unplaced = people.find((p) => !p.position && !p.grade);
  if (unplaced) return no(`Give ${unplaced.name} a position or a grade.`);
  if (!(await saveWinners(people))) return;
  saidSaved('save-status', `Saved ${many(people.length, 'certificate')} for ${itemName(item)}, ${categoryName(item)}.`);
  draft = freshRows();
  item = '';
  renderItems();
  renderWinners();
  draw();
});

/* many at once */
let list = [];
$('bulk').placeholder = 'Name\tItem\tCategory\tPosition\tGrade\tMadrasa';
function review() {
  list = readList($('bulk').value);
  const bad = list.filter((r) => r.error).length;
  $('bulk-scroll').hidden = !list.length;
  $('bulk-rows').innerHTML = [...list]
    .sort((a, b) => !!b.error - !!a.error)
    .map((r) => `<tr class="${r.error ? 'bad' : ''}"><td>${esc(r.name || '–')}${r.error ? `<small class="why">${esc(r.error)}</small>` : ''}</td>
      <td>${esc(itemName(r.item) || r.itemText || '–')}<small>${esc(categoryName(r.item))}</small></td><td>${esc(positionText(r) || '–')}</td><td>${esc(r.madrasa || '–')}</td></tr>`)
    .join('');
  $('bulk-save').disabled = !list.length || bad > 0;
  $('bulk-save').textContent = list.length ? `Save ${many(list.length, 'certificate')}` : 'Save certificates';
  status('bulk-status', bad ? `${many(bad, 'row needs', 'rows need')} correcting before you can save.` : '', bad ? 'err' : '');
}
$('bulk').addEventListener('input', review);
$('bulk-choose').addEventListener('click', () => $('bulk-file').click());
$('bulk-file').addEventListener('change', async () => {
  const f = $('bulk-file').files[0];
  $('bulk-file').value = '';
  if (!f) return;
  if (/\.(xlsx?|numbers|ods)$/i.test(f.name)) return toast('Save the sheet as CSV first, or copy its rows and paste them here.', true);
  $('bulk').value = await f.text();
  review();
});
$('bulk-sample').addEventListener('click', () =>
  save(new Blob(['\uFEFFName,Item,Category,Position,Grade,Madrasa\r\nSample Name One,29,,First,A,Sample Madrasa\r\nSample Name Two,Hifz,Junior,Second,B,"Sample Madrasa, Place"\r\n'], { type: 'text/csv' }), 'Sargamela students - sample.csv'),
);
$('bulk-save').addEventListener('click', async () => {
  const people = list.map(({ name, item, position, grade, madrasa }) => ({ name, item, position, grade, madrasa: listedName(madrasa, settings.madrasas) }));
  $('bulk-save').disabled = true;
  status('bulk-status', 'Saving…');
  try {
    if (!(await saveWinners(people))) return review();
    $('bulk').value = '';
    review();
    saidSaved('bulk-status', `Saved ${many(people.length, 'certificate')}.`);
  } catch (e) {
    review();
    status('bulk-status', e.message, 'err');
  }
});

/* ── the register ── */
function listed() {
  const q = fold($('q').value);
  const c = $('f-cat').value;
  const m = $('f-mad').value;
  return saved
    .filter((r) => (!c || categoryOf(r.item)?.id === c) && (!m || r.madrasa === m) && (!q || fold([r.name, r.no, itemName(r.item), itemName(r.item, 'ml')].join(' ')).includes(q)))
    .reverse();
}
function fill(id, all, opts) {
  const v = $(id).value;
  $(id).innerHTML = `<option value="">${all}</option>` + opts.map(([val, text]) => `<option value="${esc(val)}">${esc(text)}</option>`).join('');
  if (opts.some(([val]) => val === v)) $(id).value = v;
}
function renderRegister() {
  fill('f-cat', 'All categories', SARGAMELA.categories.map((c) => [c.id, c.en]));
  const count = {};
  for (const r of saved) count[r.madrasa] = (count[r.madrasa] || 0) + 1;
  fill('f-mad', 'All madrasas', Object.keys(count).sort((a, b) => a.localeCompare(b, 'ml')).map((m) => [m, `${m} (${count[m]})`]));
  const known = madrasaList(settings?.madrasas);
  $('madrasas').innerHTML =
    known.map((m) => `<option value="${esc(m.en)}">${esc(m.ml)}</option>`).join('') +
    Object.keys(count).filter((m) => !known.some((k) => k.en === m)).map((m) => `<option value="${esc(m)}">`).join('');
  const rows = listed();
  $('rows').innerHTML = rows
    .map(
      (r) => `<tr data-no="${esc(r.no)}" class="${selected.has(r.no) ? 'sel' : ''}">
      <td><input type="checkbox"${selected.has(r.no) ? ' checked' : ''} aria-label="Select ${esc(r.name)}"></td>
      <td class="si">${r.si || '–'}</td>
      <td>${esc(r.name)}<small>${esc(r.madrasa)}</small></td>
      <td>${esc(itemName(r.item))}<small>${esc(categoryName(r.item))}</small></td>
      <td>${esc(positionText(r))}</td>
      <td class="num">${esc(r.no)}<div class="acts"><button type="button" data-do="link">Link</button><button type="button" data-do="poster">Poster</button><button type="button" data-do="edit">Edit</button><button type="button" class="del" data-do="del">Delete</button></div></td></tr>`,
    )
    .join('');
  $('total').textContent = saved.length || '';
  $('empty').hidden = !!rows.length;
  $('empty').textContent = saved.length ? 'No certificate matches the search.' : 'No certificates yet. Start in “Add students”.';
  $('all').checked = rows.length > 0 && rows.every((r) => selected.has(r.no));
  $('all').disabled = !rows.length;
  $('picked').textContent = selected.size ? `${selected.size} selected` : 'Tick certificates to print or share them';
  for (const id of ['print', 'download', 'links', 'none']) $(id).hidden = !selected.size;
  $('csv').disabled = !saved.length;
  markNow();
}
for (const id of ['q', 'f-cat', 'f-mad']) $(id).addEventListener('input', () => (renderRegister(), draw()));
$('all').addEventListener('change', () => {
  for (const r of listed()) $('all').checked ? selected.add(r.no) : selected.delete(r.no);
  shownAt = 0;
  renderRegister();
  draw();
});
$('none').addEventListener('click', () => {
  selected.clear();
  shownAt = 0;
  renderRegister();
  draw();
});
$('rows').addEventListener('click', async (e) => {
  const tr = e.target.closest('tr');
  const r = saved.find((x) => x.no === tr?.dataset.no);
  if (!r) return;
  const act = e.target.dataset.do;
  if (act === 'link') return copy(link(r), `Copied the link for ${r.name}.`);
  if (act === 'poster') return void window.open('/poster?no=' + r.no, '_blank');
  if (act === 'edit') return edit(r);
  if (act === 'del') return remove(r);
  selected.has(r.no) ? selected.delete(r.no) : selected.add(r.no);
  renderRegister();
  // the preview goes to the row that was clicked, when it is in the list being shown
  const at = (selected.size ? picked() : listed()).findIndex((x) => x.no === r.no);
  shownAt = Math.max(0, at);
  draw();
});
async function remove(r) {
  if (!confirm(`Delete the certificate of ${r.name} (${r.no})? Its link will stop working. This can't be undone.`)) return;
  try {
    await keepChange({ del: r.no });
    renderRegister();
    draw();
    toast(`Deleted the certificate of ${r.name}.`);
  } catch (e) {
    toast(e.message, true);
  }
}

/* correcting one */
let editing = null;
function edit(r) {
  editing = r;
  $('e-no').textContent = `${itemName(r.item)}, ${categoryName(r.item)} · ${r.no}. The number and link stay the same.`;
  $('e-name').value = r.name;
  $('e-madrasa').value = r.madrasa;
  $('e-position').innerHTML = options(POSITIONS, r.position);
  $('e-grade').innerHTML = options(GRADES, r.grade);
  status('e-status', '');
  $('edit').showModal();
}
$('e-cancel').addEventListener('click', () => $('edit').close());
$('edit-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('e-save').disabled = true;
  try {
    const record = {
      no: editing.no, ...person({ item: editing.item, name: $('e-name').value, madrasa: listedName(norm($('e-madrasa').value), settings.madrasas), position: $('e-position').value, grade: $('e-grade').value }, 'Not saved: '),
    };
    await keepChange({ edit: record });
    $('edit').close();
    renderRegister();
    draw();
    if (saved.some((r) => r.no === record.no)) toast(`Saved the correction for ${record.name}.`);
  } catch (err) {
    status('e-status', err.message, 'err');
  } finally {
    $('e-save').disabled = false;
  }
});

/* ── sharing ── */
const link = (r) => certLink(r, design);
async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done + (waiting && !HERE ? ' New links open for others once everything is sent.' : ''));
  } catch {
    prompt('Copy this:', text);
  }
}
/** One WhatsApp-ready message, grouped by madrasa. */
function message(records) {
  const by = Map.groupBy ? Map.groupBy(records, (r) => r.madrasa) : records.reduce((m, r) => m.set(r.madrasa, [...(m.get(r.madrasa) || []), r]), new Map());
  return [...by].map(([m, rs]) => `*${m}*\n` + rs.map((r) => `${r.name} – ${itemName(r.item)}, ${categoryName(r.item)}: ${positionText(r)}\n${link(r)}`).join('\n')).join('\n\n');
}
job('links', async () => {
  const rs = picked();
  const n = new Set(rs.map((r) => r.madrasa)).size;
  await copy(message(rs), `Copied ${many(rs.length, 'link')}${n > 1 ? `, grouped by ${n} madrasas` : ''}. Paste into WhatsApp.`);
});
job('csv', async () => {
  const rs = selected.size ? picked() : saved;
  // a leading = + - @ would be run as a formula by Excel
  const q = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = rs.map((r) => [r.si || '', r.no, r.name, r.item, itemName(r.item), categoryName(r.item), { 1: 'First', 2: 'Second', 3: 'Third' }[r.position] || '', r.grade, r.madrasa, link(r)].map(q).join(','));
  save(new Blob(['\uFEFF' + ['SI No,Certificate No,Name,Item Code,Item,Category,Position,Grade,Madrasa,Link', ...lines].join('\r\n')], { type: 'text/csv' }), `Sargamela certificates - ${rs.length}.csv`);
});

/* ── printing ── */
/** The paper in the printer. This computer remembers it. */
const SIZE = { a4: 'A4', own: '11 × 7.8 in (279 × 198 mm)' };
let sheet = SIZE[store.get('paper')] ? store.get('paper') : 'a4';
const RIGHT = [3, 6, 10]; // mm: the margins on the right of A4 to choose from
let right = RIGHT.includes(store.get('right')) ? store.get('right') : RIGHT[0];
const paper = () => (sheet === 'a4' ? a4(right) : PAPER.own);
/** What is printed: the names on ready-printed sheets, or the full certificate. */
let what = store.get('what') === 'full' ? 'full' : 'names';
function showPrint() {
  for (const b of $('prt-what').children) b.setAttribute('aria-pressed', b.dataset.w === what);
  for (const el of document.querySelectorAll('[data-what]')) el.hidden = el.dataset.what !== what;
  for (const b of $('prt-paper').children) b.setAttribute('aria-pressed', b.dataset.p === sheet);
  for (const b of $('prt-right').children) b.setAttribute('aria-pressed', +b.dataset.mm === right);
  for (const el of document.querySelectorAll('[data-paper]')) el.hidden = el.dataset.paper !== sheet;
}
$('prt-paper').addEventListener('click', (e) => {
  if (!e.target.dataset.p) return;
  store.set('paper', (sheet = e.target.dataset.p));
  showPrint();
});
$('prt-right').addEventListener('click', (e) => {
  if (!e.target.dataset.mm) return;
  store.set('right', (right = +e.target.dataset.mm));
  showPrint();
});
$('prt-what').addEventListener('click', (e) => {
  if (!e.target.dataset.w) return;
  store.set('what', (what = e.target.dataset.w));
  showPrint();
  draw();
});
showPrint();
/* The printer settings are seldom needed: holding the Print tab for three seconds shows them, or hides them again. */
let hold = 0;
const letGo = () => clearTimeout(hold);
function press() {
  letGo();
  hold = setTimeout(() => {
    if (tab !== 'prt') show('prt');
    const more = $('prt-more');
    more.hidden = !more.hidden;
    if (!more.hidden) more.scrollIntoView({ block: 'nearest' });
  }, 3000);
}
$('tab-prt').addEventListener('pointerdown', (e) => !e.button && press());
for (const t of ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur']) $('tab-prt').addEventListener(t, letGo);
$('tab-prt').addEventListener('keydown', (e) => !e.repeat && ['Enter', ' '].includes(e.key) && press());
$('tab-prt').addEventListener('contextmenu', (e) => e.preventDefault()); // a long press on a phone
const shift = () => [+$('dx').value || 0, +$('dy').value || 0];
const progress = (i, n) => n > 5 && toast(`Preparing certificate ${i} of ${n}…`);
function need() {
  const rs = picked();
  if (!rs.length) throw new Error('Choose which students to print first.');
  return rs;
}
/** Sends a PDF to the browser's print box. */
let frame;
function print(pdf, first = '') {
  const url = URL.createObjectURL(pdf);
  frame?.remove();
  frame = document.createElement('iframe');
  frame.title = 'Certificates to print';
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0'; // must be rendered to print
  frame.onload = () =>
    setTimeout(() => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch {
        window.open(url, '_blank'); // browsers that can't print a PDF in a frame
      }
    }, 400);
  frame.src = url;
  document.body.append(frame);
  setTimeout(() => URL.revokeObjectURL(url), 600000);
  toast(`${first}In the print box choose the paper size ${SIZE[sheet]}, landscape, 100% (Actual size), no margins.`);
}
$('print').addEventListener('click', () => show('prt'));
job('download', async () => {
  const rs = need();
  save(await toPdf(rs, design, 'full', { onProgress: progress }), safeName(rs.length === 1 ? `Sargamela Certificate - ${rs[0].name}` : `Sargamela Certificates - ${rs.length}`) + '.pdf');
  toast(`Downloaded ${many(rs.length, 'certificate')}.`);
});
const TICKS = { lines: 'top-lines', si: 'top-si', number: 'top-number' };
const top = { ...TOP, ...store.get('top') };
for (const [what, id] of Object.entries(TICKS)) {
  $(id).checked = top[what];
  $(id).addEventListener('change', () => ((top[what] = $(id).checked), store.set('top', top), draw()));
}
/** The design with what was ticked for the top layer. */
function layered() {
  return { ...design, top };
}
job('do-print', async () => {
  const names = what === 'names';
  const pdf = await toPdf(inOrder(need()), layered(), names ? 'print' : 'full', { paper: paper(), shift: shift(), onProgress: progress });
  print(pdf, names ? 'Put the ready-printed sheets in the printer. ' : '');
});
$('prt-choose').addEventListener('click', () => show('reg'));
$('prt-sets').addEventListener('click', (e) => {
  const set = e.target.closest('[data-set]')?.dataset.set;
  if (!set) return;
  if (ours !== [...selected].sort().join() || saved.every((r) => off.has(r.item))) off.clear();
  kind = set;
  selected.clear();
  for (const r of saved) if (SETS[kind](r) && !off.has(r.item)) selected.add(r.no);
  chosen();
});
$('prt-secs').addEventListener('change', (e) => {
  const { sec, item: one } = e.target.dataset;
  tick(itemsOf((x) => (sec ? x[1] === sec : x[0] === one)), e.target.checked);
});
$('prt-secs').addEventListener('click', (e) => {
  const { only, open } = e.target.dataset;
  if (open) {
    opened.has(open) ? opened.delete(open) : opened.add(open);
    renderSections();
  } else if (only) {
    tick(itemsOf((x) => x[1] !== only), false);
    tick(itemsOf((x) => x[1] === only), true);
  }
});
$('secs-all').addEventListener('click', () => tick(itemsOf(() => true), true));
$('secs-none').addEventListener('click', () => tick(itemsOf(() => true), false));

/* ── settings ── */
const FIELDS = [['s-name1', 'name1'], ['s-name2', 'name2'], ['s-complex', 'complex'], ['s-mad', 'madrasas'], ['s-date', 'date'], ['s-venue', 'venue'], ['s-footer', 'footer']];
const PICS = [['sig1', 'Convener'], ['seal', 'Seal'], ['sig2', 'Chairman']];
/** Shows the settings. What is typed but not saved yet stays, unless `all`. */
async function useSettings(s, all) {
  const text = (from, k) => (k === 'madrasas' ? from.madrasas.join('\n') : from[k]);
  const typed = (id, k) => settings && !all && $(id).value !== text(settings, k);
  const keepLang = settings && !all && langPicked() !== settings.lang;
  for (const [id, k] of FIELDS) if (!typed(id, k)) $(id).value = text(s, k);
  if (!keepLang) for (const r of document.getElementsByName('s-lang')) r.checked = r.value === s.lang;
  settings = s;
  design = await prepare(s);
  $('complex-name').textContent = s.complex;
  $('local-note').hidden = !!s.site || !HERE;
  $('pics').innerHTML = PICS.map(
    ([k, label]) => `<div class="pic"><b>${label}</b><div class="show">${s[k] ? `<img src="${esc(s[k])}" alt="${label}">` : 'Not added'}</div>
      ${s[k] ? `<button class="btn" type="button" data-remove="${k}">Remove</button>` : `<label><input type="file" accept="image/*" data-pic="${k}" aria-label="Add ${label}"><span class="btn">Add</span></label>`}</div>`,
  ).join('');
  const missing = PICS.filter(([k]) => !s[k]).map(([k, label]) => (k === 'seal' ? 'the seal' : `the ${label}'s signature`));
  $('notice').hidden = !missing.length;
  $('notice-text').textContent = `Certificates are still missing ${missing.length > 1 ? missing.slice(0, -1).join(', ') + ' and ' : ''}${missing.at(-1)}.`;
}
$('pics').addEventListener('change', async (e) => {
  const k = e.target.dataset.pic;
  const f = e.target.files?.[0];
  if (!k || !f) return;
  try {
    toast('Preparing the picture…');
    await keep({ [k]: await inkOnly(f) });
    toast('Added. Check it on the certificate.');
  } catch (err) {
    toast(err.message, true);
  }
  e.target.value = '';
});
$('pics').addEventListener('click', async (e) => {
  const k = e.target.dataset.remove;
  if (!k || !confirm('Remove this from every certificate?')) return;
  try {
    await keep({ [k]: null });
    toast('Removed.');
  } catch (err) {
    toast(err.message, true);
  }
});
/** Saves some settings; `all` when it is everything that was typed. */
async function keep(change, all) {
  await keepChange({ set: settingsChange(change) });
  if (all) await useSettings(settings, true);
  renderRegister();
  draw();
}
const langPicked = () => [...document.getElementsByName('s-lang')].find((r) => r.checked)?.value || 'en';
for (const id of ['s-save', 's-save2', 's-save3'])
  job(id, async () => {
    const all = Object.fromEntries(FIELDS.map(([f, k]) => [k, k === 'madrasas' ? $(f).value.split('\n') : $(f).value]));
    await keep({ ...all, lang: langPicked() }, true);
    toast('Settings saved.');
  });

/* SI numbers: given once by the server; here all of them can be given again, in the order of printing */
job('si-again', async () => {
  if (!saved.length) return toast('There are no certificates yet.');
  if (!confirm(`Give all ${many(saved.length, 'certificate')} a new SI number, 1 to ${saved.length}, section by section? Certificates you already printed will no longer match.`)) return;
  await sync();
  if (waiting) throw new Error('This needs a connection, so that every change is sent first. Try again when you are online.');
  const { count } = await api('certificates', 'PUT', { order: inOrder(saved).map((r) => r.no) });
  await sync(true);
  toast(`${many(count, 'certificate')} numbered from 1.`);
});

/* a backup, also the way to take everything from this computer to the online site */
job('backup', async () => {
  const { site, ...rest } = settings;
  const day = new Date().toLocaleDateString('en-CA');
  const shown = {};
  for (const [item, r] of Object.entries(results)) shown[item] = { ...r, photo: r.photo ? { v: r.photo, data: await offline.photoOf(api, item, r.photo) } : null };
  save(new Blob([JSON.stringify({ sargamela: 1, day, records: saved, settings: rest, results: shown })], { type: 'application/json' }), `Sargamela backup ${day}.json`);
  toast(`Downloaded ${many(saved.length, 'certificate')} and the settings.`);
});
$('restore').addEventListener('click', () => $('restore-file').click());
$('restore-file').addEventListener('change', async () => {
  const f = $('restore-file').files[0];
  $('restore-file').value = '';
  if (!f) return;
  try {
    const b = JSON.parse(await f.text());
    if (b?.sargamela !== 1 || !Array.isArray(b.records)) throw new SyntaxError();
    const have = new Set(saved.map((r) => r.no));
    const fresh = b.records.filter((r) => !have.has(r.no)).map((r) => ({ no: String(r.no), ...person(r, `${r.name}: `), createdAt: r.createdAt, id: r.id || `backup ${r.no}`, ...(r.si && { si: r.si }) }));
    const there = b.records.length - fresh.length;
    if (fresh.length && !confirm(`Add ${many(fresh.length, 'certificate')} from the backup?${there ? ` ${there} more ${there === 1 ? 'is' : 'are'} already here and will not change.` : ''}`)) return;
    const set = settingsChange(b.settings || {});
    for (const k of Object.keys(set)) if (JSON.stringify(set[k]) === JSON.stringify(settings[k] ?? null)) delete set[k];
    const pics = PICTURES.some((k) => k in set);
    const also = Object.keys(set).length > 0 && confirm(`Also use the settings${pics ? ', signatures and seal' : ''} from the backup? They replace the ones here.`);
    const shown = Object.entries(b.results || {}).map(([item, r]) => resultChange({ ...r, item })).filter((r) => JSON.stringify([r.show, r.showPhoto, r.photo?.v || '']) !== JSON.stringify([!!results[r.item]?.show, !!results[r.item]?.showPhoto, results[r.item]?.photo || '']));
    const open = shown.length > 0 && confirm(`Also use the Results from the backup, with the event photos? ${many(shown.filter((r) => r.show || r.showPhoto).length, 'item')} will be public here.`);
    if (!fresh.length && !also && !open) return toast('Everything in this backup is already here.');
    // each picture goes by itself, so that no message is too large
    const sets = !also ? [] : [Object.fromEntries(Object.entries(set).filter(([k]) => !PICTURES.includes(k))), ...PICTURES.filter((k) => k in set).map((k) => ({ [k]: set[k] }))].filter((x) => Object.keys(x).length);
    await keepChange(...inParts(fresh), ...sets.map((x) => ({ set: x })), ...(open ? shown.map((r) => ({ result: r })) : []));
    if (also) await useSettings(settings, true);
    renderRegister();
    draw();
    toast(`Added ${many(fresh.length, 'certificate')}${also ? ', the settings' : ''}${open ? ', the results' : ''}.`);
  } catch (e) {
    toast(e instanceof SyntaxError ? 'That is not a Sargamela backup file.' : e.message, true);
  }
});
const moved = store.get('shift');
if (moved) [$('dx').value, $('dy').value] = moved;
const keepShift = () => (store.set('shift', shift()), draw());
for (const id of ['dx', 'dy']) $(id).addEventListener('input', keepShift);
$('zero').addEventListener('click', () => (($('dx').value = $('dy').value = 0), keepShift()));

const posters = postersTab({ $, esc, toast, copy, records: () => saved, info: () => settings, toSettings: () => (show('set'), $('s-date').scrollIntoView({ block: 'center' })) });

const publicResults = resultsTab({
  $, esc, toast,
  records: () => saved,
  info: () => settings,
  results: () => results,
  photoOf: (item, v) => offline.photoOf(api, item, v),
  keep: async (...changes) => {
    if (!changes.length) return;
    await offline.change(...changes.map((c) => ({ result: resultChange(c) })));
    await refresh();
    publicResults.render();
    sync();
  },
  keepFrame: (frame) => keepChange({ set: settingsChange({ frame }) }),
});

/* ── start ── */
const remembered = store.get('pass');
if (remembered) open(remembered);
else {
  $('gate').hidden = false;
  $('pass').focus();
}
