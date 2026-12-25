import assert from 'node:assert/strict';
import { FAULT, HUNT, HUNTERS } from '../src/hunters.ts';
import { order } from '../src/order.ts';

// Everybody gets a turn before anyone comes back, and nobody comes twice in a row.
for (let seed = 1; seed < 300; seed++) {
  const runs = Array.from({ length: 24 }, (_, i) => order(seed, i, HUNTERS.length));
  for (let i = 0; i < 24; i += 6) assert.equal(new Set(runs.slice(i, i + 6)).size, 6);
  for (let i = 1; i < 24; i++) assert.notEqual(runs[i], runs[i - 1]);
}
for (const k of HUNTERS) {
  const h = HUNT[k], last = Math.max(...h.says.map((s) => s[0]), ...h.cues.map((c) => c[0]));
  assert(h.secs >= 5 && h.secs <= 6.5 && last < h.secs - 0.5, `${k}: everything is said before the report comes up`);
  for (const list of [h.says, h.cues]) for (let i = 1; i < list.length; i++) assert(list[i][0] > list[i - 1][0], `${k}: in order`);
  assert(h.taunts.length >= 3 && h.causes.length >= 5 && h.hello && h.doom && h.story);
  assert(!/warhammer|space marine|emperor|khorne|nurgle|skulls? for/i.test(JSON.stringify(h)), `${k}: our own names only`);
}
assert(Math.min(...Object.values(FAULT)) > 3);
console.log('hunters ok');
