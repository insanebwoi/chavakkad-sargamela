// The admin panel: add winners, keep the register, print, share links, and set the design up.
import { SARGAMELA } from './events.js';
import { TEMPLATES, DEFAULT_TEMPLATE, certLink, paint, prepare, toPdf, save, safeName, positionText, itemName, categoryName, categoryOf } from './cert-render.js';
import { readList } from './import-list.js';
import { fold, listedName, madrasaList } from './madrasas.js';
import { postersTab } from './admin-posters.js';
import { inkOnly } from './ink.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem('sg-admin:' + k)); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem('sg-admin:' + k) : localStorage.setItem('sg-admin:' + k, JSON.stringify(v)); } catch {} },
};

const TABS = ['add', 'reg', 'pos', 'set'];
let pass = '';
let saved = [];
let settings = null;
let design = null;
let tab = 'add';
let item = '';
let category = 'kids';
let shownAt = 0; // which certificate the preview shows
const selected = new Set();
const freshRows = () => ['1', '2', '3'].map((position) => ({ position, grade: '', name: '', madrasa: '' }));
let draft = freshRows();

/* ── talking to the server ── */
async function api(path, method = 'GET', body) {
  let res;
  try {
    res = await fetch('/api/' + path, {
      method,
      headers: { 'X-Passcode': encodeURIComponent(pass), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('No connection to the server. Check the internet and try again.');
  }
  const data = await res.json().catch(() => ({}));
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
async function open(p, typed) {
  pass = p;
  if (typed) status('gate-status', 'Opening…');
  try {
    const [reg, set] = await Promise.all([api('certificates'), api('settings')]);
    saved = reg.records;
    await useSettings(set);
    store.set('pass', p);
    $('gate').hidden = true;
    $('app').hidden = false;
    renderItems();
    renderWinners();
    renderRegister();
    show(saved.length ? 'reg' : 'add');
  } catch (e) {
    if (e.status === 401) store.set('pass', null);
    $('gate').hidden = false;
    status('gate-status', e.message, 'err');
    $('pass').focus();
  }
}
$('gate').addEventListener('submit', (e) => {
  e.preventDefault();
  open($('pass').value, true);
});
$('lock').addEventListener('click', () => {
  store.set('pass', null);
  location.reload();
});

function show(which) {
  tab = which;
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
const SAMPLE = { name: 'Name of the winner', item: '29', position: '1', grade: 'A', madrasa: 'Name of the madrasa', no: 'CKD/29/000000' };
/** A row of the form → one winner for each name written in it. */
const namesOf = (row) => row.name.split('\n').map((n) => norm(n.replace(/^\s*\d+\s*[.)-]\s*/, ''))).filter(Boolean);
const drafted = () => draft.flatMap((d) => namesOf(d).map((name) => ({ name, item, position: d.position, grade: d.grade, madrasa: listedName(norm(d.madrasa), settings?.madrasas) })));
const picked = () => saved.filter((r) => selected.has(r.no));
let previewed = [];
function draw() {
  $('sheet').hidden = $('stepper').hidden = tab === 'pos';
  $('poster-sheet').hidden = tab !== 'pos';
  if (tab === 'pos') return posters.render();
  const list = tab === 'add' ? drafted() : tab === 'reg' ? (selected.size ? picked() : listed()) : [];
  previewed = list;
  shownAt = Math.min(Math.max(0, shownAt), Math.max(0, list.length - 1));
  const r = list[shownAt];
  const sample = !r;
  paint($('sheet'), r || SAMPLE, design).catch((e) => toast(e.message, true));
  $('where').textContent = sample ? 'Sample' : `${r.name} · ${shownAt + 1} of ${list.length}${tab === 'add' ? ', not saved yet' : ''}`;
  $('prev').disabled = shownAt === 0;
  $('next').disabled = shownAt >= list.length - 1;
  markNow();
}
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
  $('winners-title').textContent = item ? `Winners of ${itemName(item)}, ${categoryName(item)}` : 'Winners';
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
/** Saves winners and selects them; false if the person decided not to. */
async function saveWinners(people) {
  const had = new Set(saved.map(sameAs));
  const again = people.filter((p) => had.has(sameAs(p)));
  if (again.length && !confirm(`${again[0].name}${again.length > 1 ? ` and ${again.length - 1} more` : ''} already ${again.length > 1 ? 'have certificates' : 'has a certificate'} for the same item. Make another one anyway?`)) return false;
  const { records } = await api('certificates', 'POST', { people });
  saved.push(...records);
  selected.clear();
  for (const r of records) selected.add(r.no);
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
  save(new Blob(['\uFEFFName,Item,Category,Position,Grade,Madrasa\r\nSample Name One,29,,First,A,Sample Madrasa\r\nSample Name Two,Hifz,Junior,Second,B,"Sample Madrasa, Place"\r\n'], { type: 'text/csv' }), 'Sargamela winners - sample.csv'),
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
      <td>${esc(r.name)}<small>${esc(r.madrasa)}</small></td>
      <td>${esc(itemName(r.item))}<small>${esc(categoryName(r.item))}</small></td>
      <td>${esc(positionText(r))}</td>
      <td class="num">${esc(r.no)}<div class="acts"><button type="button" data-do="link">Link</button><button type="button" data-do="poster">Poster</button><button type="button" data-do="edit">Edit</button><button type="button" class="del" data-do="del">Delete</button></div></td></tr>`,
    )
    .join('');
  $('total').textContent = saved.length || '';
  $('empty').hidden = !!rows.length;
  $('empty').textContent = saved.length ? 'No certificate matches the search.' : 'No certificates yet. Start in “Add winners”.';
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
    await api('certificates', 'DELETE', { no: r.no });
    saved = saved.filter((x) => x !== r);
    selected.delete(r.no);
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
    const { record } = await api('certificates', 'PUT', {
      no: editing.no, item: editing.item, name: $('e-name').value, madrasa: listedName(norm($('e-madrasa').value), settings.madrasas), position: $('e-position').value, grade: $('e-grade').value,
    });
    saved[saved.indexOf(editing)] = record;
    $('edit').close();
    renderRegister();
    draw();
    toast(`Saved the correction for ${record.name}.`);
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
    toast(done);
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
  const lines = rs.map((r) => [r.no, r.name, r.item, itemName(r.item), categoryName(r.item), { 1: 'First', 2: 'Second', 3: 'Third' }[r.position] || '', r.grade, r.madrasa, link(r)].map(q).join(','));
  save(new Blob(['\uFEFF' + ['Certificate No,Name,Item Code,Item,Category,Position,Grade,Madrasa,Link', ...lines].join('\r\n')], { type: 'text/csv' }), `Sargamela certificates - ${rs.length}.csv`);
});

/* ── printing ── */
const shift = () => [+$('dx').value || 0, +$('dy').value || 0];
const progress = (i, n) => n > 5 && toast(`Preparing certificate ${i} of ${n}…`);
function need() {
  const rs = picked();
  if (!rs.length) throw new Error('Tick the certificates in “Certificates” first.');
  return rs;
}
/** Sends a PDF to the browser's print box. */
let frame;
function print(pdf) {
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
  toast('In the print box choose A4, landscape, 100% (Actual size), no margins.');
}
job('print', async () => print(await toPdf(need(), design, 'full', { onProgress: progress })));
job('download', async () => {
  const rs = need();
  save(await toPdf(rs, design, 'full', { onProgress: progress }), safeName(rs.length === 1 ? `Sargamela Certificate - ${rs[0].name}` : `Sargamela Certificates - ${rs.length}`) + '.pdf');
  toast(`Downloaded ${many(rs.length, 'certificate')}.`);
});
job('details', async () => print(await toPdf(need(), design, 'print', { shift: shift(), onProgress: progress })));
job('blank', async () => save(await toPdf([null], design, 'blank'), 'Sargamela Certificate - empty design.pdf'));
job('test', async () => print(await toPdf([picked()[0] || SAMPLE], design, 'test', { shift: shift() })));

/* ── settings ── */
const FIELDS = [['s-name1', 'name1'], ['s-name2', 'name2'], ['s-complex', 'complex'], ['s-mad', 'madrasas'], ['s-date', 'date'], ['s-venue', 'venue'], ['s-footer', 'footer']];
const PICS = [['sig1', 'Convener'], ['seal', 'Seal'], ['sig2', 'Chairman']];
async function useSettings(s) {
  settings = s;
  design = await prepare(s);
  $('complex-name').textContent = s.complex;
  $('local-note').hidden = !!s.site || !/^(localhost|127\.|\[::1\])/.test(location.hostname);
  for (const [id, k] of FIELDS) $(id).value = k === 'madrasas' ? s.madrasas.join('\n') : s[k];
  for (const r of document.getElementsByName('s-lang')) r.checked = r.value === s.lang;
  const chosen = TEMPLATES[s.template] ? s.template : DEFAULT_TEMPLATE;
  $('s-qr').checked = !!s.qr;
  $('designs').innerHTML = Object.entries(TEMPLATES).map(([id, t]) => `<button type="button" data-t="${id}" aria-pressed="${id === chosen}"><canvas width="842" height="595"></canvas>${t.name}${id === chosen ? ', in use' : ''}</button>`).join('');
  for (const b of $('designs').children) paint(b.firstElementChild, SAMPLE, { ...design, template: b.dataset.t }).catch(() => {});
  $('pics').innerHTML = PICS.map(
    ([k, label]) => `<div class="pic"><b>${label}</b><div class="show">${s[k] ? `<img src="${esc(s[k])}" alt="${label}">` : 'Not added'}</div>
      ${s[k] ? `<button class="btn" type="button" data-remove="${k}">Remove</button>` : `<label><input type="file" accept="image/*" data-pic="${k}" aria-label="Add ${label}"><span class="btn">Add</span></label>`}</div>`,
  ).join('');
  const missing = PICS.filter(([k]) => !s[k]).map(([k, label]) => (k === 'seal' ? 'the seal' : `the ${label}'s signature`));
  $('notice').hidden = !missing.length;
  $('notice-text').textContent = `Certificates are still missing ${missing.length > 1 ? missing.slice(0, -1).join(', ') + ' and ' : ''}${missing.at(-1)}.`;
}
$('designs').addEventListener('click', async (e) => {
  const template = e.target.closest('[data-t]')?.dataset.t;
  if (!template || $('designs').querySelector('[aria-pressed="true"]')?.dataset.t === template) return;
  try {
    await keep({ template });
    toast(`Every certificate now uses the ${TEMPLATES[template].name} design.`);
  } catch (err) {
    toast(err.message, true);
  }
});
$('s-qr').addEventListener('change', async () => {
  const qr = $('s-qr').checked;
  try {
    await keep({ qr });
    toast(qr ? 'Certificates now show the QR code and link.' : 'The QR code and link are hidden.');
  } catch (err) {
    $('s-qr').checked = !qr;
    toast(err.message, true);
  }
});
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
/** Saves some settings without losing what is typed but not yet saved in the others. */
async function keep(change) {
  const typed = FIELDS.map(([id]) => $(id).value);
  const lang = langPicked();
  await useSettings(await api('settings', 'PUT', change));
  if (!('complex' in change)) {
    FIELDS.forEach(([id], i) => ($(id).value = typed[i]));
    for (const r of document.getElementsByName('s-lang')) r.checked = r.value === lang;
  }
  renderRegister();
  draw();
}
const langPicked = () => [...document.getElementsByName('s-lang')].find((r) => r.checked)?.value || 'en';
for (const id of ['s-save', 's-save2', 's-save3'])
  job(id, async () => {
    const all = Object.fromEntries(FIELDS.map(([f, k]) => [k, k === 'madrasas' ? $(f).value.split('\n') : $(f).value]));
    await keep({ ...all, lang: langPicked() });
    toast('Settings saved.');
  });
const moved = store.get('shift');
if (moved) [$('dx').value, $('dy').value] = moved;
for (const id of ['dx', 'dy']) $(id).addEventListener('input', () => store.set('shift', shift()));

const posters = postersTab({ $, esc, toast, copy, records: () => saved, info: () => settings, toSettings: () => (show('set'), $('s-date').scrollIntoView({ block: 'center' })) });

/* ── start ── */
const remembered = store.get('pass');
if (remembered) open(remembered);
else {
  $('gate').hidden = false;
  $('pass').focus();
}
