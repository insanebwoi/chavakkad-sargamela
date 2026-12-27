// /api/settings — everything that is the same on every certificate and poster.
//   GET ?public   what the poster page needs: names, date, venue, madrasas; never the signatures, their names or the seal (public)
//   GET           everything                                                                        (passcode)
//   PUT           any of { complex, name1, name2, footer, lang, date, venue, frame, madrasas, sig1, sig2, seal } (passcode)
//                 a picture is a PNG data URL, or null to remove it
import { redis, json, handle, checkPasscode, readSettings } from './_lib/store.js';
import { PICTURES, settingsChange } from '../public/js/rules.js';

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
    const b = settingsChange(await req.json().catch(() => null));
    const { site, ...next } = { ...(await readSettings()), ...b };
    for (const k of PICTURES) delete next[k];
    const cmds = [['SET', 'sg:settings', JSON.stringify(next)]];
    for (const k of PICTURES) if (k in b) cmds.push(b[k] === null ? ['HDEL', 'sg:img', k] : ['HSET', 'sg:img', k, b[k]]);
    await redis(cmds);
    return json(await readSettings());
  });
}
