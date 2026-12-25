// The first lesson: one thing at a time, and the clock waits until he gets it right.
import { Act, CHARGE, Sim, type Class, type Kind, type Obstacle } from './sim.ts';

export type Skill = 'dodge' | 'jump' | 'slide' | 'grab' | 'shoot' | 'special';
interface Step {
  skill: Skill; z: number;
  /** What stands in each lane. */
  row: (Kind | null)[];
  /** Metres away: the move starts working, and the clock has stopped. */
  from: number; stop: number;
}
export const STEPS: readonly Step[] = [
  { skill: 'dodge', z: 32, row: [null, 'vending', null], from: 9, stop: 5 },
  { skill: 'jump', z: 56, row: ['snot', 'forms', 'snot'], from: 6, stop: 3.4 },
  { skill: 'slide', z: 80, row: ['gate', 'chain', 'gate'], from: 6, stop: 3.4 },
  { skill: 'grab', z: 104, row: [null, null, null], from: 9, stop: 5 },
  { skill: 'shoot', z: 132, row: ['boy', 'boy', 'boy'], from: 14, stop: 9 },
  { skill: 'special', z: 174, row: ['vending', 'vending', 'vending'], from: 15, stop: 12 }, // no way round, except with the special
];
/** The last three bits of loot that fill the special, and the second wall behind the first. */
const FILL = [144, 146.5, 149], AGAIN = 8;
/** The card is up from this many metres before the move starts working. */
const EARLY = 7;

export class Tutorial {
  readonly sim = new Sim(1);
  at = 0;
  /** He has made the right move for this step. */
  passed = false;
  private held: Act | null = null;

  private readonly cls: Class;
  constructor(cls: Class = 'tactical') {
    this.cls = cls; const s = this.sim; let id = 1e6;
    // The Tactical's scan breaks nothing: it shows the way through, so there has to be one.
    const walls = STEPS.flatMap((q) => (q.skill !== 'special' ? [q] : [q.z, q.z + AGAIN].map((z) => ({ z, row: cls === 'tactical' ? ['vending', null, 'vending'] as (Kind | null)[] : q.row }))));
    s.course([
      ...walls.flatMap((step) => step.row.flatMap((kind, lane): Obstacle[] => (kind ? [{ id: id++, kind, lane, z: step.z, hit: false, done: false, broken: false, minY: 99, touched: false }] : []))),
    ], STEPS.filter((q) => q.skill === 'grab').flatMap((q) => [0, 1.5, 3].map((d) => ({ what: 'coffee' as const, id: id++, lane: 1, z: q.z + d, taken: false, high: false }))).concat(FILL.map((z) => ({ what: 'coffee' as const, id: id++, lane: 1, z, taken: false, high: false }))), [174, 174 + AGAIN].map((z) => ({ z, safe: 1 })));
    s.safeTicks = 1e9; // nothing hurts in here
  }
  private get step() { return STEPS[this.at]; }
  private get away() { return this.step.z - this.sim.dist; }
  get done() { return this.at >= STEPS.length; }
  /** What the card should be teaching right now. */
  get showing(): Skill | null { return !this.done && !this.passed && this.away < this.step.from + EARLY ? this.step.skill : null; }
  /** How fast the clock runs: it eases down and stops until he makes the move. */
  get rate() {
    if (!this.showing) return 1;
    const { from, stop } = this.step, d = this.away; if (this.held !== null && d <= from) return 1; return d <= stop ? 0 : Math.min(1, 0.12 + 0.88 * (d - stop) / (from + EARLY - stop));
  }
  private wants(a: Act) {
    const s = this.sim.lane;
    switch (this.step.skill) {
      case 'dodge': return a === Act.Left || a === Act.Right;
      case 'jump': return a === Act.Jump;
      case 'slide': return a === Act.Slide;
      case 'shoot': return a === Act.Fire;
      case 'special': return a === Act.Special;
      case 'grab': return (s === 0 && a === Act.Right) || (s === 2 && a === Act.Left);
    }
  }
  /** Makes a move. False if it is not the one being taught. Free to play around between lessons, once he has dodged. */
  act(a: Act): boolean {
    if (this.done || (this.passed && this.at > 0)) return true;
    if (this.step.skill === 'special' && (!this.showing || a === Act.Fire)) return true; // he stays in the middle, and the first of two taps is not a mistake
    if (!this.showing) { if (this.at > 0 && this.away > this.step.from + EARLY + 3) this.queue.push(a); return true; }
    if (!this.wants(a)) return false;
    this.held = a; return true; // too early is fine: it happens as soon as it would work
  }
  private queue: Act[] = [];
  tick() {
    if (this.done) return;
    if (this.step.skill === 'grab' && this.showing && this.sim.lane === 1) this.passed = true; // already in the right lane
    const acts = this.queue.splice(0, 1);
    if (this.held !== null && this.away <= this.step.from) { acts.push(this.held); this.held = null; this.passed = true; }
    this.sim.step(acts);
    if (this.away < (this.step.skill === 'grab' ? -4.5 : this.step.skill === 'special' ? -16 : -2)) { this.at++; if (!this.done && this.step.skill === 'special') { this.sim.cls = this.cls; this.sim.charge = CHARGE - FILL.length; } /* now he has one */ this.passed = false; this.held = null; }
  }
}
