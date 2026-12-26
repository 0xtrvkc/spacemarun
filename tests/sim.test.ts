import assert from 'node:assert/strict';
import { STEPS, Tutorial, type Skill } from '../src/tutorial.ts';
import { laneNow, BOOM_EVERY, RULES, CHARGE, CLASSES, SHIELD_EVERY, holeFrom, Sim, Act, SHOTS, type Class, invasionAt, replay, POWERS, SHAPE, type Power } from '../src/sim.ts';

// A careful player who can only see the next row and has human-ish reflexes.
function bot(s: Sim): Act[] {
  const row = s.rows.find((r) => r.z + 0.95 > s.dist);
  if (!row) return [];
  const out: Act[] = [];
  if (s.lane !== row.safe) out.push(row.safe < s.lane ? Act.Left : Act.Right);
  const o = s.obstacles.find((q) => q.z === row.z && q.lane === row.safe);
  if (o && !o.done && s.y <= 0) {
    const secs = (o.z - SHAPE[o.kind].half - s.dist) / s.speed;
    if (SHAPE[o.kind].need === 'jump' && secs < 0.2 && secs > 0) out.push(Act.Jump);
    if (SHAPE[o.kind].need === 'slide' && secs < 0.2 && s.slide < 8) out.push(Act.Slide);
  }
  return out;
}
function play(seed: number, ticks: number, brain: (s: Sim) => Act[]) {
  const s = new Sim(seed);
  while (!s.dead && s.tick < ticks) s.step(brain(s));
  return s;
}

// 1. Every course can be beaten: 40 courses, 4 minutes each, without one stumble.
let far = 0;
for (let seed = 1; seed <= 40; seed++) {
  let stumbles = 0;
  const s = new Sim(seed * 7919);
  while (!s.dead && s.tick < 60 * 240) { s.step(bot(s)); stumbles += s.events.filter((e) => e.t === 'strip').length; }
  assert.equal(s.dead, null, `seed ${seed} died: ${s.dead} at ${s.dist}`);
  assert.equal(stumbles, 0, `seed ${seed} stumbled`);
  far = s.dist;
}
// Everything turns up, and each can be passed the way it says.
{
  const seen = new Map<string, Set<string>>(); const s = new Sim(3); const news: string[] = [];
  while (s.dist < 3400) { s.step(bot(s)); for (const e of s.events) if (e.t === 'invade' || e.t === 'repelled') news.push(`${e.t} ${e.faction}`); for (const o of s.obstacles) { assert(o.z >= (SHAPE[o.kind].from ?? 0)); const f = invasionAt(o.z)?.faction ?? 'station'; if (!seen.has(f)) seen.set(f, new Set()); seen.get(f)!.add(o.kind); } }
  // Each stretch only ever shows its own things.
  assert.deepEqual([...seen].map(([f, k]) => [f, [...k].sort().join(' ')]).sort(), [['bugs', 'eggs junior swarm tail'], ['elves', 'disc elf fence portal'], ['orcs', 'biter boy bucket buggy wrecker'], ['station', 'chain forms gate grandad pod snot vending']]);
  assert.deepEqual(news.slice(0, 7), ['invade orcs', 'repelled orcs', 'invade elves', 'repelled elves', 'invade bugs', 'repelled bugs', 'invade orcs']);
}
for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) for (const far of [0, 3000]) for (const early of [0.1, 0.18]) {
  const s = new Sim(1), need = SHAPE[kind].need; s.dist = far; s.lootList = []; let done = false, hit = false;
  s.obstacles = [{ id: 1e6, kind, lane: 1, z: far + 20, hit: false, done: false, broken: false, minY: 99, touched: false }];
  while (s.dist < far + 26) { s.pickups = []; s.obstacles = s.obstacles.filter((o) => o.id === 1e6); const secs = (far + 20 - SHAPE[kind].half - 0.3 - s.dist) / s.speed, go = !done && secs < early; if (go) done = true; s.step(go ? [need === 'jump' ? Act.Jump : need === 'slide' ? Act.Slide : Act.Left] : []); hit ||= s.stage > 0; }
  assert(!hit, `${kind} at ${far} m, ${early} s early`);
}
console.log('beatable: 40 courses, last one ran', Math.round(far), 'm');

// 2. Doing nothing loses, and all three deaths happen in clumsy play.
const seen: Record<string, number> = {}; const lens: number[] = [];
let n = 1;
const clumsy = (s: Sim) => { n = (Math.imul(n, 1103515245) + 12345) >>> 0; return n % 100 < 4 ? [(n >>> 8) % 5 as Act] : bot(s).filter(() => (n >>> 4) % 10 < 1); };
for (let seed = 1; seed <= 300; seed++) { const s = play(seed, 60 * 600, clumsy); assert(s.dead); seen[s.dead!] = (seen[s.dead!] ?? 0) + 1; lens.push(s.tick / 60);
  // 3. Replaying the recorded moves gives exactly the same run.
  const again = replay(seed, JSON.parse(JSON.stringify(s.log)), s.tick);
  assert.deepEqual([again.score, again.dead, again.dist, again.tick], [s.score, s.dead, s.dist, s.tick]);
}
assert.deepEqual(Object.keys(seen).sort(), ['gulp', 'slip', 'vending']);
lens.sort((a, b) => a - b);
console.log('clumsy deaths', seen, 'median seconds', lens[150].toFixed(1));

// 5. Four hits of any kind each cost one layer; the fifth ends the run in that thing's own way.
for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) {
  const s = new Sim(1), stages: number[] = []; s.lootList = [];
  s.obstacles = [20, 60, 61.7, 100, 140, 180].map((z, i) => ({ id: 1000 + i, kind, lane: 1, z, hit: false, done: false, broken: false, minY: 99, touched: false }));
  while (!s.dead && s.dist < 200) { s.pickups = []; s.obstacles = s.obstacles.filter((o) => o.id >= 1000); s.step([]); for (const e of s.events) if (e.t === 'strip') stages.push(e.stage); }
  assert.deepEqual(stages, [1, 2, 3, 4], kind); assert(s.dist > 170 && s.dist < 181, kind + ' hits right after another are free'); assert.equal(s.dead, kind === 'vending' ? 'vending' : kind === 'snot' ? 'slip' : 'gulp');
}

// 6. Power-ups: each does its job, wears off, and never changes the course itself.
{
  const wall = (z: number, i: number, kind: keyof typeof SHAPE = 'vending') => ({ id: 2e6 + i, kind, lane: 1, z, hit: false, done: false, broken: false, minY: 99, touched: false });
  const run = (what: Power, walls: number[], metres: number, kind?: keyof typeof SHAPE) => {
    const s = new Sim(1), log: string[] = []; s.lootList = []; const mine = walls.map((z, i) => wall(z, i, kind)); s.obstacles = mine; let first = true;
    while (!s.dead && s.dist < metres) { s.pickups = first ? [{ id: 9, lane: 1, z: 8, what, taken: false }] : s.pickups.filter((p) => p.id === 9); first = false; s.obstacles = s.obstacles.filter((o) => o.id >= 2e6); s.step([]); log.push(...s.events.map((e) => e.t)); }
    return { s, log };
  };
  for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) {
    assert.equal(run('beer', [20, 35, 50], 60, kind).s.stage, 0, 'beer ' + kind); assert.equal(run('toaster', [25, 35, 50], 60, kind).s.stage, 0, 'toaster ' + kind);
    const h = run('halo', [20, 60], 70, kind); assert.equal(h.s.stage, 1, 'halo takes exactly one hit from ' + kind); assert(h.log.includes('saved'));
  }
  for (const what of Object.keys(POWERS) as Power[]) { const { s, log } = run(what, [], 260); assert(log.includes('power') && log.includes('fade'), what); assert.equal(s.power[what], 0); assert.equal(s.y, 0); }
  assert(run('toaster', [], 120).s.loot > 3); assert.equal(run('beer', [20, 35], 60).s.bonus, 50); assert(run('toaster', [], 120).s.topCombo > 3);
  // Floating: takes what lies on the floor in his own lane, power-ups too, and nothing from the others. The grapple brings the loot of every lane.
  for (const how of ['toaster', 'zip'] as const) {
    const f = new Sim(1, 'vanguard'); if (how === 'zip') f.zip = 84; else f.power.toaster = 270; f.obstacles = []; f.pickups = [{ id: 1, lane: 1, z: 34, what: 'magnet', taken: false }, { id: 2, lane: 0, z: 34, what: 'beer', taken: false }];
    const low = f.lootList = [0, 1, 2].flatMap((lane) => [20, 26, 30].map((z, i) => ({ what: 'tooth' as const, id: lane * 3 + i, lane, z, taken: false, high: false }))).sort((p, q) => p.z - q.z); while (f.dist < 40) { f.obstacles = []; f.step([]); }
    { const near = low.filter((l) => l.z <= 30); assert.equal(near.length, 3); assert.deepEqual(near.map((l) => l.taken), near.map((l) => how === 'zip' || l.lane === 1), how); } assert(f.power.magnet > 0 && !f.power.beer, how); assert.equal(f.stage, 0);
  }
  const m = new Sim(1); m.obstacles = []; m.power.magnet = 600; m.lootList = [0, 1, 2].map((lane) => ({ what: 'tooth' as const, id: lane, lane, z: 10 + lane, taken: false, high: false })); while (m.dist < 16) m.step([]); assert(m.combo === 3 && m.loot === 15, 'magnet reaches every lane');
  const a = new Sim(77), b = new Sim(77), ra: number[] = [], rb: number[] = []; const kinds = new Set<string>();
  while (a.dist < 6000) { a.step(bot(a)); for (const q of a.pickups) kinds.add(q.what); ra.push(...a.rows.slice(-1).map((q) => q.z * 10 + q.safe)); }
  while (b.dist < 6000) { b.pickups.forEach((q) => { q.taken = true; }); b.step(bot(b)); rb.push(...b.rows.slice(-1).map((q) => q.z * 10 + q.safe)); }
  assert.deepEqual([...new Set(ra)].slice(0, 80), [...new Set(rb)].slice(0, 80), 'same course with or without power-ups'); assert.equal(kinds.size, 5);
}

// 7. The combo: builds on loot and close calls, multiplies what they pay, never times out, and a hit wipes it.
{
  const s = new Sim(1); s.obstacles = []; s.pickups = []; let id = 0;
  s.lootList = Array.from({ length: 40 }, (_, i) => ({ what: 'tooth' as const, id: id++, lane: 1, z: 5 + i * 2, taken: false, high: false }));
  const paid: number[] = []; const go = (to: number) => { while (s.dist < to && !s.dead) { s.obstacles = s.obstacles.filter((o) => o.id === 5e6); s.pickups = []; s.lootList = s.lootList.filter((l) => l.z < 90); s.step([]); for (const e of s.events) if (e.t === 'loot') paid.push(e.points); } };
  go(90); assert.equal(paid.length, 40); assert.deepEqual([paid[3], paid[4], paid[11], paid[21], paid[34], paid[39]], [5, 10, 15, 20, 25, 25]);
  go(300); assert.equal(s.combo, 40, 'no timeout');
  s.obstacles = [{ id: 5e6, kind: 'forms', lane: 1, z: 320, hit: false, done: false, broken: false, minY: 99, touched: false }]; const before = s.bonus; go(330);
  assert.deepEqual([s.combo, s.times, s.stage, s.bonus, s.topCombo], [0, 1, 1, before, 40]);
  const all = new Set<string>(); const c = new Sim(4); while (c.dist < 4000) { c.step(bot(c)); for (const l of c.lootList) all.add(l.what); } assert.equal(all.size, 5);
}

// 8. Fighting back.
{
  const one = (kind: keyof typeof SHAPE, act: Act, when: number) => {
    const s = new Sim(1), ev: string[] = []; s.lootList = []; s.obstacles = [{ id: 3e6, kind, lane: 1, z: 30, hit: false, done: false, broken: false, minY: 99, touched: false }]; let done = false;
    while (s.dist < 36) { s.pickups = []; s.obstacles = s.obstacles.filter((o) => o.id === 3e6); const go = !done && 30 - SHAPE[kind].half - 0.3 - s.dist < when; if (go) done = true; s.step(go ? [act] : []); ev.push(...s.events.map((e) => e.t)); }
    return { s, ev };
  };
  for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) {
    const shot = one(kind, Act.Fire, 9), foe = !!SHAPE[kind].foe; assert.equal(shot.s.kills, foe ? 1 : 0, `squirting ${kind}`); assert.equal(shot.s.stage, foe ? 0 : 1, `squirting ${kind}`); assert.equal(shot.s.shots, SHOTS - (shot.s.tick > 0 ? 1 : 0) + (shot.ev.includes('squirt') && shot.s.shots === SHOTS ? 1 : 0));
    if (SHAPE[kind].need === 'jump') { const hop = one(kind, Act.Jump, 2.4); assert.equal(hop.s.kills, foe ? 1 : 0, `landing on ${kind}`); assert.equal(hop.s.stage, 0, `landing on ${kind}`); }
  }
  assert.equal(one('elf', Act.Fire, 20).s.kills, 0, 'she is still in the other lane');
  const dry = new Sim(1); dry.obstacles = []; let fired = 0, empty = 0; for (let i = 0; i < 120; i++) { dry.obstacles = []; dry.step([Act.Fire]); for (const e of dry.events) { if (e.t === 'squirt') fired++; if (e.t === 'dry') empty++; } }
  assert(fired <= SHOTS + 2 && empty > 0, 'the tank runs dry'); for (let i = 0; i < 700; i++) { dry.obstacles = []; dry.step([]); } assert.equal(dry.shots, SHOTS);
}

// 4. A tampered move list gives a different score.
const real = play(5, 1e5, clumsy);
assert.notEqual(replay(5, [], real.tick).score, real.score);
const nears = play(9, 60 * 60, bot); console.log('careful minute: near misses', nears.nears, 'loot', nears.loot, 'top combo', nears.topCombo, 'score', nears.score);
// The tutorial: waits for the right move, however late, early or wrong, and never lets him hit anything.
for (const cls of CLASSES) for (const side of [Act.Left, Act.Right]) for (const delay of [0, 20, 400]) for (const fidget of [false, true]) {
  let used = 0; const t = new Tutorial(cls), seen: Skill[] = []; let clock = 0, wait = 0, i = 0;
  const right = (s: Skill) => (s === 'dodge' ? side : s === 'jump' ? Act.Jump : s === 'slide' ? Act.Slide : s === 'shoot' ? Act.Fire : s === 'special' ? Act.Special : t.sim.lane === 0 ? Act.Right : Act.Left);
  while (!t.done && i++ < 9000) {
    const s = t.showing;
    if (s && seen.at(-1) !== s) { seen.push(s); wait = 0; }
    if (s && wait++ >= delay) t.act(right(s)); else if (s && fidget) { if (s !== 'dodge' && s !== 'grab') t.act(Act.Left); else t.act(Act.Jump); } else if (!s && fidget && i % 25 === 0) t.act([Act.Left, Act.Right, Act.Jump, Act.Slide][(i / 25) % 4] as Act);
    clock += t.rate; while (clock >= 1) { clock--; t.tick(); used += t.sim.events.filter((e) => e.t === 'special').length; assert.ok(!t.sim.events.some((e) => (e.t === 'crash' && !used) || e.t === 'death' || e.t === 'strip'), `tutorial crash at ${t.at} ${delay} ${fidget}`); }
  }
  assert.ok(t.done, `tutorial stuck at ${t.at}`); assert.ok(seen.length >= STEPS.length - 1); assert.equal(t.sim.kills, 1); assert.equal(used, 1, `${cls} used the special`); assert.equal(t.sim.lane, 1);
  { const wall = t.sim.obstacles.filter((o) => o.lane === 1 && o.z > 170); if (!['tactical', 'vanguard', 'sniper'].includes(cls)) assert.ok(wall.every((o) => o.broken), `${cls} goes through the wall`); }
  assert.ok(t.sim.loot > 0, 'loot');
  if (!fidget && delay === 20 && side === Act.Left) console.log('tutorial takes', (i / 60).toFixed(1), 's');
}
{ const t = new Tutorial(); for (let i = 0, c = 0; i < 3600; i++) { c += t.rate; while (c >= 1) { c--; t.tick(); } } assert.equal(t.showing, 'dodge'); assert.equal(t.rate, 0); }
// Nothing to hit while the floor is missing or just after landing, and holes never overlap an invasion.
for (let seed = 1; seed <= 20; seed++) { const s = new Sim(seed); let falls = 0, lands = 0; while (s.dist < 1800) { s.safeTicks = 9; s.power.beer = 0; s.step(); for (const e of s.events) { if (e.t === 'fall') falls++; if (e.t === 'crater') lands++; } for (const o of s.obstacles) { const h = holeFrom(o.z); assert.ok(!(o.z > h.lip - 10 && o.z < h.land + 9), `obstacle in hole at ${o.z}`); } } assert.deepEqual([falls, lands], [4, 4]); }
for (let z = 0; z < 6000; z++) { const h = holeFrom(z); assert.ok(!invasionAt(h.lip) && !invasionAt(h.end)); }

// 9. Classes: each perk and special does its job, nobody can play a course that others can't, and runs replay exactly.
{
  const thing = (kind: keyof typeof SHAPE, lane: number, z: number, i: number) => ({ id: 4e6 + i, kind, lane, z, hit: false, done: false, broken: false, minY: 99, touched: false });
  const run = (cls: Class, things: ReturnType<typeof thing>[], metres: number, at: Record<number, Act>, full = true) => {
    const s = new Sim(1, cls), log: string[] = []; s.lootList = []; s.obstacles = things; if (full) s.charge = CHARGE;
    while (!s.dead && s.dist < metres) { s.pickups = []; s.obstacles = s.obstacles.filter((o) => o.id >= 4e6 && o.id < 5e6); if (cls !== 'tactical') s.lootList = []; s.step(at[s.tick] === undefined ? [] : [at[s.tick]]); log.push(...s.events.map((e) => e.t)); }
    return { s, log };
  };
  for (const cls of CLASSES) { const { s } = run(cls, [], 20, { 5: Act.Special }, false); assert.equal(s.scan + s.ram, 0, 'not without charge'); }
  { const s = new Sim(1); s.charge = CHARGE; s.step([Act.Special]); assert.equal(s.charge, CHARGE, 'the tutorial has no special'); }
  // Tactical
  { const s = new Sim(1, 'tactical'); s.obstacles = []; s.pickups = []; s.lootList = Array.from({ length: 20 }, (_, i) => ({ what: 'tooth' as const, id: i, lane: 1, z: 5 + i * 2, taken: false, high: false })); while (s.dist < 48) { s.obstacles = []; s.pickups = []; s.lootList = s.lootList.filter((l) => l.z < 46); s.step([]); } assert.equal(s.combo, 30, 'half as fast again'); assert.equal(s.charge, 20); }
  // The scan: whoever follows the green line is never hit, and nor is he when he steers himself, from any lane at any moment, and the course stays the same.
  { let used = 0, rows = 0, paid = 0, combo = 0;
    for (const rules of [2, RULES]) for (let seed = 1; seed <= 60; seed++) for (const start of [150, 700, 2500]) {
      const s = new Sim(seed * 131, 'tactical', rules), plain = new Sim(seed * 131), course: string[] = [], other: string[] = []; const see = (q: Sim, to: string[]) => { for (const r of q.rows) { const k = r.z + ':' + r.safe; if (!to.includes(k)) to.push(k); } };
      while (s.dist < start + (seed % 23)) { s.step(bot(s)); see(s, course); } while (plain.dist < s.dist + 300) { plain.step(bot(plain)); see(plain, other); }
      if (s.y > 0) continue; for (const k of Object.keys(s.power) as Power[]) s.power[k] = 0;
      s.charge = CHARGE; const before = s.combo; s.step([Act.Special]); used++;
      while (s.scan > 0) {
        const w = s.way[s.wayAt], acts: Act[] = []; if (rules > 2) { /* hands off */ } else if (w.lane !== s.lane) acts.push(w.lane < s.lane ? Act.Left : Act.Right);
        else if (w.o && !w.o.done && s.y <= 0) { const secs = (w.z - SHAPE[w.o.kind].half - s.dist) / s.speed; if (secs < 0.2 && secs > 0) { if (SHAPE[w.o.kind].need === 'jump') acts.push(Act.Jump); else if (s.slide < 8) acts.push(Act.Slide); } }
        s.pickups = []; s.step(acts); see(s, course); for (const e of s.events) if (e.t === 'path') paid++; assert(!s.events.some((e) => e.t === 'strip'), `safe path hurts: seed ${seed} at ${s.dist}`);
        if (s.scan > 0) assert(s.way[s.wayAt], 'the path lasts as long as the scan');
      }
      rows += s.wayAt - 1; combo += s.combo - before;
      // Whoever needs half a second to take over again is never hit straight away.
      if (rules > 2) { const q = s; let i = 0; while (i++ < 150) { q.step(i < 30 ? [] : bot(q)); assert(!q.events.some((e) => e.t === 'strip'), `hit after the scan: seed ${seed} from ${start}`); } }
      const cut = Math.min(course.length, other.length); assert(cut > 10); assert.deepEqual(course.slice(0, cut), other.slice(0, cut), 'same course');
    }
    assert(paid > rows * 0.98, 'steps pay, except one he was still moving towards when he started'); console.log('safe path:', used, 'scans,', (rows / used).toFixed(1), 'steps and', (combo / used).toFixed(0), 'combo each'); }
  // A swipe still works while he steers himself, and he comes back to the path after it. A hit takes half the combo, or all of it by the old rules.
  { let moved = 0, back = 0; for (let seed = 1; seed <= 40; seed++) { const s = new Sim(seed, 'tactical'); while (s.dist < 200 || s.y > 0) s.step(bot(s)); s.charge = CHARGE; s.step([Act.Special]); for (let i = 0; i < 60; i++) s.step([]); const to = s.lane === 0 ? Act.Right : Act.Left, was = s.lane; s.step([to]); if (s.lane !== was) moved++; for (let i = 0; i < 70; i++) s.step([]); if (s.lane === s.way[s.wayAt].lane) back++; } assert(moved >= 36, `swipes work: ${moved}`); assert.equal(back, 40); }
  for (const [cls, rules, left] of [['tactical', RULES, 10], ['tactical', 2, 0], ['bulwark', RULES, 0]] as const) { const s = new Sim(1, cls, rules); s.shieldAt = 1e9; s.combo = 21; s.lootList = []; s.obstacles = [thing('forms', 1, 20, 1)]; while (s.dist < 24) { s.pickups = []; s.lootList = []; s.step([]); } assert.deepEqual([s.stage, s.combo], [1, left], cls + rules); }
  // A hit while the special is ready sets it off instead: no armour or combo lost, whatever it was. The next one counts.
  for (const cls of CLASSES) for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) for (const rules of [3, RULES]) {
    const s = new Sim(1, cls, rules), log: string[] = []; s.charge = CHARGE; s.combo = 20; s.stage = 4; s.plate = false; s.shieldAt = 1e9; s.obstacles = [thing(kind, 1, 20, 0)]; // naked: any hit would end it
    while (!s.dead && s.dist < 24) { s.pickups = []; s.lootList = []; s.obstacles = s.obstacles.filter((o) => o.id === 4e6); s.step([]); log.push(...s.events.map((e) => e.t)); }
    if (rules === 3) assert(s.dead, `${kind} by the old rules`); else assert.deepEqual([s.dead, s.stage, s.combo >= 20, s.charge, log.filter((e) => e === 'rescue').length], [null, 4, true, 0, 1], `${cls} ${kind}`);
  }
  { const s = new Sim(1, 'bulwark'); s.charge = CHARGE; s.obstacles = [thing('forms', 1, 20, 0)]; while (s.dist < 24) { s.pickups = []; s.lootList = []; s.step([]); } assert.equal(s.charge, CHARGE, 'the shield goes first'); }
  { const s = new Sim(1, 'heavy'); s.charge = CHARGE; s.obstacles = [thing('forms', 1, 20, 0), thing('forms', 1, 300, 1)]; while (s.dist < 305) { s.pickups = []; s.lootList = []; s.obstacles = s.obstacles.filter((o) => o.id >= 4e6); s.step([]); } assert.deepEqual([s.plate, s.stage], [false, 1], 'the second hit counts'); s.charge = CHARGE - 1; assert(!s.charged); s.charge++; assert(s.charged); s.step([Act.Special]); }
  // One explosive bullet every 300 m, and it waits until it is used. The Vanguard's special fills as he changes lane, but not faster for wiggling.
  { const s = new Sim(1, 'heavy'); let n = 0; while (s.dist < 1000) { s.obstacles = []; s.pickups = []; s.lootList = []; s.step(s.boom && s.dist > 700 ? [Act.Fire] : []); n += s.events.filter((e) => e.t === 'loaded').length; } assert.equal(n, 1); assert(!s.boom); }
  { const go = (rules: number, every: number) => { const s = new Sim(1, 'vanguard', rules); for (let i = 0; i < 300; i++) { s.obstacles = []; s.pickups = []; s.lootList = []; s.step(i % every ? [] : [s.lane ? Act.Left : Act.Right]); } return s.charge; }; assert.deepEqual([go(4, 60), go(RULES, 60), go(RULES, 5)], [0, 5, 7]); }
  // Assault
  { const { s, log } = run('assault', [], 11, { 2: Act.Jump, 14: Act.Jump, 20: Act.Jump }); assert.equal(log.filter((e) => e === 'jump2').length, 1, 'one extra jump'); assert(s.y > 0); const one = run('assault', [], 11, { 2: Act.Jump }); assert.equal(one.s.y, 0); }
  // Two jumps clear whatever stands on the floor, with room for error. One jump never clears a tall thing, and nothing clears what hangs from the roof.
  for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) for (const from of [0, 3000]) {
    const go = (cls: Class, first: number, second: number) => { const s = new Sim(1, cls); s.dist = from; s.lootList = []; s.obstacles = [thing(kind, 1, from + 24, 0)]; let hit = false, over = false, t = 0; while (s.dist < from + 32 && t++ < 400) { s.pickups = []; s.obstacles = s.obstacles.filter((o) => o.id === 4e6); const secs = (from + 24 - SHAPE[kind].half - 0.3 - s.dist) / s.speed, was = secs + 1 / 60, at = (x: number) => secs <= x && was > x; s.step(at(first) || at(second) ? [Act.Jump] : []); hit ||= s.events.some((e) => e.t === 'strip' || e.t === 'plate'); over ||= s.events.some((e) => e.t === 'vault' || e.t === 'kill'); } return { hit, over }; };
    const roof = SHAPE[kind].top === 9; let window = 0; for (let f = 0.2; f <= 0.7; f += 0.05) { const r = go('assault', f, f - 0.2); if (!r.hit) window++; }
    if (roof) assert(go('assault', 0.4, 0.2).hit, `${kind} hangs from the roof`); else assert(window >= 5, `two jumps clear ${kind}: ${window}`);
    if (SHAPE[kind].top > 2 && !roof) { assert(go('assault', 0.4, 0.2).over, `a bonus for ${kind}`); for (const f of [0.05, 0.15, 0.25, 0.35]) if (SHAPE[kind].need === 'switch') assert(go('assault', f, -9).hit, `one jump is not enough for ${kind}`); }
  }
  for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) {
    const all = [0, 1, 2].flatMap((lane) => [24, 38].map((z, i) => thing(kind, lane, z, lane * 2 + i)));
    const { s, log } = run('assault', all, 45, { 2: Act.Special }); assert(log.includes('slam'), 'slam'); assert.equal(s.stage, 0, `slam clears ${kind}`); assert.equal(s.y, 0);
    // Bulwark
    const b = run('bulwark', [20, 32, 44].map((z, i) => thing(kind, 1, z, i)), 47, { 2: Act.Special }); assert.equal(b.s.stage, 0, `charge through ${kind}`); assert(b.s.shielded, 'and keeps the shield');
    const c = run('bulwark', [20, 60].map((z, i) => thing(kind, 1, z, i)), 70, {}, false); assert.deepEqual([c.s.stage, c.log.filter((e) => e === 'block').length], [1, 1], `one block, then a hit: ${kind}`);
  }
  // Five bonks, a second apart, at any speed: nothing in any lane gets to touch him until the last one has worn off.
  for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) for (const far of [0, 3000]) {
    const s = new Sim(1, 'assault'), at: number[] = []; s.dist = far; s.charge = CHARGE; s.obstacles = Array.from({ length: 60 }, (_, i) => thing(kind, i % 3, far + 18 + Math.floor(i / 3) * 11, i)); let end = 0;
    for (let i = 0; i < 360 && !end; i++) { s.lootList = []; s.pickups = []; s.obstacles = s.obstacles.filter((o) => o.id >= 4e6 && o.id < 5e6); s.step(i ? [] : [Act.Special]); for (const e of s.events) if (e.t === 'slam') { at.push(s.tick); assert.equal(e.n, at.length); } if (!s.busy) end = s.tick; }
    assert.equal(at.length, 5, 'five'); assert(at.every((t, i) => !i || Math.abs(t - at[i - 1] - 60) <= 1), 'one a second'); assert.equal(s.stage, 0, `bonks clear ${kind} from ${far}`); assert(end >= 299 && end <= 301);
  }
  { const { log } = run('bulwark', [thing('forms', 1, 20, 1), thing('forms', 1, 30 + SHIELD_EVERY, 2)], SHIELD_EVERY + 40, {}, false); assert.equal(log.filter((e) => e === 'block').length, 2); assert.equal(log.filter((e) => e === 'ready').length, 1); assert(!log.includes('strip')); }
  // Vanguard and Heavy
  for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) {
    const v = run('vanguard', [20, 32].map((z, i) => thing(kind, 1, z, i)), 40, { 2: Act.Special }); assert.equal(v.s.stage, 0, `grapple over ${kind}`);
    const g = run('heavy', [20, 32, 44].map((z, i) => thing(kind, 1, z, i)), 47, { 2: Act.Special }); assert.equal(g.s.stage, 0, `minigun clears ${kind}`); assert.equal(g.s.shots, SHOTS);
    // The Heavy's explosive bullet takes everything in his lane and nothing next to it, for no water, and the next one is 300 m further on. By the old rules he had a spare plate instead.
    { const s = new Sim(1, 'heavy'); s.boom = true; s.lootList = []; s.pickups = []; s.obstacles = [20, 32, 44].map((z, i) => thing(kind, 1, z, i)).concat(thing(kind, 0, 32, 9)); const inLane = s.obstacles.map((o) => laneNow(o, o.z) === 1); s.step([Act.Fire]); assert.deepEqual([s.obstacles.map((o) => o.broken), s.shots, s.boom, Math.round(s.boomAt)], [inLane, SHOTS, false, BOOM_EVERY], kind); }
    for (const rules of [4, RULES]) { const s = new Sim(1, 'heavy', rules); s.lootList = []; s.obstacles = [thing(kind, 1, 20, 0)]; while (s.dist < 24) { s.pickups = []; s.lootList = []; s.step([]); } assert.equal(s.stage, rules > 4 ? 1 : 0, `${kind} by rules ${rules}`); }
  }
  // Sniper: one shot goes far and through every enemy in his lane. Cloaked, he runs through anything.
  { const foes = [20, 40, 60, 80].map((z, i) => thing('boy', 1, z, i)).concat(thing('boy', 0, 50, 9)), one = (cls: Class) => { const s = new Sim(1, cls); s.obstacles = foes.map((o) => ({ ...o })); s.lootList = []; s.pickups = []; s.step([Act.Fire]); return s; };
    const s = one('sniper'), t = one('tactical'); assert.deepEqual([s.kills, SHOTS - s.shots, s.obstacles.find((o) => o.lane === 0)!.broken], [4, 1, false]); assert.equal(t.kills, 1); }
  for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) {
    const c = run('sniper', [20, 32, 44].map((z, i) => thing(kind, 1, z, i)), 47, { 2: Act.Special }); assert.equal(c.s.stage, 0, `cloaked through ${kind}`); assert(c.log.includes('ghost') && !c.log.includes('strip')); assert(c.s.obstacles.every((o) => !o.broken));
    // Techmarine: the sentry gun clears all three lanes on its own.
    const t = run('techmarine', [0, 1, 2].flatMap((lane) => [30, 42, 54].map((z, i) => thing(kind, lane, z, lane * 3 + i))).sort((a, b) => a.z - b.z), 58, { 2: Act.Special }); assert.equal(t.s.stage, 0, `sentry gun clears ${kind}`); assert.equal(t.log.filter((e) => e === 'sentry').length, 9, kind);
  }
  // His second gun: the lane on his right, or on his left when he is on the right already. One shot of water for both.
  for (const [lane, other] of [[0, 1], [1, 2], [2, 1]]) { const s = new Sim(1, 'techmarine'); s.lane = lane; s.x = (lane - 1) * 2.2; s.lootList = []; s.pickups = []; s.obstacles = [0, 1, 2].map((l) => thing('boy', l, 20, l)); s.step([Act.Fire]); assert.deepEqual([s.obstacles.filter((o) => o.broken).map((o) => o.lane), SHOTS - s.shots], [[lane, other].sort(), 1]); }
  // The landing kick clears every lane ahead, once, and pays for each thing. Runs from before it are still judged by the old rules.
  for (const kind of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) {
    const { s, log } = run('vanguard', [0, 1, 2].flatMap((lane) => [68, 76].map((z, i) => thing(kind, lane, z, i * 3 + lane))).sort((a, b) => a.z - b.z), 84, { 2: Act.Special });
    assert.equal(log.filter((e) => e === 'kick').length, 1); assert.ok(!log.includes('slam')); assert.equal(s.stage, 0, `kick clears ${kind}`); assert.equal(s.combo >= 6, true, `kick pays for ${kind}`);
  }
  for (let seed = 1; seed <= 30; seed++) {
    n = seed; const s = new Sim(seed, 'vanguard', 1); let used = 0; while (!s.dead && s.tick < 36000) { const a = clumsy(s); if (s.charged) a.push(Act.Special); s.step(a); for (const e of s.events) { assert(e.t !== 'kick'); if (e.t === 'special') used++; } }
    const r = replay(seed, s.log, s.tick, 'vanguard', 1); assert.deepEqual([r.score, r.dead], [s.score, s.dead]); if (used > 2) assert.notEqual(replay(seed, s.log, s.tick, 'vanguard').score, s.score);
  }
  { const { s } = run('vanguard', [], 110, { 2: Act.Special }); assert.equal(s.y, 0); assert.equal(s.zip, 0); const t = (cls: Class) => { const q = new Sim(1, cls); q.obstacles = []; q.step([Act.Left]); let k = 1; while (q.x > -2.2) { q.step([]); k++; } return k; }; assert(t('vanguard') < t('tactical') && t('tactical') < t('heavy')); console.log('lane change ticks', t('vanguard'), t('tactical'), t('heavy')); }
  // Balance: the same clumsy player, 300 runs with each, using the special whenever it is ready.
  const table: string[] = [];
  for (const cls of [null, ...CLASSES]) {
    n = 1; const secs: number[] = [], pts: number[] = []; let used = 0; const good: number[] = [];
    for (let seed = 1; seed <= 300; seed++) {
      const s = new Sim(seed, cls); while (!s.dead && s.tick < 36000) { const acts = clumsy(s); if (s.steering) acts.length = 0; if (cls === 'assault' && s.y > 0 && s.vy < 0 && s.y > 0.5 && n % 97 === 0) acts.push(Act.Jump); if (s.charged && (n >>> 5) % 40 === 0) acts.push(Act.Special); s.step(acts); used += s.events.filter((e) => e.t === 'special').length; }
      secs.push(s.tick / 60); pts.push(s.score); if (seed <= 40) { const r = replay(seed, s.log, s.tick, cls); assert.deepEqual([r.score, r.dist], [s.score, s.dist]); }
      if (seed <= 12) { const q = new Sim(seed * 31, cls); let hits = 0; while (!q.dead && q.tick < 60 * 120) { const a = bot(q); if (q.charged && q.y <= 0) a.push(Act.Special); q.step(a); hits += q.events.filter((e) => e.t === 'strip').length; } good.push(q.score); assert.equal(q.dead, null); assert(hits <= 1, `${cls} careful bot was hit ${hits}`); }
    }
    const mid = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]; table.push(`${cls ?? 'no class'}: clumsy ${mid(secs).toFixed(1)} s, ${mid(pts)} points, ${(used / 300).toFixed(1)} specials; careful two minutes ${mid(good)}`);
  }
  console.log(table.join('\n'));
}
console.log('ok');
