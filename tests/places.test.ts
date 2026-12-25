// The order of the places: all six before any comes back, never the same twice in a row, different every run.
import { order } from '../src/order.ts';
const n = 6, firsts = new Set<number>(), fail = (m: string) => { console.error('FAIL', m); process.exit(1); };
for (let seed = 1; seed <= 300; seed++) {
  const r = Array.from({ length: n * 5 }, (_, i) => order(seed, i, n));
  for (let d = 0; d < 5; d++) if (new Set(r.slice(d * n, d * n + n)).size !== n) fail(`seed ${seed}: a place came back early`);
  if (r.some((p, i) => i && p === r[i - 1])) fail(`seed ${seed}: same place twice in a row`);
  firsts.add(r[0]);
}
if (firsts.size !== n) fail('some places never come first');
console.log('places ok: all', n, 'before a repeat, never twice in a row, any can come first');
