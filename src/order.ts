/** The order for this run: all of them, shuffled, then all of them again in another order. Never the same one twice in a row. */
export function order(seed: number, leg: number, n: number) {
  const round = Math.floor(leg / n);
  const deal = (r: number) => { let s = ((seed >>> 0) % 2147483000) + r * 7919 + 1; const a = Array.from({ length: n }, (_, i) => i); for (let i = 0; i < 5; i++) s = (s * 16807) % 2147483647; for (let i = n - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let now = deal(0); for (let r = 1; r <= round; r++) { const last = now[n - 1]; now = deal(r); if (now[0] === last) [now[0], now[1]] = [now[1], now[0]]; } return now[leg % n];
}
