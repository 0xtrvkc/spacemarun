// What a player may be called. The game and the score service both use this, so they always agree.
export const LONGEST = 14;
/** Words that have no place on a board anyone can read. Checked with the usual digit tricks undone. */
const NO = /n[i1]gg|f[a4]gg|k[i1]ke|ch[i1]nk|sp[i1]ck?$|tr[a4]nny|r[a4]p[ei]|h[i1]tl|n[a4]z[i1]|c[u]nt|p[a4]ed[o0]/i;
/** The name as it will be shown, or nothing if it can't be used. */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const name = [...raw.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.!?'-]/gu, '').replace(/\p{M}{4,}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim();
  return /[\p{L}\p{N}]/u.test(name) && !NO.test(name.replace(/[^\p{L}\p{N}]/gu, '')) ? name : '';
}
