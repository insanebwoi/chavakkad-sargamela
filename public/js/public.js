// The public page: a certificate number (typed, or in a link like /?no=KNM/SM/2026/5830) → the certificate,
// ready to download as a PDF or an image. Only someone who has the number can open a certificate.
import { paint, prepare, toPdf, toPng, save, safeName, positionText, itemName, categoryName } from './cert-render.js';
import { madrasaName } from './madrasas.js';
import { find as kept } from './offline.js';
import { readNumber } from './rules.js';

const T = {
  ml: {
    knm: 'കേരള നദ്‌വത്തുൽ മുജാഹിദീൻ', zone: 'ചാവക്കാട് സോണൽ കമ്മിറ്റി',
    heading: 'നിങ്ങളുടെ ഇ-സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ് ചെയ്യാം', label: 'സർട്ടിഫിക്കറ്റ് നമ്പർ', find: 'കാണുക',
    hint: 'നമ്പർ സർട്ടിഫിക്കറ്റിന്റെ താഴെ കാണാം.',
    pdf: 'ഇ-സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ് (PDF)', png: 'ചിത്രം ഡൗൺലോഡ്', share: 'ഷെയർ ചെയ്യുക', poster: 'അഭിനന്ദന പോസ്റ്റർ ഉണ്ടാക്കുക', navCert: 'സർട്ടിഫിക്കറ്റ്', navResults: 'ഫലം', navFrame: 'ഫ്രെയിം', navPoster: 'പോസ്റ്റർ', other: 'English',
    format: 'നമ്പർ മുഴുവനായി ടൈപ്പ് ചെയ്യുക. ഉദാഹരണം: KNM/SM/2026/5830', checking: 'പരിശോധിക്കുന്നു…',
    none: (no) => `${no} എന്ന നമ്പറിൽ സർട്ടിഫിക്കറ്റ് ഇല്ല. നമ്പർ ഒന്നുകൂടി നോക്കുക.`,
    busy: 'കുറേ തവണ തെറ്റായ നമ്പർ നൽകി. പത്ത് മിനിറ്റ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.',
    down: 'ഇപ്പോൾ പരിശോധിക്കാൻ കഴിഞ്ഞില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കുക.',
    file: 'ഫയൽ തയ്യാറാക്കാൻ കഴിഞ്ഞില്ല. Chrome ബ്രൗസറിൽ തുറന്ന് വീണ്ടും ശ്രമിക്കുക.',
  },
  en: {
    knm: 'Kerala Nadvathul Mujahideen', zone: 'Chavakkad Zonal Committee',
    heading: 'Download your e-certificate', label: 'Certificate number', find: 'Show',
    hint: 'The number is at the bottom of the certificate.',
    pdf: 'Download e-certificate (PDF)', png: 'Download image', share: 'Share', poster: 'Make a poster', navCert: 'Certificate', navResults: 'Results', navFrame: 'Frame', navPoster: 'Poster', other: 'മലയാളം',
    format: 'Type the full number, for example KNM/SM/2026/5830.', checking: 'Checking…',
    none: (no) => `There is no certificate with the number ${no}. Check it and try again.`,
    busy: 'Too many wrong numbers. Wait ten minutes and try again.',
    down: 'The number could not be checked. Check your internet connection and try again.',
    file: 'The file could not be made. Open this page in Chrome and try again.',
  },
};
const $ = (id) => document.getElementById(id);
let lang = 'ml';
let message = null; // [key, error?, argument]
let cert = null;
let design = null;

function say(key, err = false, arg) {
  message = key ? [key, err, arg] : null;
  const t = key ? T[lang][key] : '';
  $('status').textContent = typeof t === 'function' ? t(arg) : t;
  $('status').className = 'status' + (err ? ' err' : '');
}
function describe() {
  if (!cert) return;
  $('r-name').textContent = cert.name;
  $('r-won').textContent = [positionText(cert, lang), itemName(cert.item, lang), categoryName(cert.item, lang)].join(' · ');
  $('r-from').textContent = madrasaName(cert.madrasa, lang, design.madrasas);
  $('sheet').setAttribute('aria-label', `${cert.name}, ${positionText(cert, lang)}, ${itemName(cert.item, lang)}`);
}
function setLang(l) {
  lang = l;
  document.documentElement.lang = l;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = T[l][el.dataset.t];
  $('lang').textContent = T[l].other;
  $('lang').lang = l === 'ml' ? 'en' : 'ml';
  if (message) say(...message);
  describe();
  try { localStorage.setItem('sg-lang', l); } catch {}
}
$('lang').addEventListener('click', () => setLang(lang === 'ml' ? 'en' : 'ml'));

async function find(raw) {
  const no = readNumber(raw);
  $('result').hidden = true;
  if (!no) return say('format', true);
  $('no').value = no;
  $('go').disabled = true;
  say('checking');
  try {
    const res = await fetch('/api/certificates?verify=' + encodeURIComponent(no)).catch(() => null);
    // without internet, or before it was sent, the team's own device has the certificate
    const data = res?.ok ? await res.json() : await kept(no, res?.status === 404);
    if (!data && res?.status === 404) return say('none', true, no);
    if (!data && res?.status === 429) return say('busy', true);
    if (!data) throw new Error('No connection');
    cert = data.cert;
    design = await prepare(data.design);
    describe();
    $('to-poster').href = '/poster?no=' + no;
    $('result').hidden = false;
    say('');
    history.replaceState(null, '', '?no=' + no);
    await paint($('sheet'), cert, design);
    $('result').scrollIntoView({ block: 'start' });
    $('r-name').focus({ preventScroll: true });
  } catch (e) {
    console.error(e);
    say('down', true);
  } finally {
    $('go').disabled = false;
  }
}
$('find').addEventListener('submit', (e) => {
  e.preventDefault();
  find($('no').value);
});

const fileName = () => safeName(`Sargamela Certificate - ${cert.name}`);
const onClick = (id, fn) =>
  $(id).addEventListener('click', async () => {
    $(id).disabled = true;
    say('');
    try {
      await fn();
    } catch (e) {
      console.error(e);
      if (e.name !== 'AbortError') say('file', true);
    } finally {
      $(id).disabled = false;
    }
  });
onClick('pdf', async () => save(await toPdf([cert], design, 'full', { title: 'Sargamela Certificate' }), fileName() + '.pdf'));
onClick('png', async () => save(await toPng(cert, design), fileName() + '.png'));
if (navigator.canShare?.({ files: [new File([''], 'x.png', { type: 'image/png' })] })) {
  $('share').hidden = false;
  onClick('share', async () => navigator.share({ files: [new File([await toPng(cert, design)], fileName() + '.png', { type: 'image/png' })] }));
}

try { if (localStorage.getItem('sg-lang') === 'en') setLang('en'); } catch {}
const linked = new URLSearchParams(location.search).get('no');
if (linked) {
  $('no').value = linked;
  find(linked);
}
