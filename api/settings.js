// /api/settings — everything that is the same on every certificate and poster.
//   GET ?public   what the poster page needs: names, date, venue, madrasas; never the signatures, their names or the seal (public)
//   GET           everything                                                                        (passcode)
//   PUT           any of { template, qr, complex, name1, name2, footer, lang, date, venue, madrasas, sig1, sig2, seal } (passcode)
//                 a picture is a PNG data URL, or null to remove it
import { redis, json, handle, checkPasscode, HttpError, clean, readSettings } from './_lib/store.js';

export function GET(req) {
  return handle(async () => {
    if (new URL(req.url).searchParams.has('public')) {
      const { sig1, sig2, seal, name1, name2, ...open } = await readSettings();
      return json(open);
    }
    await checkPasscode(req);
    return json(await readSettings());
  });
}

export function PUT(req) {
  return handle(async () => {
    await checkPasscode(req);
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== 'object') throw new HttpError(400, 'Nothing to save.');
    const { sig1, sig2, seal, site, ...next } = await readSettings();
    if ('complex' in b) {
      next.complex = clean(b.complex, 80);
      if (!next.complex) throw new HttpError(400, 'The complex needs a name.');
    }
    if ('template' in b) next.template = ['tiles', 'poster', 'quilt'].includes(b.template) ? b.template : 'tiles';
    for (const k of ['name1', 'name2']) if (k in b) next[k] = clean(b[k], 60);
    if ('qr' in b) next.qr = b.qr === true;
    if ('footer' in b) next.footer = clean(b.footer, 60);
    if ('date' in b) {
      next.date = clean(b.date, 10);
      if (next.date && !(/^\d{4}-\d\d-\d\d$/.test(next.date) && !isNaN(new Date(next.date)))) throw new HttpError(400, 'That date is not right.');
    }
    if ('venue' in b) next.venue = String(b.venue ?? '').split('\n').map((l) => clean(l, 24)).filter(Boolean).slice(0, 2).join('\n');
    if ('lang' in b) next.lang = b.lang === 'ml' ? 'ml' : 'en';
    if ('madrasas' in b) {
      if (!Array.isArray(b.madrasas)) throw new HttpError(400, 'The madrasas must be a list.');
      next.madrasas = [...new Set(b.madrasas.map((m) => clean(m, 140)).filter(Boolean))].slice(0, 300);
    }
    const cmds = [['SET', 'sg:settings', JSON.stringify(next)]];
    for (const k of ['sig1', 'sig2', 'seal']) {
      if (!(k in b)) continue;
      if (b[k] === null) cmds.push(['HDEL', 'sg:img', k]);
      else if (typeof b[k] === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(b[k]) && b[k].length < 600_000) cmds.push(['HSET', 'sg:img', k, b[k]]);
      else throw new HttpError(400, 'That picture could not be used. Try a smaller PNG or JPG.');
    }
    await redis(cmds);
    return json(await readSettings());
  });
}
