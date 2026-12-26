// The rules of the game. No drawing, no clock, no Math.random: the same seed and
// the same moves always give the same result, so a server can replay a run later
// to check its score. Always stepped at 60 ticks a second.

export const HZ = 60;
export const LANE_W = 2.2;
export const JUMP_V = 12.2;
const GRAVITY = 39.4;
const DROP_V = -24;
const SLIDE_TICKS = 36;
const BUFFER_TICKS = 9;
const LANE_STEP = LANE_W / 8;
const HIT_HALF_WIDTH = 0.85;
const BODY_HALF_DEPTH = 0.3;
const SAFE_GAP = 14;
const STUMBLE_GAP = 3.5;
const GRACE_TICKS = 75; // after a hit, what he runs into breaks for free
const NERVE = 1.6; // every hit lets Gulp follow this much closer for good
/** Hits he survives: helmet, top, bottoms, underwear. The next one ends the run. */
export const LAYERS = 4;
const GAP_RECOVERY = 0.035;
/** Everything picked up or narrowly missed adds one. These are the counts where points start doubling, tripling and so on. */
export const COMBO_STEPS = [5, 12, 22, 35];
const LOOKAHEAD = 130;
export const FLY_Y = 3; // above everything except what hangs from the roof
const FLY_V = 7;

export const Act = { Left: 0, Right: 1, Jump: 2, Slide: 3, Fire: 4, Special: 5 } as const;
export type Act = (typeof Act)[keyof typeof Act];
/**
 * tactical: the combo grows half as fast again, and a hit only takes part of it. Special: a scan. It shows the safe path and runs it for him, which builds the combo faster. A swipe takes over for a moment.
 * assault: jumps again in mid-air. Special: five hops with the hammer, one a second. Each breaks everything he would reach before the next.
 * bulwark: the shield eats one hit every so often. Special: charges through whatever is in his lane.
 * vanguard: changes lane faster. Special: a grapple hauls him over everything, well away from Gulp. Loot from every lane comes along, and he lands boots first: a kick that clears all lanes ahead.
 * heavy: an explosive bullet every 300 m destroys his whole lane, but he changes lane slower. Special: a water minigun that clears his lane from afar.
 * sniper: his shots reach very far and go through every enemy in the lane. Special: a cloak. Nothing can touch him, and what he walks through pays.
 * techmarine: a gun on his shoulder shoots the lane next to his at the same time. Special: a sentry gun lands far ahead and shoots everything down.
 */
export type Class = 'tactical' | 'assault' | 'bulwark' | 'vanguard' | 'heavy' | 'sniper' | 'techmarine';
export const CLASSES: readonly Class[] = ['tactical', 'assault', 'bulwark', 'vanguard', 'heavy', 'sniper', 'techmarine'];
/** Things to pick up before the special is ready. */
export const CHARGE = 24;
/** Ticks: how long each special lasts. */
export const BONK = 300, SCAN = 360, RAM = 165, ZIP = 120, GUN = 240, CLOAK = 330, TURRET = 240;
/** Ticks the sentry gun needs to come down. */
export const TURRET_LANDS = 30;
const TURRET_EVERY = 10, TURRET_REACH = 60, LONG_RANGE = 90;
/**
 * Which version of the rules a run was played by. Older runs are still judged by their own.
 * 1 (or none): before the grapple grew. 2: before the scan steered, a hit left the Tactical some combo, and the shield took longer.
 * 3: before a special that was ready went off by itself to save him from a hit.
 */
export const RULES = 5;
/** Metres between the Heavy's explosive bullets, and how far one of them reaches. */
export const BOOM_EVERY = 300; const BOOM_REACH = 60;
/** Ticks before another change of lane may add to the Vanguard's special, so that wiggling is not the fastest way to fill it. */
const STEP_REST = 45;
const OLD_ZIP = 84, OLD_SHIELD = 500, OLD_SCAN = 480;
/** Ticks: how long a swipe keeps the scan's hands off, and how long nothing hurts once it is over. */
const HANDS_ON = 40, HANDOVER = 60;
/** What the Tactical has left of his combo after a hit. */
const KEEPS = 0.5;
const ZIP_RATE = 2.3, GUN_REACH = 34, GUN_EVERY = 4;
/** How fast he changes lane, compared with the rest. */
const NIMBLE: Partial<Record<Class, number>> = { vanguard: 2.5, heavy: 0.6 }, OLD_NIMBLE: typeof NIMBLE = { vanguard: 1.6, heavy: 0.8 };
/** Metres: how far he runs before the shield is ready again. */
export const SHIELD_EVERY = 1500;
/** Ticks between two bonks, and how many seconds of running each one clears. */
const BONK_EVERY = 60, BONK_CLEARS = 1.3, KICK_CLEARS = 1.3, LEAP_V = 11.5, SLAM_V = -34;
export type Kind = 'forms' | 'vending' | 'snot' | 'gate' | 'pod' | 'grandad' | 'chain'
  | 'boy' | 'buggy' | 'biter' | 'wrecker' | 'bucket' | 'elf' | 'fence' | 'disc' | 'portal' | 'swarm' | 'eggs' | 'tail' | 'junior';
export type Death = 'gulp' | 'vending' | 'slip';
export type Power = 'beer' | 'toaster' | 'halo' | 'magnet' | 'watch';
/** How long each lasts, in ticks. The watch slows the clock itself, so its ticks last nearly twice as long. */
export const POWERS: Record<Power, number> = { beer: 330, toaster: 270, halo: 720, magnet: 600, watch: 165 };
const POWER_KINDS = Object.keys(POWERS) as Power[];
export type Ev =
  | { t: 'power' | 'fade'; what: Power }
  | { t: 'saved' | 'dry' | 'fall' | 'crater' }
  | { t: 'boom'; lane: number; n: number }
  | { t: 'step'; charge: number }
  | { t: 'loaded' }
  | { t: 'charged' | 'plate' | 'jump2' | 'block' | 'ready' | 'done' }
  | { t: 'slam'; n: number }
  | { t: 'kick'; n: number }
  | { t: 'rescue'; cls: Class }
  | { t: 'sentry'; lane: number; z: number }
  | { t: 'ghost'; points: number }
  | { t: 'special'; cls: Class }
  | { t: 'squirt'; lane: number; reach: number; auto?: true; shoulder?: true }
  | { t: 'kill'; kind: Kind; lane: number; z: number; by: 'squirt' | 'stomp' | 'slam'; points: number }
  | { t: 'invade' | 'repelled'; faction: Faction; points: number }
  | { t: 'lane' | 'jump' | 'slide' | 'land' }
  | { t: 'strip'; stage: number; lost: number }
  | { t: 'crash'; kind: Kind; lane: number; z: number }
  | { t: 'path'; points: number }
  | { t: 'near'; times: number; points: number }
  | { t: 'vault'; kind: Kind; points: number }
  | { t: 'loot'; what: Treasure; points: number }
  | { t: 'death'; how: Death };

export interface Obstacle {
  id: number; kind: Kind; lane: number; z: number;
  /** broken: he went through it. */
  hit: boolean; done: boolean; broken: boolean; minY: number; touched: boolean;
}
export type Treasure = 'tooth' | 'ration' | 'coffee' | 'seal' | 'blueprint';
/** Points each is worth before the combo. */
export const WORTH: Record<Treasure, number> = { tooth: 5, ration: 10, coffee: 25, seal: 50, blueprint: 100 };
/** high: only reachable by toaster. */
export interface Loot { what: Treasure; id: number; lane: number; z: number; taken: boolean; high: boolean }
export interface Pickup { id: number; lane: number; z: number; what: Power; taken: boolean }
/** One row of the safe path. o: what he has to jump over or slide under there. */
export interface Step { z: number; lane: number; o?: Obstacle }
export interface Row { z: number; safe: number }
export interface Input { tick: number; act: Act }

interface Shape {
  /** What gets him past it without changing lane. */
  need: 'jump' | 'slide' | 'switch';
  half: number; top: number; bottom: number;
  /** Metres before the first one, for the station's own things. */
  from?: number;
  /** Alive: his water blaster works on it, and if it is low he can land on its head. */
  foe?: true;
  /** Hangs from the roof, so flying does not clear it. */
  hangs?: true;
  /** Comes at him: it closes this much faster than he runs, from at most this many metres further off. */
  comes?: [faster: number, from: number];
}
/** Out of reach of one jump (1.8 m), and comfortably inside two (3 m or more): the Assault clears anything that stands on the floor. What hangs from the roof goes all the way up. */
export const OVER = 2.1;
const LOW = { need: 'jump', half: 0.4, top: 0.95, bottom: 0 } as const, HIGH = { need: 'slide', half: 0.3, top: OVER, bottom: 1.15 } as const, TALL = { need: 'switch', half: 0.6, top: OVER, bottom: 0 } as const, HUNG = { ...HIGH, top: 9, hangs: true } as const;
export const SHAPE: Record<Kind, Shape> = {
  // The station itself.
  forms: { ...LOW, from: 0 }, vending: { ...TALL, from: 0 }, snot: { ...LOW, top: 0.4, from: 60 }, gate: { ...HIGH, from: 90 }, pod: { ...TALL, from: 130 }, grandad: { ...TALL, from: 170, comes: [0.28, 5] }, chain: { ...HUNG, from: 200 },
  // Orcs.
  boy: { ...LOW, foe: true, comes: [0.45, 7] }, buggy: { ...LOW, half: 0.6, comes: [0.8, 9] }, biter: { ...LOW, foe: true, comes: [0.45, 7] }, wrecker: HUNG, bucket: { ...TALL, comes: [0.2, 4] },
  // Space elves.
  elf: { ...TALL, half: 0.4, foe: true, comes: [0.3, 5] }, fence: { ...LOW }, disc: { ...HIGH, comes: [1.6, 9] }, portal: { ...TALL, half: 0.4 },
  // Bugs.
  swarm: { ...LOW, top: 0.6, foe: true, comes: [0.6, 8] }, eggs: { ...LOW }, tail: HUNG, junior: { ...TALL },
};
export type Faction = 'orcs' | 'elves' | 'bugs';
/** Everything a faction brings. Its foe comes on top. */
const SETS: Record<Faction | 'station', Kind[]> = {
  station: ['forms', 'vending', 'snot', 'gate', 'pod', 'grandad', 'chain'],
  orcs: ['buggy', 'biter', 'wrecker', 'bucket'], elves: ['fence', 'disc', 'portal'], bugs: ['eggs', 'tail', 'junior'],
};
const FOE: Record<Faction, Kind> = { orcs: 'boy', elves: 'elf', bugs: 'swarm' };
const ORDER: Faction[] = ['orcs', 'elves', 'bugs'];
const FIRST = 250, LASTS = 300, EVERY = 520;
/** The alarm goes off this many metres early. */
const WARNING = 30;
/** Which invasion covers this stretch of the course, if any. They take turns. */
export function invasionAt(z: number): { n: number; faction: Faction; start: number; end: number } | null {
  const n = Math.floor((z - FIRST) / EVERY), start = FIRST + n * EVERY;
  return n < 0 || z >= start + LASTS ? null : { n, faction: ORDER[n % 3], start, end: start + LASTS };
}
/** How deep the holes in the floor go, how far he flies on the way down, and how long hole and cave are together. */
export const DROP = 12, FALL = 26, HOLE_LONG = 99;
export interface Hole { lip: number; land: number; end: number }
/** The next hole that is not behind him yet. The first is early, then one after every invasion. The edges line up with the nine-metre station sections. */
export function holeFrom(z: number): Hole {
  for (let n = Math.max(0, Math.floor((z - 200) / EVERY)); ; n++) { const lip = n ? 9 * Math.round((70 + n * EVERY - 3.5) / 9) + 3.5 : 129.5; if (lip + HOLE_LONG + 20 > z) return { lip, land: lip + FALL, end: lip + HOLE_LONG }; }
}
/** Metres further away a thing really is than its place on the course. It closes to nothing by the time they meet, so timing never depends on it. */
export function lead(kind: Kind, away: number) {
  const s = SHAPE[kind]; return s.comes ? Math.min(s.comes[1], Math.max(0, away - s.half - BODY_HALF_DEPTH) * s.comes[0]) : 0;
}
const ELF_LEAP = 13;
/** The lane a thing is in right now. Elves start one lane over and leap; the line on the floor shows where to. */
export function laneNow(o: Obstacle, away: number) { return o.kind === 'elf' && away > ELF_LEAP ? (o.lane === 1 ? (o.id % 2 ? 0 : 2) : 1) : o.lane; }
export const SHOTS = 6;
/** Ticks to refill one squirt. */
const REFILL = 80, RANGE = 30, SQUIRT_REST = 9, STOMP_V = 7.5;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const laneX = (lane: number) => (lane - 1) * LANE_W;
/** Metres a second. Climbs quickly, then flattens so skill decides. */
export const speedAt = (d: number) => 13 + 16 * (d / (d + 750));
/** Seconds between rows. */
const rowTime = (d: number) => 1.0 - 0.32 * (d / (d + 800));

export class Sim {
  tick = 0; dist = 0; x = 0; y = 0; vy = 0; lane = 1;
  /** 0 = full armour, 4 = nothing left but a censor bar. */
  stage = 0;
  slide = 0; gap = SAFE_GAP; slow = 0; safeTicks = 0;
  /** combo lasts until he is hit. */
  combo = 0; topCombo = 0; bonus = 0; loot = 0; nears = 0; kills = 0;
  /** Squirts left, and ticks until the next one is back. */
  shots = SHOTS; private refill = 0; private squirtRest = 0;
  /** The faction on the station now. */
  invasion: Faction | null = null; private paidFor = -1;
  dead: Death | null = null; killer: Kind | null = null;
  obstacles: Obstacle[] = []; lootList: Loot[] = []; pickups: Pickup[] = []; rows: Row[] = [];
  /** Ticks left of each power-up. */
  power: Record<Power, number> = { beer: 0, toaster: 0, halo: 0, magnet: 0, watch: 0 };
  events: Ev[] = []; log: Input[] = [];
  readonly seed: number;
  private rand: () => number;
  private nextZ = 42; private safe = 1; private ids = 0; private nextPower = 70; private lastPower = -1;
  private wantJump = 0; private wantSlide = 0;
  private leftLane = -1; private leftAt = -999; private slideAt = -999;

  /** What the class adds. charge: things picked up towards the special. bonk, scan, ram, zip, gun: ticks left of each special. plate: the Heavy's spare armour is still on. slamming: on his way up or down. shieldAt: where the shield is ready again. */
  charge = 0; scan = 0; ram = 0; zip = 0; gun = 0; cloak = 0; turret = 0; bonk = 0; /** Where the sentry gun stands. */ post = 0; plate = false; /** The Heavy's next shot is an explosive one, and where he gets the next. */ boom = false; boomAt = BOOM_EVERY; private stepAt = -99; slamming = false; shieldAt = 0; /** In the air on his second jump. */ leapt = false; private airJumps = 0;
  /** The safe path while a scan is on, and which step of it comes next. */
  way: Step[] = []; wayAt = 0;

  /** Without a class there are no perks and no special: that is the tutorial, until its last lesson. */
  cls: Class | null;
  private rules: number;
  constructor(seed: number, cls: Class | null = null, rules = RULES) { this.rules = rules; this.cls = cls; this.plate = cls === 'heavy' && rules < 5; this.seed = seed >>> 0; this.rand = rng(seed); this.fill(); }

  /** No holes in the floor. */
  flat = false;
  /** Replaces the random course with a fixed one, for the tutorial. */
  course(obstacles: Obstacle[], loot: Loot[], rows: typeof this.rows = []) { this.obstacles = obstacles; this.lootList = loot; this.pickups = []; this.rows = rows; this.nextZ = Infinity; this.flat = true; }

  /** The special is ready to use. */
  get charged() { return !!this.cls && this.charge >= CHARGE; }
  /** The Bulwark's shield will take the next hit. */
  get shielded() { return this.cls === 'bulwark' && this.dist >= this.shieldAt; }
  /** Nothing can hurt him, and what he runs into breaks. */
  private get smashing() { return this.power.beer > 0 || this.ram > 0; }
  /** Up out of reach of nearly everything. */
  get aloft() { return this.power.toaster > 0 || this.zip > 0; }
  /** Loot from every lane comes to him. */
  get pulling() { return this.power.magnet > 0 || (this.zip > 0 && this.rules > 1); }
  /** Metres until the shield is ready again. */
  get shieldEvery() { return this.rules < 3 ? OLD_SHIELD : SHIELD_EVERY; }
  /** Ticks a scan lasts. */
  get scanFor() { return this.rules < 3 ? OLD_SCAN : SCAN; }
  /** The scan is running for him. */
  get steering() { return this.scan > 0 && this.rules > 2; }
  /** A special is running. */
  get busy() { return this.slamming || this.bonk > 0 || this.scan > 0 || this.ram > 0 || this.zip > 0 || this.gun > 0 || this.cloak > 0 || this.turret > 0; }
  private get falling() { const h = this.flat ? null : holeFrom(this.dist); return !!h && this.dist > h.lip && this.dist < h.land; }

  /** Gulp runs closer behind her own children. */
  private get leash() { return SAFE_GAP - NERVE * this.stage - (this.invasion === 'bugs' ? 3 : 0); }
  /** What the combo multiplies points by, 1 to 5. */
  get times() { return 1 + COMBO_STEPS.filter((n) => this.combo >= n).length; }
  /** Adds one to the combo, then pays out at the new rate. */
  private earn(points: number) { this.combo += this.cls === 'tactical' && this.combo % 3 === 1 ? 2 : 1; this.topCombo = Math.max(this.topCombo, this.combo); const n = points * this.times; this.bonus += n; return n; }
  get score() { return Math.floor(this.dist) + this.bonus; }
  get speed() { return speedAt(this.dist) * (this.zip > 0 ? ZIP_RATE : 1) * (this.slow > 0 ? 0.72 : 1); }
  /** 0 = Gulp is far off, 1 = about to bite. */
  get danger() { return Math.max(0, Math.min(1, (SAFE_GAP - this.gap) / (SAFE_GAP - STUMBLE_GAP))); }

  step(acts: readonly Act[] = []) {
    this.events = [];
    if (this.dead) return;
    for (const act of acts) { this.log.push({ tick: this.tick, act }); if (act < Act.Fire) this.handsOn = this.tick + HANDS_ON; this.input(act); }
    this.steer();
    this.move();
    this.patrol();
    this.collide();
    this.follow();
    this.fill();
    this.tick++;
  }

  private input(a: Act) {
    if (a === Act.Left || a === Act.Right) {
      const to = this.lane + (a === Act.Left ? -1 : 1);
      if (to < 0 || to > 2) return;
      this.leftLane = this.lane; this.leftAt = this.tick; this.lane = to;
      this.events.push({ t: 'lane' });
      if (this.cls === 'vanguard' && this.rules > 4 && this.charge < CHARGE && !this.busy && this.tick - this.stepAt >= STEP_REST) { this.stepAt = this.tick; this.fuel(); this.events.push({ t: 'step', charge: this.charge }); }
    } else if (a === Act.Fire) this.fire();
    else if (a === Act.Special) this.special();
    else if (a === Act.Jump && this.airJumps > 0 && !this.slamming && !this.aloft && this.y > 0 && !(this.y < 0.5 && this.vy < 0) && !this.falling) { this.airJumps--; this.vy = JUMP_V; this.leapt = true; this.wantSlide = 0; this.events.push({ t: 'jump2' }); }
    else if (a === Act.Jump) { this.wantJump = BUFFER_TICKS; this.wantSlide = 0; }
    else { this.wantSlide = BUFFER_TICKS; this.wantJump = 0; if (this.y > 0 && !this.slamming) { this.vy = DROP_V; this.wantSlide = 30; } }
  }

  private special() {
    if (!this.charged || this.busy) return;
    if ((this.cls === 'assault' || this.cls === 'vanguard') && (this.power.toaster > 0 || this.falling)) return; // needs a floor to hit
    this.charge = 0; this.events.push({ t: 'special', cls: this.cls! });
    if (this.cls === 'bulwark') this.ram = RAM;
    else if (this.cls === 'heavy') this.gun = GUN;
    else if (this.cls === 'sniper') this.cloak = CLOAK;
    else if (this.cls === 'techmarine') { this.turret = TURRET; this.post = this.dist + this.speed * 3; }
    else if (this.cls === 'vanguard') { this.zip = this.rules < 2 ? OLD_ZIP : ZIP; this.gap = this.leash; }
    else if (this.cls === 'assault') this.bonk = BONK;
    else { this.scan = this.scanFor; this.plan(); }
  }
  /**
   * The scan's safe path: for every row until it ends, the lane with the least to do. It starts where he is.
   * The rest of those rows is laid out early for this. That changes nothing about the course, which only depends on the seed.
   */
  private plan() {
    const end = this.dist + speedAt(this.dist + 250) * (this.scanFor / HZ) + 20; while (this.nextZ < end) this.addRow();
    const rows = this.rows.filter((r) => r.z + 0.95 > this.dist), at = (z: number, lane: number) => this.obstacles.find((o) => o.z === z && o.lane === lane && !o.done && !o.broken);
    let best = [0, 1, 2].map((lane) => ({ cost: lane === this.lane ? 0 : 1e6, steps: [] as Step[] }));
    rows.forEach((r, i) => {
      const hurry = !i && (r.z - this.dist) / this.speed < 0.35;
      best = [0, 1, 2].map((lane) => {
        const o = at(r.z, lane), here = (o ? (SHAPE[o.kind].need === 'switch' ? 1000 : 3) : 0) + (lane === r.safe ? 0 : 1.5);
        const from = best.map((b, l) => b.cost + [0, hurry ? 100 : 1, hurry ? 200 : 50][Math.abs(l - lane)]), l = from.indexOf(Math.min(...from));
        return { cost: from[l] + here, steps: [...best[l].steps, { z: r.z, lane, o }] };
      });
    });
    this.way = [{ z: this.dist, lane: this.lane }, ...best.reduce((a, b) => (b.cost < a.cost ? b : a)).steps]; this.wayAt = 1;
  }
  private handsOn = 0;
  /** While the scan runs, he takes the safe path himself. After a swipe he leaves the lane alone for a moment, unless that would hurt. None of this is in the log: a replay steers the same way. */
  private steer() {
    if (!this.steering || this.falling) return;
    const w = this.way[this.wayAt]; if (!w) return;
    const ahead = (lane: number) => this.obstacles.find((o) => o.z === w.z && o.lane === lane && !o.done && !o.broken), secs = (o: Obstacle) => (o.z - SHAPE[o.kind].half - this.dist) / this.speed;
    let o = ahead(this.lane); const his = this.tick < this.handsOn && !(o && SHAPE[o.kind].need === 'switch' && secs(o) < 0.45);
    if (!his && this.lane !== w.lane) { this.input(w.lane < this.lane ? Act.Left : Act.Right); o = ahead(this.lane); }
    if (!o || this.aloft) return; const t = secs(o), need = SHAPE[o.kind].need;
    if (this.y > 0) { if (need === 'slide' && t < 0.3 && this.vy > DROP_V) this.input(Act.Slide); return; } // his own jump: down in time to duck
    if (need === 'jump' && t < 0.2 && t > 0) this.input(Act.Jump); else if (need === 'slide' && t < 0.2 && this.slide < 8) this.input(Act.Slide);
  }
  /** Staying on the safe path builds the combo faster. */
  private follow() {
    if (this.scan <= 0) return;
    for (; this.wayAt < this.way.length && this.way[this.wayAt].z < this.dist; this.wayAt++) {
      if (Math.abs(this.x - laneX(this.way[this.wayAt].lane)) >= HIT_HALF_WIDTH) continue;
      this.combo += 2; this.events.push({ t: 'path', points: this.earn(10) });
    }
  }
  /** The minigun: everything in his lane goes, alive or not. */
  private hose() {
    if (this.gun <= 0 || this.gun % GUN_EVERY) return; let reach = GUN_REACH;
    for (const o of this.obstacles) {
      const away = o.z - this.dist, there = away + lead(o.kind, away); if (o.done || o.broken || away < 0 || there > GUN_REACH || laneNow(o, away) !== this.lane) continue;
      reach = there; if (SHAPE[o.kind].foe) this.kill(o, 'squirt'); else { o.hit = o.done = o.broken = true; this.earn(20); this.events.push({ t: 'crash', kind: o.kind, lane: o.lane, z: o.z + lead(o.kind, away) }); }
      break;
    }
    this.events.push({ t: 'squirt', lane: this.lane, reach, auto: true });
  }
  /** The Techmarine's sentry gun. It lands far ahead of him and shoots whatever is nearest to him, in any lane, until he runs past it. */
  private sentry() {
    if (this.turret <= 0 || this.turret > TURRET - TURRET_LANDS || this.turret % TURRET_EVERY) return;
    for (const o of this.obstacles) {
      const away = o.z - this.dist, there = away + lead(o.kind, away); if (o.done || o.broken || away < 0 || there > TURRET_REACH) continue; const lane = laneNow(o, away), z = this.dist + there;
      if (SHAPE[o.kind].foe) this.kill(o, 'squirt'); else { o.hit = o.done = o.broken = true; this.earn(15); this.events.push({ t: 'crash', kind: o.kind, lane: o.lane, z }); }
      this.events.push({ t: 'sentry', lane, z }); return;
    }
  }
  /** Hammer time: up he goes, once a second. It waits while there is no floor to hit. */
  private hammer() {
    if (this.bonk <= 0 || this.aloft || this.falling) return;
    if (this.bonk % BONK_EVERY === 0) { this.slamming = true; this.vy = LEAP_V; this.y = Math.max(this.y, 1e-6); this.slide = this.wantJump = this.wantSlide = 0; this.safeTicks = Math.max(this.safeTicks, 45); }
    if (--this.bonk === 0) this.events.push({ t: 'done' });
  }
  /** He is back on the floor. Everybody notices. */
  private slam() {
    const kick = this.cls === 'vanguard', reach = this.speed * (kick ? KICK_CLEARS : BONK_CLEARS); this.slamming = false; let n = 0;
    for (const o of this.obstacles) {
      const away = o.z - this.dist; if (o.done || o.broken || away < -1 || away > reach) continue; n++;
      if (SHAPE[o.kind].foe) { this.kill(o, 'slam'); continue; }
      o.hit = o.done = o.broken = true; this.earn(15); this.events.push({ t: 'crash', kind: o.kind, lane: o.lane, z: o.z + lead(o.kind, away) });
    }
    this.events.push(kick ? { t: 'kick', n } : { t: 'slam', n: BONK / BONK_EVERY - Math.floor(this.bonk / BONK_EVERY) });
  }

  /** Hits the first thing in his lane. If it is alive, it goes. If it isn't, it gets wet. */
  /**
   * One shot. It stops at the first foe, unless a Sniper fired it: his goes through all of them.
   * A Techmarine has a second gun on his shoulder for the lane on his right, or on his left when there is no lane on his right.
   */
  private fire() {
    if (this.squirtRest > 0 || this.gun > 0) return;
    if (this.boom) { this.blow(); return; }
    if (this.shots <= 0) { this.events.push({ t: 'dry' }); return; }
    this.shots--; this.squirtRest = SQUIRT_REST; this.shot(this.lane);
    if (this.cls === 'techmarine') this.shot(this.lane < 2 ? this.lane + 1 : this.lane - 1, true);
  }
  /** The explosive bullet: nothing in his lane is left standing. It costs no water. */
  private blow() {
    this.boom = false; this.boomAt = this.dist + BOOM_EVERY; this.squirtRest = SQUIRT_REST; let n = 0;
    for (const o of this.obstacles) {
      const away = o.z - this.dist, there = away + lead(o.kind, away); if (o.done || o.broken || away < 0 || there > BOOM_REACH || laneNow(o, away) !== this.lane) continue; n++;
      if (SHAPE[o.kind].foe) this.kill(o, 'squirt'); else { o.hit = o.done = o.broken = true; this.earn(10); this.events.push({ t: 'crash', kind: o.kind, lane: o.lane, z: this.dist + there }); }
    }
    this.events.push({ t: 'boom', lane: this.lane, n });
  }
  /** One step closer to the special. */
  private fuel() { if (this.cls && this.charge < CHARGE && !this.busy && ++this.charge === CHARGE) this.events.push({ t: 'charged' }); }
  private shot(lane: number, shoulder?: true) {
    const through = this.cls === 'sniper'; let reach = through ? LONG_RANGE : RANGE; const hit: Obstacle[] = [];
    for (const o of this.obstacles) {
      const away = o.z - this.dist, there = away + lead(o.kind, away);
      if (o.done || o.broken || away < 0 || there > reach || !SHAPE[o.kind].foe || laneNow(o, away) !== lane) continue;
      hit.push(o); if (!through) { reach = there; break; }
    }
    this.events.push({ t: 'squirt', lane, reach, shoulder }); for (const o of hit) this.kill(o, 'squirt');
  }
  private kill(o: Obstacle, by: 'squirt' | 'stomp' | 'slam') {
    const away = o.z - this.dist; o.hit = o.done = o.broken = true; this.kills++;
    const points = this.earn(by === 'stomp' ? 40 : 20); this.gap = Math.min(this.leash, this.gap + 0.5);
    this.events.push({ t: 'kill', kind: o.kind, lane: laneNow(o, away), z: o.z + lead(o.kind, away), by, points });
  }
  private patrol() {
    this.hose(); this.sentry(); if (this.cls === 'heavy' && this.rules > 4 && !this.boom && this.dist >= this.boomAt) { this.boom = true; this.events.push({ t: 'loaded' }); } if (this.squirtRest > 0) this.squirtRest--;
    if (this.shots < SHOTS && ++this.refill >= REFILL) { this.refill = 0; this.shots++; }
    const now = (invasionAt(this.dist) ?? invasionAt(this.dist + WARNING))?.faction ?? null; if (now === this.invasion) return;
    if (this.invasion) this.events.push({ t: 'repelled', faction: this.invasion, points: this.earn(100) });
    if (now) { this.shots = SHOTS; this.events.push({ t: 'invade', faction: now, points: 0 }); }
    this.invasion = now;
  }

  private move() {
    this.hammer();
    const flying = this.aloft, hole = this.flat ? null : holeFrom(this.dist), falling = !!hole && this.dist > hole.lip && this.dist < hole.land;
    if (falling) this.wantJump = this.wantSlide = this.slide = 0; // nothing to push off from
    if (flying) this.slamming = false;
    if (flying) { this.leapt = false; this.y = Math.min(FLY_Y, this.y + FLY_V / HZ); this.vy = 0; this.slide = 0; this.wantJump = this.wantSlide = 0; }
    else if (this.y <= 0) {
      if (this.wantJump > 0) { this.vy = JUMP_V; this.y = 1e-6; this.slide = 0; this.wantJump = 0; this.airJumps = this.cls === 'assault' ? 1 : 0; this.events.push({ t: 'jump' }); }
      else if (this.wantSlide > 0) { this.slide = SLIDE_TICKS; this.slideAt = this.tick; this.wantSlide = 0; this.events.push({ t: 'slide' }); }
    }
    if (this.y > 0 && !flying) {
      this.vy -= GRAVITY / HZ; if (this.slamming && this.vy < 2) this.vy = SLAM_V; this.y += this.vy / HZ;
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.leapt = false; if (this.slamming) this.slam(); else this.events.push({ t: 'land' }); }
    }
    if (this.wantJump > 0) this.wantJump--;
    if (this.wantSlide > 0) this.wantSlide--;
    if (this.slide > 0) this.slide--;
    if (this.slow > 0) this.slow--;
    if (this.safeTicks > 0) this.safeTicks--;
    for (const k of POWER_KINDS) if (this.power[k] > 0 && --this.power[k] === 0) {
      if (k === 'toaster' || k === 'beer') this.safeTicks = Math.max(this.safeTicks, 60); // a fair landing
      this.events.push({ t: 'fade', what: k });
    }
    for (const k of ['scan', 'ram', 'zip', 'gun', 'cloak', 'turret'] as const) if (this[k] > 0 && --this[k] === 0) { if (k === 'scan' && this.rules > 2) this.safeTicks = Math.max(this.safeTicks, HANDOVER); if (k === 'ram' || k === 'zip' || k === 'cloak') this.safeTicks = Math.max(this.safeTicks, k === 'zip' ? 60 : 45); if (k === 'zip' && this.rules > 1 && !this.power.toaster) { this.slamming = true; this.vy = SLAM_V; } this.events.push({ t: 'done' }); }
    const tx = laneX(this.lane), dx = tx - this.x, side = LANE_STEP * ((this.cls && (this.rules < 5 ? OLD_NIMBLE : NIMBLE)[this.cls]) || 1);
    this.x = Math.abs(dx) <= side ? tx : this.x + (dx > 0 ? side : -side);
    const was = this.dist; this.dist += this.speed / HZ; if (this.cls === 'bulwark' && was < this.shieldAt && this.shielded) this.events.push({ t: 'ready' });
    if (hole) { if (was <= hole.lip && this.dist > hole.lip) this.events.push({ t: 'fall' }); if (was < hole.land && this.dist >= hole.land) this.events.push({ t: 'crater' }); }
    this.gap = Math.min(this.leash, this.gap + GAP_RECOVERY);
  }

  private collide() {
    const top = this.y + (this.slide > 0 ? 0.8 : 1.75);
    for (const o of this.obstacles) {
      if (o.done) continue;
      const s = SHAPE[o.kind], reach = s.half + BODY_HALF_DEPTH;
      const pen = this.dist - (o.z - reach);
      if (pen < 0) break; // sorted by distance
      if (pen > reach * 2) { o.done = true; if (!o.hit && !this.aloft) this.judge(o); continue; }
      if (Math.abs(this.x - laneX(o.lane)) >= HIT_HALF_WIDTH) continue;
      if (this.aloft) { if (s.hangs && !o.hit) { o.hit = o.broken = true; this.events.push({ t: 'crash', kind: o.kind, lane: o.lane, z: o.z }); } continue; } // flies over nearly everything
      if (this.cloak > 0) { if (!o.hit) { o.hit = true; this.events.push({ t: 'ghost', points: this.earn(40) }); } continue; } // straight through, and none the wiser
      o.touched = true; o.minY = Math.min(o.minY, this.y);
      if (!o.hit && s.foe && this.y >= s.top && !this.slamming) { this.vy = STOMP_V; this.airJumps = this.cls === 'assault' ? 1 : 0; this.kill(o, 'stomp'); continue; }
      if (o.hit || this.y >= s.top || top <= s.bottom) continue;
      o.hit = true;
      if (this.smashing) { o.broken = true; this.earn(25); this.events.push({ t: 'crash', kind: o.kind, lane: o.lane, z: o.z }); continue; }
      if (this.safeTicks <= 0 && this.shielded) { this.shieldAt = this.dist + this.shieldEvery; this.safeTicks = GRACE_TICKS; this.events.push({ t: 'block' }); }
      if (this.safeTicks <= 0 && this.power.halo > 0) { this.power.halo = 0; this.safeTicks = GRACE_TICKS; this.events.push({ t: 'saved' }); }
      if (this.safeTicks <= 0 && this.rules > 3 && this.charged) { this.special(); if (!this.charged) { this.safeTicks = GRACE_TICKS; this.events.push({ t: 'rescue', cls: this.cls! }); } } // the last thing between him and a hit
      const last = this.safeTicks <= 0 && this.stage >= LAYERS; if (last) this.killer = o.kind;
      if (last && o.kind === 'vending') { this.lane = o.lane; this.dist = Math.min(this.dist, o.z - reach); this.die('vending'); return; }
      if (last && o.kind === 'snot') { this.die('slip'); return; }
      o.broken = true; this.events.push({ t: 'crash', kind: o.kind, lane: o.lane, z: o.z });
      if (last) { this.die('gulp'); return; }
      this.strip();
    }
    for (const c of this.lootList) {
      const pulled = this.pulling;
      if (c.taken || Math.abs(c.z - this.dist) > (pulled ? 1.2 : 0.7) || (!pulled && Math.abs(this.x - laneX(c.lane)) > 0.9) || (c.high ? this.y < 1.5 : this.y > 1.5 && !pulled && !this.slamming && !this.aloft)) continue;
      c.taken = true; const points = this.earn(WORTH[c.what]); this.loot += points; this.gap = Math.min(this.leash, this.gap + 0.2);
      this.events.push({ t: 'loot', what: c.what, points });
      this.fuel();
    }
    for (const p of this.pickups) if (!p.taken && Math.abs(p.z - this.dist) < 0.8 && Math.abs(this.x - laneX(p.lane)) < 1.1 && (this.y < 2 || this.aloft)) { p.taken = true; this.activate(p.what); }
  }

  private activate(what: Power) {
    this.power[what] = POWERS[what]; this.events.push({ t: 'power', what });
    if (what !== 'toaster') return;
    // A trail to follow up there. Not drawn from the course's own dice, so the course stays the same for everyone.
    const end = this.dist + this.speed * 4; let lane = this.lane, way = lane === 2 ? -1 : 1, i = 0;
    for (let z = this.dist + 10; z < end; z += 5) { this.lootList.push({ what: i % 4 === 3 ? 'ration' : 'tooth', id: this.ids++, lane, z, taken: false, high: true }); if (++i % 4 === 0) { if (lane + way < 0 || lane + way > 2) way = -way; lane += way; } }
    this.lootList.sort((a, b) => a.z - b.z);
  }

  /** Called as an obstacle goes past: was that uncomfortably close? */
  private judge(o: Obstacle) {
    if (this.leapt && o.touched && SHAPE[o.kind].top === OVER) { this.gap = Math.min(this.leash, this.gap + 2); this.events.push({ t: 'vault', kind: o.kind, points: this.earn(40) }); return; } // right over the top
    const crossed = this.tick - Math.round(((SHAPE[o.kind].half + BODY_HALF_DEPTH) * 2 / this.speed) * HZ);
    const swerved = !o.touched && this.leftLane === o.lane && crossed - this.leftAt < 14;
    const skimmed = o.touched && o.minY >= SHAPE[o.kind].top && o.minY - SHAPE[o.kind].top < 0.3;
    const ducked = o.touched && SHAPE[o.kind].need === 'slide' && crossed - this.slideAt < 10;
    if (!swerved && !skimmed && !ducked) return;
    this.nears++; const points = this.earn(25); this.gap = Math.min(this.leash, this.gap + 2);
    this.events.push({ t: 'near', times: this.times, points });
  }

  /** One hit, one layer. */
  private strip() {
    if (this.safeTicks > 0) return;
    if (this.plate) { this.plate = false; this.gap = Math.min(this.gap, SAFE_GAP * 0.5); this.slow = 24; this.safeTicks = GRACE_TICKS; this.combo = 0; this.events.push({ t: 'plate' }); return; }
    const kept = this.cls === 'tactical' && this.rules > 2 ? Math.floor(this.combo * KEEPS) : 0, lost = this.combo - kept; this.stage++; this.gap = STUMBLE_GAP; this.slow = 24; this.safeTicks = GRACE_TICKS; this.combo = kept;
    this.events.push({ t: 'strip', stage: this.stage, lost });
  }

  private die(how: Death) { this.dead = how; this.events.push({ t: 'death', how }); }

  private fill() {
    while (this.nextZ < this.dist + LOOKAHEAD) this.addRow();
    const gone = this.dist - 12;
    while (this.obstacles.length && this.obstacles[0].z < gone) this.obstacles.shift();
    while (this.lootList.length && this.lootList[0].z < gone) this.lootList.shift();
    while (this.pickups.length && this.pickups[0].z < gone) this.pickups.shift();
    while (this.rows.length && this.rows[0].z < gone) this.rows.shift();
  }

  // One lane is always survivable, and it is never more than one lane away.
  private addRow() {
    const z = this.nextZ, r = this.rand, hard = z / (z + 600);
    this.safe = Math.max(0, Math.min(2, this.safe + Math.floor(r() * 3) - 1));
    const hole = holeFrom(z);
    if (z > hole.lip - 10 && z < hole.land + 9) { // nothing to dodge while the floor is missing, just a trail of teeth
      const len = Math.max(10, speedAt(z) * rowTime(z)); this.rows.push({ z, safe: this.safe });
      for (let i = 0; i < 4; i++) if (z + i * 2.6 > hole.lip + 2) this.lootList.push({ what: i === 3 ? 'ration' : 'tooth', id: this.ids++, lane: this.safe, z: z + i * 2.6, taken: false, high: false });
      this.nextZ = z + len; return;
    }
    const put = (lane: number, kind: Kind) =>
      this.obstacles.push({ id: this.ids++, kind, lane, z, hit: false, done: false, broken: false, minY: 99, touched: false });
    const raid = invasionAt(z), open = SETS[raid?.faction ?? 'station'].filter((k) => (SHAPE[k].from ?? 0) <= z), foe = raid && FOE[raid.faction];
    const any = (tall: boolean, n: number) => { const fit = open.filter((k) => (SHAPE[k].need === 'switch') === tall); return fit[Math.floor(n * fit.length)]; };
    const flood = raid?.faction === 'bugs' && r() < 0.4; // both other lanes at once
    for (let lane = 0; lane < 3; lane++) {
      const roll = r(), tall = r(), pick = r(), alive = r();
      if (lane === this.safe) {
        if (roll < 0.22 + 0.33 * hard) put(lane, foe && SHAPE[foe].need === 'jump' && alive < 0.4 ? foe : any(false, pick));
      } else if (flood) put(lane, 'swarm');
      else if (roll < 0.45 + 0.45 * hard) {
        put(lane, foe && alive < 0.45 ? foe : any(tall < 0.45, pick));
      }
    }
    this.rows.push({ z, safe: this.safe });
    const len = Math.max(10, speedAt(z) * rowTime(z));
    // Always one after an invasion.
    const past = Math.floor((z - FIRST - LASTS) / EVERY), reward = past > this.paidFor && !raid; if (reward) this.paidFor = past;
    if (reward || z >= this.nextPower) {
      // Any but the last one, halfway between two rows, in the lane that is safe.
      let n = Math.floor(r() * (POWER_KINDS.length - (this.lastPower < 0 ? 0 : 1))); if (this.lastPower >= 0 && n >= this.lastPower) n++;
      this.lastPower = n; this.pickups.push({ id: this.ids++, lane: this.safe, z: z + len * 0.5, what: POWER_KINDS[n], taken: false }); this.nextPower = z + 170 + r() * 110;
    } else if (r() < 0.6) {
      // Common things come in threes on the safe path. The good stuff sits one lane over: worth the detour?
      const luck = r(), side = r();
      if (luck < 0.18) this.lootList.push({ what: luck < 0.06 ? 'blueprint' : 'seal', id: this.ids++, lane: this.safe === 1 ? (side < 0.5 ? 0 : 2) : 1, z: z + len * 0.45, taken: false, high: false });
      else for (let i = 0; i < 3; i++) this.lootList.push({ what: luck < 0.32 ? 'coffee' : luck < 0.56 ? 'ration' : 'tooth', id: this.ids++, lane: this.safe, z: z + len * 0.35 + i * 1.5, taken: false, high: false });
    }
    this.nextZ = z + len;
  }
}

/** Plays a recorded run again. This is what a server would do to check a score. */
export function replay(seed: number, log: readonly Input[], ticks: number, cls: Class | null = null, rules = RULES): Sim {
  const s = new Sim(seed, cls, rules);
  let i = 0;
  while (s.tick < ticks && !s.dead) {
    const acts: Act[] = [];
    while (i < log.length && log[i].tick === s.tick) acts.push(log[i++].act);
    s.step(acts);
  }
  return s;
}
