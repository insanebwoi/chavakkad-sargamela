// The common photo frame: anyone puts a photo in it, and only their name stands at the bottom. The photo stays on the device.
import { save, safeName } from './cert-render.js';
import { H, W, toJpeg } from './poster-render.js';
import { BOX, drawFramed, frameWith, paintFrame } from './result-render.js';
import { fitShot, openPhoto, photoWindow, sharePoster, turnShot } from './photo.js';
import { settings } from './nav.js';

const T = {
  ml: {
    other: 'English', navCert: 'സർട്ടിഫിക്കറ്റ്', navResults: 'ഫലം', navFrame: 'ഫ്രെയിം', navPoster: 'പോസ്റ്റർ', knm: 'കേരള നദ്‌വത്തുൽ മുജാഹിദീൻ', zone: 'ചാവക്കാട് സോണൽ കമ്മിറ്റി',
    heading: 'സർഗ്ഗമേള ഫോട്ടോ ഫ്രെയിം', pick: 'ഫോട്ടോ ചേർക്കുക', change: 'ഫോട്ടോ മാറ്റുക', name: 'പേര്', zoom: 'വലുപ്പം', turn: 'തിരിക്കുക', fit: 'ആദ്യത്തെ പോലെ',
    hint: 'ഫോട്ടോ വലിച്ച് നീക്കാം. വലുപ്പം താഴെ മാറ്റാം.', privacy: 'ഫോട്ടോ ഈ ഫോണിൽ തന്നെ നിൽക്കും. എവിടേക്കും അപ്‌ലോഡ് ചെയ്യുന്നില്ല.',
    share: 'വാട്സ്ആപ്പിൽ അയക്കുക', download: 'ഡൗൺലോഡ്', closed: 'ഫോട്ടോ ഫ്രെയിം ഇപ്പോൾ ലഭ്യമല്ല.', saved: 'ഫോട്ടോ ഡൗൺലോഡ് ചെയ്തു.',
    notImage: 'ഇത് ഫോട്ടോ അല്ല. JPG അല്ലെങ്കിൽ PNG തിരഞ്ഞെടുക്കുക.', badImage: 'ഈ ഫോട്ടോ തുറക്കാനായില്ല. മറ്റൊന്ന് തിരഞ്ഞെടുക്കുക.', failed: 'ഫ്രെയിം തയ്യാറാക്കാനായില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കുക.',
  },
  en: {
    other: 'മലയാളം', navCert: 'Certificate', navResults: 'Results', navFrame: 'Frame', navPoster: 'Poster', knm: 'Kerala Nadvathul Mujahideen', zone: 'Chavakkad Zonal Committee',
    heading: 'Sargamela photo frame', pick: 'Add a photo', change: 'Change photo', name: 'Name', zoom: 'Size', turn: 'Turn', fit: 'Fit again',
    hint: 'Drag the photo to move it. Change its size below.', privacy: 'The photo stays on this phone. It is not uploaded anywhere.',
    share: 'Send on WhatsApp', download: 'Download', closed: 'The photo frame is not available now.', saved: 'The photo is downloaded.',
    notImage: 'That is not a photo. Choose a JPG or PNG.', badImage: 'That photo could not be opened. Choose another one.', failed: 'The frame could not be made. Check the internet and try again.',
  },
};
const $ = (id) => document.getElementById(id);
let lang = 'ml';
let shot = null;
let over = null;
let message = '';

const say = (key, err = false) => {
  message = key;
  $('page-status').textContent = key ? T[lang][key] : '';
  $('page-status').className = 'status' + (err ? ' err' : '');
};
function setLang(l) {
  lang = l;
  document.documentElement.lang = l;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = T[l][el.dataset.t];
  $('pick').textContent = T[l][shot ? 'change' : 'pick'];
  $('zoom').setAttribute('aria-label', T[l].zoom);
  $('lang').textContent = T[l].other;
  $('lang').lang = l === 'ml' ? 'en' : 'ml';
  $('page-status').textContent = message ? T[l][message] : '';
  try { localStorage.setItem('sg-lang', l); } catch {}
}
$('lang').addEventListener('click', () => setLang(lang === 'ml' ? 'en' : 'ml'));

const draw = photoWindow($('frame'), $('zoom'), () => ({ shot }), { w: 1620, h: 2025, k: 0.6, paint: (c, look) => {
  drawFramed(c, look.shot, over);
  if (look.shot) return;
  // nothing chosen yet: a plus says that the window can be pressed
  c.fillStyle = '#1d4792';
  c.fillRect(W / 2 - 90, H / 2 - 12, 180, 24);
  c.fillRect(W / 2 - 12, H / 2 - 90, 24, 180);
} });
let turn = 0;
/** The name changed: the frame is drawn again, and the last one typed wins. */
async function redraw() {
  const mine = ++turn;
  const next = await frameWith($('name').value);
  if (mine === turn) (over = next), draw();
}
$('name').addEventListener('input', () => redraw().catch(() => say('failed', true)));
$('pick').addEventListener('click', () => (($('file').value = ''), $('file').click()));
$('frame').addEventListener('click', () => !shot && $('pick').click());
$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  if (!file) return;
  say('');
  try {
    shot = await openPhoto(file, BOX, 2200);
    $('tools').hidden = $('out').hidden = false;
    setLang(lang);
    draw();
  } catch (e) {
    say(T.en[e.code] ? e.code : 'badImage', true);
  }
});
$('less').addEventListener('click', () => draw.zoomBy(1 / 1.1));
$('more').addEventListener('click', () => draw.zoomBy(1.1));
$('fit').addEventListener('click', () => (fitShot(shot), draw()));
$('turn').addEventListener('click', () => (turnShot(shot), draw()));

const out = (id, fn) =>
  $(id).addEventListener('click', async () => {
    $(id).disabled = true;
    try {
      const canvas = document.createElement('canvas');
      await paintFrame(canvas, shot, $('name').value);
      await fn(await toJpeg(canvas), safeName(`Sargamela - ${$('name').value.trim() || 'photo'}`) + '.jpg');
    } catch (e) {
      console.error(e);
      say('failed', true);
    } finally {
      $(id).disabled = false;
    }
  });
out('download', (blob, name) => (save(blob, name), say('saved')));
out('share', async (blob, name) => (await sharePoster(blob, name, `മദ്റസ സർഗ്ഗമേള · KNM ചാവക്കാട്\n${location.origin}/frame`, save)) === 'saved' && say('saved'));

/* ── start ── */
try { if (localStorage.getItem('sg-lang') === 'en') lang = 'en'; } catch {}
setLang(lang);
const info = await settings;
if (!info?.frame) say('closed');
else {
  try {
    await redraw();
    $('maker').hidden = false;
  } catch (e) {
    console.error(e);
    say('failed', true);
  }
}
