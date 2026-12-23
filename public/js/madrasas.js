// The complex's madrasas. In Settings each is a line "English name | Malayalam name". Certificates are
// saved with the first name; the Malayalam one is used on posters and Malayalam pages.

/** Same text typed in different ways compares equal (old-style chillus, invisible joiners, punctuation). */
const CHILLU = { 'ന്\u200d': 'ൻ', 'ര്\u200d': 'ർ', 'ല്\u200d': 'ൽ', 'ള്\u200d': 'ൾ', 'ണ്\u200d': 'ൺ' };
export const fold = (s) =>
  String(s ?? '')
    .normalize('NFC')
    .replace(/[നരലളണ]്\u200d/g, (m) => CHILLU[m])
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '');

const split = (line) => line.split('|').map((x) => x.trim());

/** ["Thiruvatra | തിരുവത്ര"] → [{ en, ml }] */
export const madrasaList = (lines = []) => lines.map(split).map(([en, ml]) => ({ en, ml: ml || en }));
const find = (name, lines) => madrasaList(lines).find((m) => fold(m.en) === fold(name) || fold(m.ml) === fold(name));
export const madrasaName = (name, lang, lines) => find(name, lines)?.[lang === 'ml' ? 'ml' : 'en'] || name;
/** However it was typed, a listed madrasa is always saved the same way. */
export const listedName = (name, lines) => find(name, lines)?.en || name;
