// The public poster page: details → photo → poster. Opened from a certificate (/poster?no=KNM/SM/2026/5830)
// the details are already known, so it starts at the photo. The poster itself is only shown at the end.
import { SARGAMELA } from './events.js';
import { positionText, itemName, categoryName, save, safeName } from './cert-render.js';
import { madrasaList, madrasaName } from './madrasas.js';
import { find } from './offline.js';
import { paintPoster, toJpeg, toneOf, avatarFor, warmUp, caption, mark } from './poster-render.js';
import { openPhoto, removeBackground, loadEngine, photoWindow, sharePoster, fitShot, turnShot, showCut } from './photo.js';

const T = {
  ml: {
    knm: 'കേരള നദ്‌വത്തുൽ മുജാഹിദീൻ', zone: 'ചാവക്കാട് സോണൽ കമ്മിറ്റി',
    other: 'English', navCert: 'സർട്ടിഫിക്കറ്റ്', navResults: 'ഫലം', navFrame: 'ഫ്രെയിം', navPoster: 'പോസ്റ്റർ',
    h1: 'വിജയിയുടെ വിവരങ്ങൾ', h2: 'ഫോട്ടോ ചേർക്കുക', h3: 'പോസ്റ്റർ തയ്യാർ',
    result: 'ഫലം', item: 'മത്സര ഇനം', name: 'പേര്', madrasa: 'മദ്റസ', choose: 'മദ്റസ തിരഞ്ഞെടുക്കുക', next: 'അടുത്തത്: ഫോട്ടോ',
    eItem: 'മത്സര ഇനം തിരഞ്ഞെടുക്കുക.', eName: 'വിജയിയുടെ പേര് എഴുതുക.', eMadrasa: 'മദ്റസ തിരഞ്ഞെടുക്കുക.',
    hintNone: 'മുഖം വ്യക്തമായി കാണുന്ന ഫോട്ടോ ചേർക്കാം. ഫോട്ടോ ഇല്ലെങ്കിൽ ഈ ചിത്രം പോസ്റ്ററിൽ വരും.', hintSet: 'ഫോട്ടോ വലിച്ചു നീക്കാം, വലുപ്പം മാറ്റാം.',
    pick: 'ഫോട്ടോ തിരഞ്ഞെടുക്കുക', change: 'ഫോട്ടോ മാറ്റുക', remove: 'ഫോട്ടോ ഒഴിവാക്കുക', zoom: 'വലുപ്പം', turn: 'തിരിക്കുക', fit: 'ആദ്യത്തെ പോലെ', cut: 'പശ്ചാത്തലം നീക്കുക',
    avatar: 'ഫോട്ടോ ഇല്ലെങ്കിൽ വരുന്ന ചിത്രം', common: 'പൊതുവായത്', boy: 'ആൺകുട്ടി', girl: 'പെൺകുട്ടി',
    cutting: 'പശ്ചാത്തലം നീക്കുന്നു…', failed: 'പശ്ചാത്തലം നീക്കാനായില്ല. യഥാർത്ഥ ഫോട്ടോ ഉപയോഗിക്കും.', noPerson: 'ഫോട്ടോയിൽ ആളെ കണ്ടെത്താനായില്ല. യഥാർത്ഥ ഫോട്ടോ ഉപയോഗിക്കും.',
    notImage: 'ഇത് ഫോട്ടോ അല്ല. JPG അല്ലെങ്കിൽ PNG തിരഞ്ഞെടുക്കുക.', badImage: 'ഈ ഫോട്ടോ തുറക്കാനായില്ല. മറ്റൊന്ന് തിരഞ്ഞെടുക്കുക.',
    back: 'തിരികെ', make: 'പോസ്റ്റർ തയ്യാറാക്കുക', making: 'പോസ്റ്റർ തയ്യാറാക്കുന്നു…', makeFail: 'പോസ്റ്റർ തയ്യാറാക്കാനായില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കുക.',
    privacy: 'ഫോട്ടോ ഈ ഫോണിൽ തന്നെ നിൽക്കും. എവിടേക്കും അപ്‌ലോഡ് ചെയ്യുന്നില്ല.',
    share: 'വാട്സ്ആപ്പിൽ അയക്കുക', download: 'ഡൗൺലോഡ്', caption: 'പോസ്റ്ററിനൊപ്പം അയക്കാനുള്ള സന്ദേശം', copy: 'സന്ദേശം കോപ്പി ചെയ്യുക', edit: 'തിരുത്തുക', again: 'പുതിയ പോസ്റ്റർ',
    copied: 'സന്ദേശം കോപ്പി ചെയ്തു.', copyFail: 'കോപ്പി ചെയ്യാനായില്ല. സന്ദേശം സെലക്ട് ചെയ്ത് കോപ്പി ചെയ്യുക.',
    shared: 'സന്ദേശം കോപ്പി ചെയ്തിട്ടുണ്ട്. വാട്സ്ആപ്പിൽ പേസ്റ്റ് ചെയ്യാം.', saved: 'പോസ്റ്റർ ഡൗൺലോഡ് ചെയ്തു, സന്ദേശം കോപ്പി ചെയ്തു. വാട്സ്ആപ്പിൽ രണ്ടും ചേർത്ത് അയക്കുക.',
    notFound: 'ഈ നമ്പറിൽ സർട്ടിഫിക്കറ്റ് കണ്ടെത്താനായില്ല. വിവരങ്ങൾ താഴെ ചേർക്കാം.', down: 'പേജ് തുറക്കാനായില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കുക.',
  },
  en: {
    knm: 'Kerala Nadvathul Mujahideen', zone: 'Chavakkad Zonal Committee',
    other: 'മലയാളം', navCert: 'Certificate', navResults: 'Results', navFrame: 'Frame', navPoster: 'Poster',
    h1: 'Winner details', h2: 'Add a photo', h3: 'Your poster is ready',
    result: 'Result', item: 'Item', name: 'Name', madrasa: 'Madrasa', choose: 'Choose the madrasa', next: 'Next: photo',
    eItem: 'Choose the item.', eName: 'Type the winner’s name.', eMadrasa: 'Choose the madrasa.',
    hintNone: 'Choose a photo where the face is clear. Without a photo, this picture goes on the poster.', hintSet: 'Crop the photo: drag to move it, and change its size below.',
    pick: 'Choose a photo', change: 'Change photo', remove: 'Remove photo', zoom: 'Size', turn: 'Turn', fit: 'Fit again', cut: 'Remove the background',
    avatar: 'Picture used without a photo', common: 'Common', boy: 'Boy', girl: 'Girl',
    cutting: 'Removing the background…', failed: 'The background could not be removed. The original photo is used.', noPerson: 'No person was found in the photo. The original photo is used.',
    notImage: 'That is not a photo. Choose a JPG or PNG.', badImage: 'That photo could not be opened. Choose another one.',
    back: 'Back', make: 'Make the poster', making: 'Making the poster…', makeFail: 'The poster could not be made. Check the internet and try again.',
    privacy: 'The photo stays on this phone. It is not uploaded anywhere.',
    share: 'Send on WhatsApp', download: 'Download', caption: 'Message to send with the poster', copy: 'Copy message', edit: 'Edit', again: 'New poster',
    copied: 'Message copied.', copyFail: 'Could not copy. Select the message and copy it.',
    shared: 'The message is copied. Paste it in WhatsApp.', saved: 'The poster is downloaded and the message is copied. Attach both in WhatsApp.',
    notFound: 'No certificate was found with that number. You can type the details below.', down: 'The page could not load. Check the internet and try again.',
  },
};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const RESULTS = [['1', ''], ['2', ''], ['3', ''], ['', 'A'], ['', 'B'], ['', 'C']];

let lang = 'ml';
let info = null;
let category = 'kids';
let winner = { name: '', item: '', position: '1', grade: '', madrasa: '' };
let fromCertificate = false;
let shot = null;
let avatar = null; // null: the one that suits the item
let cutting = null;
let photoNote = '';
let blob = null;

const t = (k) => T[lang][k];
const words = () => `${itemName(winner.item, lang)}, ${categoryName(winner.item, lang)}`;

function setLang(l) {
  lang = l;
  document.documentElement.lang = l;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  $('lang').textContent = t('other');
  $('lang').lang = l === 'ml' ? 'en' : 'ml';
  for (const id of ['e-item', 'e-name', 'e-madrasa', 'done-status', 'page-status']) $(id).textContent = '';
  renderForm();
  renderPhoto();
  if (blob) $('caption').value = message();
  try { localStorage.setItem('sg-lang', l); } catch {}
}
$('lang').addEventListener('click', () => setLang(lang === 'ml' ? 'en' : 'ml'));

function show(n) {
  for (const i of [1, 2, 3]) $('step' + i).hidden = i !== n;
  $('page-status').textContent = '';
  if (n === 2) renderPhoto();
  const h = $('step' + n).querySelector('h1');
  h.focus({ preventScroll: true });
  (n === 1 ? document.body : h).scrollIntoView({ block: 'start' });
}

/* ── 1 · details ── */
function renderForm() {
  $('results').innerHTML = RESULTS.map(([position, grade], i) => {
    const on = position === winner.position && (position || grade === winner.grade);
    return `<button type="button" data-r="${i}" aria-pressed="${!!on}">${positionText({ position, grade }, lang)}</button>`;
  }).join('');
  $('cats').innerHTML = SARGAMELA.categories.map((c) => `<button type="button" data-c="${c.id}" aria-pressed="${c.id === category}">${c[lang]}</button>`).join('');
  $('items').innerHTML = SARGAMELA.events
    .filter((e) => e[1] === category)
    .map((e) => `<button type="button" data-i="${e[0]}" aria-pressed="${e[0] === winner.item}">${esc(itemName(e[0], lang))}</button>`)
    .join('');
  $('madrasa').innerHTML = `<option value="">${t('choose')}</option>` + madrasaList(info?.madrasas).map((m) => `<option value="${esc(m.en)}"${m.en === winner.madrasa ? ' selected' : ''}>${esc(m[lang])}</option>`).join('');
}
$('results').addEventListener('click', (e) => {
  const r = RESULTS[e.target.closest('[data-r]')?.dataset.r];
  if (!r) return;
  [winner.position, winner.grade] = r;
  renderForm();
});
$('cats').addEventListener('click', (e) => {
  const c = e.target.closest('[data-c]')?.dataset.c;
  if (!c || c === category) return;
  category = c;
  winner.item = '';
  renderForm();
});
$('items').addEventListener('click', (e) => {
  const i = e.target.closest('[data-i]')?.dataset.i;
  if (!i) return;
  winner.item = i;
  avatar = null;
  $('e-item').textContent = '';
  renderForm();
});
$('name').addEventListener('input', () => ($('e-name').textContent = ''));
$('madrasa').addEventListener('change', () => {
  winner.madrasa = $('madrasa').value;
  $('e-madrasa').textContent = '';
});
$('step1').addEventListener('submit', (e) => {
  e.preventDefault();
  winner.name = $('name').value.replace(/\s+/g, ' ').trim();
  winner.madrasa = $('madrasa').value;
  const bad = [['item', winner.item, 'cats'], ['name', winner.name, 'name'], ['madrasa', winner.madrasa, 'madrasa']].filter(([k, v]) => {
    $('e-' + k).textContent = v ? '' : t('e' + k[0].toUpperCase() + k.slice(1));
    return !v;
  });
  if (bad.length) {
    const el = $(bad[0][2]);
    (el.querySelector('button') || el).focus();
    return el.scrollIntoView({ block: 'center' });
  }
  show(2);
});

/* ── 2 · photo ── */
const drawWindow = photoWindow($('window'), $('zoom'), () => ({ shot, avatar: avatar || avatarFor(winner.item), tone: toneOf(winner) }));
function renderPhoto() {
  $('who').textContent = winner.item ? `${winner.name} · ${positionText(winner, lang)} · ${words()}` : '';
  $('photo-hint').textContent = t(shot ? 'hintSet' : 'hintNone');
  $('choose').textContent = t(shot ? 'change' : 'pick');
  $('drop').hidden = $('zoom-box').hidden = !shot;
  $('turn').disabled = !!shot && shot.cut === undefined; // still looking for the person
  $('cut-box').hidden = !shot?.cut;
  $('cut').checked = !!shot?.useCut;
  $('avatars').hidden = !!shot;
  for (const b of $('avatars').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.a === (avatar || avatarFor(winner.item)));
  $('photo-status').textContent = photoNote ? t(photoNote) : '';
  $('back').hidden = fromCertificate;
  $('window').setAttribute('aria-label', $('photo-hint').textContent);
  drawWindow();
}
$('file').addEventListener('click', () => loadEngine().catch(() => {})); // so it is ready by the time a photo is chosen
async function usePhoto(file) {
  if (!file) return;
  let mine;
  $('make').disabled = true; // a poster made before the photo has opened would leave it out
  try {
    mine = await openPhoto(file);
  } catch (e) {
    photoNote = e.code || 'badImage';
    return renderPhoto();
  } finally {
    $('make').disabled = false;
  }
  shot = mine;
  cutOut(mine);
}
function cutOut(mine) {
  photoNote = 'cutting';
  renderPhoto();
  cutting = removeBackground(mine).then((how) => {
    if (shot !== mine) return; // another photo was chosen meanwhile
    photoNote = how === 'ok' ? '' : how;
    renderPhoto();
  });
}
$('file').addEventListener('change', () => {
  usePhoto($('file').files[0]);
  $('file').value = '';
});
$('window').addEventListener('dragover', (e) => e.preventDefault());
$('window').addEventListener('drop', (e) => {
  e.preventDefault();
  usePhoto(e.dataTransfer.files[0]);
});
$('less').addEventListener('click', () => drawWindow.zoomBy(1 / 1.1));
$('more').addEventListener('click', () => drawWindow.zoomBy(1.1));
$('fit').addEventListener('click', () => (fitShot(shot), drawWindow()));
$('turn').addEventListener('click', () => (turnShot(shot), cutOut(shot)));
$('drop').addEventListener('click', () => {
  shot = null;
  photoNote = '';
  renderPhoto();
});
$('cut').addEventListener('change', () => {
  showCut(shot, $('cut').checked);
  drawWindow();
});
$('avatars').addEventListener('click', (e) => {
  if (!e.target.dataset.a) return;
  avatar = e.target.dataset.a;
  renderPhoto();
});
$('back').addEventListener('click', () => show(1));

/* ── 3 · poster ── */
const message = () => caption(info, [`${mark(winner.position)} ${itemName(winner.item, lang)} · ${categoryName(winner.item, lang)}: *${positionText(winner, lang)}*`, winner.name, madrasaName(winner.madrasa, lang, info.madrasas)], lang);
const fileName = () => safeName(`Sargamela Poster - ${winner.name}`) + '.jpg';
$('make').addEventListener('click', async () => {
  $('make').disabled = true;
  $('make').textContent = t('making');
  try {
    if (shot?.useCut && shot.cut === undefined) await cutting;
    const canvas = document.createElement('canvas');
    await paintPoster(canvas, winner, { shot, avatar }, info);
    blob = await toJpeg(canvas);
    URL.revokeObjectURL($('poster').src);
    $('poster').src = URL.createObjectURL(blob);
    $('poster').alt = `${winner.name}, ${positionText(winner, lang)}, ${words()}`;
    $('caption').value = message();
    $('done-status').textContent = '';
    show(3);
  } catch (e) {
    console.error(e);
    $('page-status').textContent = t('makeFail');
  } finally {
    $('make').disabled = false;
    $('make').textContent = t('make');
  }
});
$('share').addEventListener('click', async () => {
  const how = await sharePoster(blob, fileName(), $('caption').value, save);
  $('done-status').textContent = how === 'cancelled' ? '' : t(how);
});
$('download').addEventListener('click', () => save(blob, fileName()));
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('caption').value);
    $('done-status').textContent = t('copied');
  } catch {
    $('caption').select();
    $('done-status').textContent = t('copyFail');
  }
});
$('edit').addEventListener('click', () => show(fromCertificate ? 2 : 1));
$('again').addEventListener('click', () => {
  if (fromCertificate) return void (location.href = '/poster');
  winner = { ...winner, name: '', item: '' }; // the madrasa and result often repeat
  shot = avatar = blob = null;
  photoNote = '';
  $('name').value = '';
  renderForm();
  show(1);
});

/* ── start ── */
try { if (localStorage.getItem('sg-lang') === 'en') lang = 'en'; } catch {}
try {
  const no = new URLSearchParams(location.search).get('no');
  if (no) {
    // without internet, or before it was sent, the team's own device has the certificate
    const res = await fetch('/api/certificates?verify=' + encodeURIComponent(no)).catch(() => null);
    const data = res?.ok ? await res.json() : await find(no, res?.status === 404);
    if (data) {
      winner = data.cert;
      info = data.design;
      fromCertificate = true;
      $('step1').hidden = true;
    }
  }
  if (!info) {
    const res = await fetch('/api/settings?public').catch(() => null);
    info = res?.ok ? await res.json() : (await find())?.design;
    if (!info) throw new Error('No settings');
  }
  setLang(lang);
  if (fromCertificate) show(2);
  else if (no) $('page-status').textContent = t('notFound');
  warmUp();
} catch (e) {
  console.error(e);
  setLang(lang);
  $('step1').hidden = true;
  $('page-status').textContent = t('down');
}
