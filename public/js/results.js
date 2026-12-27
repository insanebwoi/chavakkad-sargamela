// The public results: only the items that the team has allowed (Admin → Results), each with its poster. The photo from
// the event is on it only if that is allowed too.
import { SARGAMELA } from './events.js';
import { itemName, categoryName, save, safeName } from './cert-render.js';
import { madrasaName } from './madrasas.js';
import { caption, entriesOf, mark, paintResults, toJpeg } from './poster-render.js';
import { resultsPdf } from './results-pdf.js';
import { sharePoster } from './photo.js';

const T = {
  ml: {
    other: 'English', navCert: 'സർട്ടിഫിക്കറ്റ്', navResults: 'ഫലം', navFrame: 'ഫ്രെയിം', navPoster: 'പോസ്റ്റർ', knm: 'കേരള നദ്‌വത്തുൽ മുജാഹിദീൻ', zone: 'ചാവക്കാട് സോണൽ കമ്മിറ്റി',
    heading: 'മത്സരഫലം', none: 'ഫലം പ്രസിദ്ധീകരിക്കുമ്പോൾ ഇവിടെ കാണാം.', back: 'എല്ലാ ഫലങ്ങളും', full: 'മുഴുവൻ ഫലവും ഡൗൺലോഡ് ചെയ്യുക (PDF)', making: 'PDF തയ്യാറാക്കുന്നു…', noPdf: 'PDF തയ്യാറാക്കാനായില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കുക.', photo: 'ഫോട്ടോ',
    share: 'വാട്സ്ആപ്പിൽ അയക്കുക', download: 'ഡൗൺലോഡ്', loading: 'ഫലം എടുക്കുന്നു…',
    down: 'ഫലം ഇപ്പോൾ കാണിക്കാനായില്ല. കുറച്ച് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.', gone: 'ഈ ഇനത്തിന്റെ ഫലം ഇപ്പോൾ ലഭ്യമല്ല.',
    file: 'പോസ്റ്റർ തയ്യാറാക്കാനായില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കുക.', saved: 'പോസ്റ്റർ ഡൗൺലോഡ് ചെയ്തു, സന്ദേശം കോപ്പി ചെയ്തു. രണ്ടും വാട്സ്ആപ്പിൽ ചേർക്കുക.',
  },
  en: {
    other: 'മലയാളം', navCert: 'Certificate', navResults: 'Results', navFrame: 'Frame', navPoster: 'Poster', knm: 'Kerala Nadvathul Mujahideen', zone: 'Chavakkad Zonal Committee',
    heading: 'Results', none: 'Results appear here once they are published.', back: 'All results', full: 'Download full results (PDF)', making: 'Making the PDF…', noPdf: 'The PDF could not be made. Check the internet and try again.', photo: 'Photo',
    share: 'Send on WhatsApp', download: 'Download', loading: 'Getting the results…',
    down: 'The results could not be shown just now. Try again in a little while.', gone: 'The result of this item is not available now.',
    file: 'The poster could not be made. Check the internet and try again.', saved: 'The poster is downloaded and the message is copied. Attach both in WhatsApp.',
  },
};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let lang = 'ml';
let info = null;
let results = [];
let now = null; // the item that is open
let message = 'loading';
let turn = 0;
let poster = null; // the file of the poster on the page

const NTH = { ml: ['', 'ഒന്നാം സ്ഥാനം', 'രണ്ടാം സ്ഥാനം', 'മൂന്നാം സ്ഥാനം'], en: ['', '1st', '2nd', '3rd'] };
const say = (key, err = false) => {
  message = key;
  $('page-status').textContent = key ? T[lang][key] : '';
  $('page-status').className = 'status' + (err ? ' err' : '');
};
const entries = (r) => entriesOf(r.winners, r.item, info.madrasas);
const from = (e) => madrasaName(e.from, lang, info.madrasas);
/** Who won, in the language of the page: a child, or for a group item the madrasa. */
const who = (e) => (e.team ? [from(e), e.names.join(', ')] : [e.names[0], from(e)]);

function render() {
  $('list').hidden = !info || !!now;
  $('one').hidden = !now;
  if (!info) return;
  $('none').hidden = results.length > 0;
  $('full').hidden = !results.length;
  $('items').innerHTML = SARGAMELA.categories.map((c) => {
    const mine = SARGAMELA.events.filter((e) => e[1] === c.id).map((e) => results.find((r) => r.item === e[0])).filter(Boolean);
    return mine.length ? `<h2>${c[lang]}</h2><ul class="won-list">${mine.map((r) => `<li><a href="/results?item=${r.item}" data-i="${r.item}"><b>${esc(itemName(r.item, lang))}</b>${entries(r).map((e) => `<span><i class="p${e.position}">${e.position}</i>${esc(who(e)[0])}</span>`).join('')}${r.photo ? `<small>${T[lang].photo}</small>` : ''}</a></li>`).join('')}</ul>` : '';
  }).join('');
  if (!now) return;
  $('o-item').textContent = itemName(now.item, lang);
  $('o-cat').textContent = categoryName(now.item, lang);
  $('o-places').innerHTML = entries(now).map((e) => `<li><i class="p${e.position}" aria-label="${NTH[lang][e.position]}">${e.position}</i><div><b>${esc(who(e)[0])}</b><small>${esc(who(e)[1])}</small></div></li>`).join('');
  $('poster').alt = `${itemName(now.item, lang)}: ${entries(now).map((e) => `${NTH[lang][e.position]} ${who(e)[0]}`).join(', ')}`;
}
function setLang(l) {
  lang = l;
  document.documentElement.lang = l;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = T[l][el.dataset.t];
  $('lang').textContent = T[l].other;
  $('lang').lang = l === 'ml' ? 'en' : 'ml';
  $('page-status').textContent = message ? T[l][message] : '';
  render();
  try { localStorage.setItem('sg-lang', l); } catch {}
}
$('lang').addEventListener('click', () => setLang(lang === 'ml' ? 'en' : 'ml'));

/** The allowed photo, or nothing if it does not come: the names are what matters. */
async function photoOf(r) {
  try {
    const res = await fetch(`/api/results?public&photo=${r.item}&v=${r.photo}`);
    return res.ok ? await createImageBitmap(await res.blob()) : null;
  } catch {
    return null;
  }
}
/** Opens what the address asks for: one item, or the list. */
async function go(focus) {
  const mine = ++turn;
  const code = new URLSearchParams(location.search).get('item');
  now = results.find((r) => r.item === code) || null;
  $('shown').hidden = true;
  say(code && !now ? 'gone' : '');
  render();
  if (focus) {
    scrollTo(0, 0);
    (now ? $('o-item') : $('list').querySelector('h1')).focus({ preventScroll: true });
  }
  if (!now) return;
  const r = now;
  try {
    const canvas = document.createElement('canvas');
    await paintResults(canvas, r.item, entries(r), info, r.photo && (await photoOf(r)));
    const blob = await toJpeg(canvas);
    if (mine !== turn) return;
    poster = blob;
    URL.revokeObjectURL($('poster').src);
    $('poster').src = URL.createObjectURL(blob);
    $('shown').hidden = false;
  } catch (e) {
    console.error(e);
    if (mine === turn) say('file', true);
  }
}
addEventListener('popstate', () => go(true));
const open = (e, url) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  history.pushState(null, '', url);
  go(true);
};
$('items').addEventListener('click', (e) => e.target.closest('a') && open(e, e.target.closest('a').href));
$('back').addEventListener('click', (e) => open(e, '/results'));

$('one').addEventListener('click', async (e) => {
  const act = e.target.dataset.do;
  if (!act || !poster) return;
  const name = safeName(`Sargamela Results - ${itemName(now.item)} ${categoryName(now.item)}`) + '.jpg';
  if (act === 'download') return save(poster, name);
  const text = caption(info, [`*${itemName(now.item, lang)} · ${categoryName(now.item, lang)}*`, ...entries(now).map((x) => `${mark(x.position)} ${who(x).filter(Boolean).join(' – ')}`), '', `${location.origin}/results?item=${now.item}`], lang);
  if ((await sharePoster(poster, name, text, save)) === 'saved') say('saved');
});

/** Every published result in one file, in the language of the page. */
$('full').addEventListener('click', async () => {
  $('full').disabled = true;
  $('full').textContent = T[lang].making;
  say('');
  try {
    const list = SARGAMELA.events.map((e) => results.find((r) => r.item === e[0])).filter(Boolean).map((r) => ({ item: r.item, entries: entries(r) }));
    save(await resultsPdf(list, info, lang), 'Madrasa Sargamela Results.pdf');
  } catch (e) {
    console.error(e);
    say('noPdf', true);
  }
  $('full').disabled = false;
  $('full').textContent = T[lang].full;
});

/* ── start ── */
try { if (localStorage.getItem('sg-lang') === 'en') lang = 'en'; } catch {}
setLang(lang);
try {
  const res = await fetch('/api/results?public');
  if (!res.ok) throw new Error(`The server answered ${res.status}.`);
  ({ design: info, results } = await res.json());
  await go();
} catch (e) {
  console.error(e);
  say('down', true);
}
