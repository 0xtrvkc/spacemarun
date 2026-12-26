import { PLACES, legAt, route } from './places';
import '@fontsource/bowlby-one/latin-400.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/chakra-petch/latin-700.css';
import '@fontsource/rajdhani/latin-600.css';
import '@fontsource/rajdhani/latin-700.css';
import '@fontsource/cinzel/latin-900.css';
import './style.css';
import { NAME } from './config';
import { CURTAIN, FAULT, HUNT, HUNTERS, type Hunter } from './hunters';
import { order } from './order';
import { unpack } from './forge';
import { ready } from './surface';
import { board, overall, playerName, setName, submit, type Board, type Row } from './board';
import { RULES, BONK, Act, CLASSES, GUN, CLOAK, TURRET, CHARGE, HZ, RAM, SCAN, ZIP, LAYERS, POWERS, SHOTS, Sim, type Class, type Input, type Death, type Faction, type Kind, type Power, type Treasure } from './sim';
import { LIGHTS, OPENING, ROAR, TURN } from './opening';
import { Tutorial, type Skill } from './tutorial';
import { View } from './view';
import * as snd from './audio';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const store = {
  get(k: string) { try { return Number(localStorage.getItem('spacemarun.' + k)) || 0; } catch { return 0; } },
  set(k: string, v: number) { try { localStorage.setItem('spacemarun.' + k, String(v)); } catch { /* private window */ } },
};
const pick = <X,>(a: readonly X[]) => a[Math.floor(Math.random() * a.length)];

const CAUSES: Record<Exclude<Death, 'gulp'>, readonly string[]> = {
  vending: ['Lost a fight with a vending machine.', 'B4 was out of stock. So is he.', 'Exact change only.', 'Hugged by 400 kilos of fizzy drinks.', 'Now available in slot C2.'],
  slip: ['Slipped on a sneeze. Bless him.', 'Left the station without permission.', 'Slipped into orbit.', 'Trusted the floor.', 'Defeated by snot.'],
};
// If something tripped him up for whoever caught him, now and then it gets the credit.
const BLAME: Partial<Record<Kind, readonly string[]>> = {
  forms: ['Failed to submit Form 27-B in triplicate.', 'Buried in paperwork. Literally.'],
  gate: ['Woke up a robot that had four million years of sleep left.', 'Lost several atoms he was using.'],
  buggy: ['Run over by something red. Red ones go faster.', 'Hit and run. Mostly hit.'],
  pod: ['Stood on the X.', 'Reinforcements arrived. On him.'],
  biter: ['Bitten by a mouth with no owner.', 'Tried to pet it.'],
  grandad: ['Woke Grandad.', "Told Grandad he couldn't still serve."],
  chain: ['Discovered why swords do not usually have engines.', 'Got a very close haircut.'],
  junior: ["Met Gulp's youngest.", 'Eaten as part of a kids menu.'],
  boy: ['Clubbed by someone who was having a lovely time.', 'Lost an argument with a plank.'],
  wrecker: ['Orc health and safety strikes again.', 'Hugged a wrecking ball.'],
  bucket: ['Beaten up by some buckets.', 'Recycled.'],
  elf: ['Tripped by an elf. She is still laughing.', 'Outrun, outfought and out-cheekboned.'],
  fence: ['Broke something priceless with his face.', 'Ran into modern art.'],
  disc: ['Caught a frisbee with his neck.', 'Forgot to duck. Once.'],
  portal: ['Exited through the wrong door.', 'Is now in two places. Mostly.'],
  swarm: ['Nibbled.', 'Eaten in small, polite portions.'],
  eggs: ['Stepped on an egg. Again.', 'Made an omelette. Became one.'],
  tail: ['Slapped by something on the roof.', 'Never looked up.'],
};
// The Commander shouts each thing's name the first time it turns up.
const LOOK: Record<Kind, string> = {
  forms: 'PAPERWORK! JUMP IT!', vending: 'HOLY VENDING MACHINE! GO AROUND!', snot: "GRANDPA'S SNEEZE! JUMP!", gate: 'SLEEPY ROBOT LASERS! SLIDE!', buggy: 'RED ONES GO FASTER! JUMP!',
  pod: 'SOMETHING IS LANDING! MOVE!', biter: 'IT BITES! JUMP!', grandad: "GRANDAD'S AWAKE! GO AROUND!", chain: 'CHAINSAW SWORD! SLIDE!', junior: 'GULP HAS KIDS?! GO AROUND!',
  boy: 'SQUIRT HIM! OR LAND ON HIS HEAD!', wrecker: 'WRECKING BALL! SLIDE!', bucket: 'WALKING BUCKETS! GO AROUND!', elf: 'SHE LANDS ON THE LINE! SQUIRT HER!', fence: 'FANCY FENCE! JUMP!',
  disc: 'FLYING BLADE! SLIDE!', portal: 'MAGIC DOOR! GO AROUND!', swarm: 'BABIES! SQUIRT THEM! STOMP THEM!', eggs: 'NOT THE EGGS AGAIN! JUMP!', tail: 'TAIL! SLIDE!',
};
/** Each invasion: its banner, what the Commander shouts, and what the enemy shouts while it lasts. */
const RAID: Record<Faction, { name: string; panic: string; taunts: readonly string[] }> = {
  orcs: { name: 'Orc invasion', panic: 'ORCS! SQUIRT THEM! JUMP ON THEM!', taunts: ['ORC: COME BACK! WE JUST WANNA BONK YA!', 'ORC: LAST ONE TO BONK HIM IS A SQUIRT!', "ORC: 'E'S BLUE! THAT'S LUCKY!"] },
  elves: { name: 'Space elf invasion', panic: 'SPACE ELVES! WATCH THE LINES!', taunts: ['ELF: YOU CALL THAT RUNNING? HOW BRAVE.', 'ELF: MY GRANDMOTHER JOGS FASTER. SHE IS 9,000.', 'ELF: THOSE ARMS. IS HE BROKEN?', 'ELF: I HAVE SEEN CHAIRS WITH BETTER POSTURE.'] },
  bugs: { name: 'Bug invasion', panic: "GULP'S GRANDKIDS! RUN FASTER!", taunts: ['BUGS: SNACK! SNACK! SNACK!', 'BUGS: GRANDMA SAID WE COULD!', 'BUGS: DIBS ON THE LEGS!'] },
};
const met = new Set<Kind>();
/** The classes. All of them can be played from the start. */
const CLASS: Record<Class, { name: string; tag: string; perk: string; move: string; verb: string; shout: string }> = {
  tactical: { name: 'Tactical', tag: 'Fast combo', perk: 'Combo grows faster. A hit only takes half.', move: 'Scan: he dodges by himself for 6 seconds. You just shoot.', verb: 'Scan', shout: 'HANDS OFF! JUST SHOOT!' },
  assault: { name: 'Assault', tag: 'Double jump', perk: 'Jumps twice, right over tall things.', move: 'Bonk: five hammer slams that clear every lane.', verb: 'Bonk', shout: 'HAMMER TIME!' },
  bulwark: { name: 'Bulwark', tag: 'Free shield', perk: 'Shield blocks a hit every 1,500 m.', move: 'Charge: smashes straight through.', verb: 'Charge', shout: 'EXCUSE ME! PARDON! COMING THROUGH!' },
  vanguard: { name: 'Vanguard', tag: 'Quick feet', perk: 'Changes lane in a flash, and each change charges his grapple.', move: 'Grapple: flies over everything, grabs all the loot, lands with a kick.', verb: 'Grapple', shout: 'WHERE IS THAT ROPE GOING?!' },
  heavy: { name: 'Heavy', tag: 'Big boom', perk: 'Every 300 m, one shot blows up his whole lane. Slow side to side.', move: 'Minigun: washes his whole lane away.', verb: 'Minigun', shout: 'BATH TIME!' },
  sniper: { name: 'Sniper', tag: 'Long shot', perk: 'Shoots very far, through every enemy.', move: 'Cloak: runs right through everything.', verb: 'Cloak', shout: 'WHERE DID HE GO?!' },
  techmarine: { name: 'Techmarine', tag: 'Two guns', perk: 'Shoots two lanes at once: his, and the next one on the right.', move: 'Sentry gun: lands far ahead and shoots everything down.', verb: 'Sentry gun', shout: 'SPECIAL DELIVERY! ONE GUN!' },
};
const GOT: Record<Power, [name: string, shout: string]> = {
  beer: ['Orc beer', "ORC BEER! HE THINKS HE'S INVINCIBLE!"], toaster: ['Holy toaster', 'HOLY TOASTER! WE HAVE LIFT-OFF!'], halo: ['Used halo', 'SECOND-HAND HALO! ONE FREE HIT!'],
  magnet: ["Priest's magnet", "PRIEST'S MAGNET! ALL THE LOOT!"], watch: ["Grandad's watch", "GRANDAD'S WATCH! TIME IS NAPPING!"],
};
const PRIZE: Partial<Record<Treasure, string>> = { coffee: 'TRENCH COFFEE!', seal: 'HOLY STICKER!', blueprint: 'LOST BLUEPRINT!' };
const SLOW = 0.55; // how fast the clock runs while the watch is on
const UP = NAME.toUpperCase();
// One set for each layer he loses.
const LOST = ['HELMET OFF!', 'TOP OFF!', 'BOTTOMS OFF!', 'NAKED!'];
const OOPS = [
  [`${UP}! WHERE IS YOUR HELMET?`, 'THAT WAS A WALL, YOU POTATO!'],
  ['THAT ARMOUR WAS A RENTAL!', `PUT YOUR TOP BACK ON, ${UP}!`],
  ['ARE THOSE POLKA DOTS, SOLDIER?', `TROUSERS, ${UP}! TROUSERS!`],
  ["HE'S NAKED! EVERYBODY LOOK AWAY!", 'ONE MORE HIT AND IT IS OVER!'],
];
const SPLAT = ['SPLASH!', 'SOAKED!', 'MOIST!', 'WASHED!'];
const NICE = ['CLOSE!', 'TOO CLOSE!', 'SHOWING OFF!', 'STOP THAT!', 'ARE YOU INSANE?'];

type Mode = 'title' | 'intro' | 'run' | 'dead';
let view: View;
await unpack(); // the sculpted models
try { view = new View($<HTMLCanvasElement>('stage')); } catch { document.body.classList.remove('busy'); document.body.classList.add('no3d'); throw new Error('WebGL is not available'); }
let mode: Mode = 'title', sim = new Sim(1), paused = false, acc = 0, last = 0, clock = 0, deadFor = 0, how: Death = 'gulp', record = false, was = 0, stepAt = 0, reported = false;
const prev = { x: 0, y: 0, dist: 0 };
let lesson: Tutorial | null = null, taught: Skill | null = null;
let cls: Class = CLASSES[store.get('class')] ?? 'tactical';
view.dress(cls);
const best = (c: Class) => Math.max(store.get('best.' + c), c === 'tactical' ? store.get('best') : 0); // runs from before there were classes count as Tactical
function showClass() {
  const c = CLASS[cls]; $('story').textContent = HUNT[hunter].story; $('next').textContent = HUNT[hunter].name; document.body.dataset.cls = cls; $('title').classList.toggle('back', !!store.get('learned'));
  for (const k of ['c', 'p']) { $(k + '-name').textContent = c.name; $(k + '-perk').textContent = c.perk; $(k + '-move').textContent = c.move; } $('hud-best').textContent = best(cls) ? `Best ${best(cls).toLocaleString()}` : '';
  lineup();
}
/** All of them stand on the title screen. Each gets a button right over him. */
const who = CLASSES.map((c) => { const b = document.createElement('button'), s = document.createElement('span'), t = document.createElement('small'); t.textContent = CLASS[c].tag; b.type = 'button'; b.className = 'who'; b.id = 'who-' + c; s.textContent = CLASS[c].name; s.append(t); b.append(s); b.addEventListener('click', () => { snd.unlock(); choose(CLASSES.indexOf(c) - CLASSES.indexOf(cls)); b.blur(); }); $('line').append(b); return b; });
function lineup() {
  if (mode !== 'title') return; const r = $('line').getBoundingClientRect(); if (r.height < 20) return;
  view.lineup(r).forEach((p, i) => { const s = who[i].style; s.left = `${p.x - p.w / 2 - r.x}px`; s.top = `${p.y - r.y}px`; s.width = `${p.w}px`; s.height = `${p.h}px`; who[i].setAttribute('aria-pressed', String(CLASSES[i] === cls)); });
}
function choose(step: number) { cls = CLASSES[(CLASSES.indexOf(cls) + step + CLASSES.length) % CLASSES.length]; view.dress(cls); showClass(); store.set('class', CLASSES.indexOf(cls)); }
function menu() { mode = 'title'; hushScene(); $('report').hidden = true; $('scream').classList.remove('go'); view.reset(); view.dress(cls); if (!waiting) draw(); showClass(); show(); }
/** Who is after him this run. All six get a turn, shuffled, before anyone comes back; the very first run is always Gulp. */
let hunter: Hunter = 'gulp', waiting = true;
function draw() { let seed = store.get('deck'); if (!seed) store.set('deck', (seed = 1 + Math.floor(Math.random() * 1e6))); const n = store.get('hunts'); store.set('hunts', n + 1); hunter = store.get('learned') ? HUNTERS[order(seed, n, HUNTERS.length)] : 'gulp'; waiting = true; view.hunt(hunter); }
/** Everything he did this run, so the score service can play it again and believe it. */
let log: Input[] = [];
let queue: Act[] = [], quietUntil = 0, muted = store.get('muted') === 1;

const chips = Object.fromEntries((Object.keys(GOT) as Power[]).map((k) => { const c = document.createElement('div'); c.className = 'chip'; c.dataset.power = k; c.textContent = GOT[k][0]; c.hidden = true; $('powers').append(c); return [k, c]; })) as unknown as Record<Power, HTMLElement>;
/** The special: a diamond under Pause. It fills with loot, then says what to do. A tap on it uses it, and so does a double tap anywhere. */
let filled = -1;
/** Ticks before the end of a scan when it says that he is about to need you again. */
const HANDOFF = 75;
function special() {
  const el = $('special'), c = CLASS[cls], on = sim.bonk > 0 ? sim.bonk / BONK : sim.scan > 0 ? sim.scan / SCAN : sim.ram > 0 ? sim.ram / RAM : sim.zip > 0 ? sim.zip / ZIP : sim.gun > 0 ? sim.gun / GUN : sim.cloak > 0 ? sim.cloak / CLOAK : sim.turret > 0 ? sim.turret / TURRET : 0, state = !sim.cls ? 'off' : on ? 'on' : sim.charged ? 'full' : 'fill', at = Math.min(CHARGE, sim.charge);
  if (el.dataset.state !== state || el.dataset.cls !== cls || filled !== at) {
    const grew = state !== 'on' && at > filled && filled >= 0; filled = at; el.dataset.state = state; el.dataset.cls = cls; el.hidden = state === 'off';
    el.querySelector('span')!.textContent = state === 'full' ? 'Ready!' : state === 'on' ? '' : `${at}/${CHARGE}`; el.querySelector('em')!.textContent = state === 'full' ? `${touch ? 'Tap' : 'E'} to ${c.verb}!` : c.verb;
    if (grew) { const d = el.firstElementChild!; d.classList.remove('up'); void (d as HTMLElement).offsetWidth; d.classList.add('up'); }
  }
  el.style.setProperty('--k', (on || at / CHARGE).toFixed(3)); document.body.classList.toggle('scan', mode === 'run' && sim.scan > 0);
  { const a = $('auto'), steers = mode === 'run' && sim.steering, soon = sim.scan <= HANDOFF; a.hidden = !steers; if (steers) { a.style.setProperty('--k', (sim.scan / SCAN).toFixed(3)); if (a.classList.contains('soon') !== soon || !a.textContent) { a.classList.toggle('soon', soon); a.textContent = soon ? 'Get ready to steer!' : 'Autopilot'; } } }
  const s = $('armour'); s.dataset.shield = sim.cls === 'bulwark' ? (sim.shielded ? 'up' : 'down') : ''; 
  s.style.setProperty('--k', (1 - Math.max(0, sim.shieldAt - sim.dist) / sim.shieldEvery).toFixed(2));
}
function timers() { for (const k in chips) { const left = sim.power[k as Power], c = chips[k as Power]; c.hidden = left <= 0; if (left > 0) c.style.setProperty('--k', (left / POWERS[k as Power]).toFixed(3)); } document.body.classList.toggle('slow', mode === 'run' && sim.power.watch > 0); }
let shown = 0;
function combo() {
  if (sim.combo === shown) return;
  const el = $('combo'), grew = sim.combo > shown, two = sim.cls === 'tactical' && sim.combo - shown === 2; shown = sim.combo; el.classList.remove('up', 'gone', 'two');
  if (grew || shown > 1) { el.hidden = shown < 2; $('combo-times').textContent = `x${sim.times}`; $('combo-count').textContent = `${shown} combo`; el.dataset.times = String(sim.times); void el.offsetWidth; el.classList.add('up'); if (two) el.classList.add('two'); } else el.classList.add('gone');
}
const layers = () => { const left = LAYERS - sim.stage, a = $('armour'); a.dataset.left = String(left); a.setAttribute('aria-label', `${left} of ${LAYERS} layers left`); ($('health').firstElementChild as HTMLElement).style.width = left ? '100%' : '38%'; }; // three plates, then the bar itself
let tank = -1, tauntAt = 0;
/** Metres so far, and for the Heavy how many more until his next explosive bullet. */
let metres = '';
const far = () => { const m = `${Math.floor(sim.dist).toLocaleString()} m`, b = cls === 'heavy' && !lesson ? (sim.boom ? 'Boom ready' : `Boom in ${Math.max(1, Math.ceil(sim.boomAt - sim.dist))} m`) : ''; if (m + b === metres) return; metres = m + b; const [x, y] = $('far').children; x.textContent = m; y.textContent = b; };
const ammo = () => { $('ammo').classList.toggle('boom', sim.boom); if (sim.shots === tank) return; tank = sim.shots; const a = $('ammo'); a.setAttribute('aria-label', `${tank} of ${SHOTS} squirts left`); [...a.children].forEach((c, i) => c.classList.toggle('used', i >= tank)); };
$('ammo').append(...Array.from({ length: SHOTS }, () => document.createElement('i')));
const show = () => { document.body.dataset.mode = paused ? 'paused' : mode; };
/** Subtitles: who is talking, then what they say, in ordinary letters. The Commander needs no introduction in the script, only on the screen. */
const speech = (t: string) => t.toLowerCase().replace(/(^|[.!?] +|["(])([a-z'])/g, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\bi\b/g, 'I').replace(/\b(gulp|grandad|spacemarun|dad)\b/g, (n) => n[0].toUpperCase() + n.slice(1)).replace(/\b(press) e\b/i, '$1 E').replace(/under h\b/, 'under H').replace(/^'([a-z])/, (_, c: string) => "'" + c.toUpperCase());
function radio(text: string, secs = 1.6, who = '') { const r = $('radio'), m = /^([A-Z]+): (.+)$/s.exec(text), b = document.createElement('b'); b.textContent = `[${m ? m[1] : 'COMMANDER'}]`; r.replaceChildren(b, speech(m ? m[2] : text)); r.dataset.who = who; r.classList.add('on'); quietUntil = clock + secs; }
function pop(text: string) { const p = $('pop'); const [, what, gain] = /^(.*?)( \+[\d,]+)?$/.exec(text)!, b = document.createElement('b'); b.textContent = gain ?? ''; p.replaceChildren(what, b); p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); }

/** One card at a time: the move, then when to use it. */
const touch = matchMedia('(pointer: coarse)').matches;
const TEACH: Record<Skill, { move: string; key: string; title: string; why: [touch: string, keys: string] }> = {
  dodge: { move: 'side', key: '← →', title: 'Go around', why: ['Too tall to jump. Swipe left or right.', 'Too tall to jump. Press left or right.'] },
  jump: { move: 'up', key: '↑', title: 'Jump', why: ['Low on the floor? Swipe up.', 'Low on the floor? Press up.'] },
  slide: { move: 'down', key: '↓', title: 'Slide', why: ['Gap underneath? Swipe down.', 'Gap underneath? Press down.'] },
  grab: { move: 'side', key: '← →', title: 'Grab it', why: ['Gold ring means take it. Swipe over.', 'Gold ring means take it. Move over.'] },
  shoot: { move: 'tap', key: 'Space', title: 'Squirt it', why: ['Blue target? Tap anywhere.', 'Blue target? Press Space or click.'] },
  special: { move: 'taps', key: 'E', title: 'Use your special', why: ['Loot fills the diamond. When it turns gold, tap it, or double tap anywhere!', 'Loot fills the diamond. When it turns gold, press E!'] },
};
function teach(skill: Skill | null) {
  if (skill === taught) return; const el = $('teach'), was = taught; taught = skill; el.hidden = !skill; $('ammo').classList.toggle('on', skill === 'shoot' || (was === 'shoot' && !!lesson));
  if (!skill) { if (was && lesson?.passed) { snd.sfx.near(2); if (was !== 'grab' && was !== 'shoot' && was !== 'special') pop('NICE!'); } return; }
  const t = TEACH[skill], right = sim.lane === 0; el.classList.toggle('keys', !touch); el.classList.toggle('arrows', !touch && /[←-↓]/.test(t.key)); el.dataset.move = skill === 'grab' ? (right ? 'right' : 'left') : t.move;
  el.querySelector('i')!.textContent = touch ? '' : skill === 'grab' ? (right ? '→' : '←') : t.key; el.querySelector('b')!.textContent = t.title; el.querySelector('span')!.textContent = t.why[touch ? 0 : 1] + (skill === 'special' && cls === 'tactical' ? ' Then he steers himself!' : '');
}
/** The first run with a class: one card that says what is special about him, until he has tried it. */
const TRY: Record<Class, { move: string; key: string; why: [touch: string, keys: string] }> = {
  tactical: { move: 'side', key: '← →', why: ['Your combo grows faster, and a hit only takes half. Swipe to some loot!', 'Your combo grows faster, and a hit only takes half. Grab some loot!'] },
  assault: { move: 'up', key: '↑ ↑', why: ['Swipe up twice to jump over tall things, even vending machines!', 'Press up twice to jump over tall things, even vending machines!'] },
  bulwark: { move: '', key: '', why: ['One hit is free. Go on, bump into something!', 'One hit is free. Go on, bump into something!'] },
  vanguard: { move: 'side', key: '← →', why: ['You change lane in a flash, and it charges your grapple. Swipe left and right!', 'You change lane in a flash, and it charges your grapple. Press left and right!'] },
  heavy: { move: '', key: 'Space', why: ['Every 300 m you get an explosive bullet. Tap, and it blows up everything in your lane!', 'Every 300 m you get an explosive bullet. Press Space, and it blows up everything in your lane!'] },
  sniper: { move: '', key: 'Space', why: ['Tap to shoot. Your shot goes very far, and through every enemy in the lane!', 'Press Space to shoot. Your shot goes very far, and through every enemy in the lane!'] },
  techmarine: { move: '', key: 'Space', why: ['Tap to shoot two lanes at once: yours, and the one on your right!', 'Press Space to shoot two lanes at once: yours, and the one on your right!'] },
};
let trial: { until: number; steps: number } | null = null;
function tryOut() {
  if (trial) { if (clock > trial.until) endTrial(); else if (cls === 'tactical' && sim.combo >= 4) tried(cls); return; }
  if (lesson || sim.dist < 40 || clock < quietUntil || store.get('tried.' + cls)) return;
  store.set('tried.' + cls, 1); trial = { until: clock + 6, steps: 0 }; quietUntil = clock + 6; $('radio').classList.remove('on');
  const el = $('teach'), t = TRY[cls]; el.hidden = false; el.classList.toggle('keys', !touch); el.classList.toggle('arrows', !touch && /[←-↓]/.test(t.key)); el.dataset.move = t.move; el.querySelector('i')!.textContent = touch ? '' : t.key; el.querySelector('b')!.textContent = CLASS[cls].tag; el.querySelector('span')!.textContent = t.why[touch ? 0 : 1];
}
function endTrial() { if (trial) { trial = null; $('teach').hidden = true; } }
/** He did it. */
function tried(c: Class) { if (trial && c === cls) { endTrial(); quietUntil = clock; snd.sfx.near(2); } }
function endLesson() { lesson = null; endTrial(); teach(null); $('ammo').classList.remove('on'); document.body.classList.remove('teaching'); }
/** The tutorial. Finishing or skipping it goes straight into a real run. */
function learn(film = false) { hunter = 'gulp'; waiting = true; view.hunt(hunter); start(film); lesson = new Tutorial(cls); sim = lesson.sim; special(); document.body.classList.add('teaching'); $('radio').classList.remove('on'); $('alarm').classList.remove('go'); $('raid').classList.remove('go'); quietUntil = 0; }
function graduate() { const first = !store.get('learned'); store.set('learned', 1); if (first) waiting = true; start(); }

/** Seconds into the opening shot, and how fast it plays: a tap hurries it along. */
let rolling = 0, hurry = 1;
/** film: from the title screen the run begins with one long camera move. Not after a death, when all anyone wants is another go. */
function start(film = false) {
  if (!waiting) draw(); waiting = false; closeAt = 0; tauntAt = 0; hushScene();
  endLesson();
  (document.activeElement as HTMLElement | null)?.blur?.(); // so Space shoots instead of pressing a hidden button
  snd.unlock(); snd.hush(); snd.setMuted(muted);
  sim = new Sim(Math.floor(Math.random() * 2 ** 32), cls); prev.x = prev.y = prev.dist = 0; queue = []; log = []; acc = 0; reported = false; view.dress(cls); if (film) view.depart(); else view.reset(); layers(); ammo(); $('alarm').classList.remove('go'); $('raid').classList.remove('go'); snd.mood(null);
  shown = 0; $('combo').hidden = true; timers(); $('report').hidden = true; $('scream').classList.remove('go'); $('pop').classList.remove('go'); paused = false; stepAt = 0; special(); timers();
  if (film) { mode = 'intro'; rolling = 0; hurry = 1; show(); snd.sfx.special('sniper'); } else begin();
}
/** The player has him from here. */
function begin(film = false) {
  mode = 'run'; show(); if (!film) { snd.music(true); view.peek(); }
  const first = store.get('deaths') === 0;
  if (store.get('learned')) placard(0, false);
  $('boss').firstElementChild!.textContent = HUNT[hunter].name; snd.chaser(HUNTERS.indexOf(hunter)); if (!film) radio(HUNT[hunter].hello, 2.2, 'hunter'); if (!first) snd.say('go', 0.1); else setTimeout(() => { if (mode === 'run') snd.say('go'); }, 350);
}

/** What happens along the opening shot, apart from the picture. */
function opening(dt: number) {
  const was = rolling, past = (at: number) => was < at && rolling >= at; rolling = Math.min(OPENING, rolling + dt * hurry);
  if (past(LIGHTS)) { snd.sfx.clang(); view.bump(0.5); }
  if (past(ROAR)) { const c = HUNT[hunter].cues; snd.cue(hunter === 'gulp' ? 'burp' : c[0][1]); view.bump(1); radio(HUNT[hunter].hello, 2.2, 'hunter'); navigator.vibrate?.(60); }
  if (past(TURN)) { snd.sfx.jump(); snd.music(true); } if (rolling > TURN && (stepAt += dt * hurry * 9) > 2.3) { stepAt = 0; snd.sfx.foot(); } if (past(OPENING - 0.7)) view.peek();
  if (clock > quietUntil) $('radio').classList.remove('on'); view.opening(sim, rolling, clock, dt * hurry); if (rolling >= OPENING - 0.5 / HZ) { acc = 1 / HZ; begin(true); } // already one step in, so the ground never stops
}
/** When it last said something because it was close. */
let closeAt = 0;
/** What was still going to be said and heard over a scene that has been skipped. */
function hushScene() { $('again2').hidden = true; }
function onDeath(d: Death) {
  endTrial(); how = d; mode = 'dead'; timers(); deadFor = 0; show(); snd.music(false); $('radio').classList.remove('on'); $('alarm').classList.remove('go'); $('raid').classList.remove('go'); $('pop').classList.remove('go'); ($('health').firstElementChild as HTMLElement).style.width = '0';
  const n = store.get('deaths') + 1; store.set('deaths', n);
  was = best(cls); record = sim.score > was; if (record) { store.set('best.' + cls, sim.score); void submit({ cls, score: sim.score, seed: sim.seed, ticks: sim.tick, log, rules: RULES }); } // now, because the scene can be skipped
  if (d === 'gulp') { snd.sfx.chomp(); view.bump(0.6); } else if (d === 'vending') { snd.sfx.clang(); setTimeout(() => { if (mode === 'dead') { snd.sfx.thud(); view.bump(1); } }, 660); } else snd.sfx.slip();
  snd.say('scream', 0.12);
  const s = $('scream'); s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
}
/** The part of the death scene that is not a picture: lines, noises, and how to get out of it. */
function scene(before: number) {
  const past = (at: number) => before < at && deadFor >= at; if (past(0.9)) $('again2').hidden = false;
  if (how === 'gulp') { const o = HUNT[hunter]; for (const [at, text] of o.says) if (past(at + CURTAIN)) radio(text, 2.2, 'hunter'); for (const [at, cue] of o.cues) if (past(at + CURTAIN)) snd.cue(cue); }
  else { if (past(2)) radio(HUNT[hunter].taunts[0], 2, 'hunter'); if (how === 'slip') { if (past(2.2)) { snd.cue('thud'); view.bump(0.7); } if (past(2.6)) snd.cue('squeak'); } }
  if (clock > quietUntil) $('radio').classList.remove('on');
  if (!reported && deadFor > (how === 'gulp' ? HUNT[hunter].secs + CURTAIN : FAULT[how])) report();
}
function report() {
  reported = true; $('again2').hidden = true; $('radio').classList.remove('on');
  const blame = how === 'gulp' && sim.killer && BLAME[sim.killer]; $('cause').textContent = pick(blame && Math.random() < 0.3 ? blame : how === 'gulp' ? HUNT[hunter].causes : CAUSES[how]); $('r-dist').textContent = `${Math.floor(sim.dist).toLocaleString()} m`; $('r-score').textContent = sim.score.toLocaleString();
  $('r-combo').textContent = String(sim.topCombo); $('r-kills').textContent = String(sim.kills); $('r-loot').textContent = sim.loot.toLocaleString(); $('r-deaths').textContent = store.get('deaths').toLocaleString(); $('r-by').textContent = how === 'gulp' ? `caught by ${HUNT[hunter].name}` : how === 'slip' ? 'left the station' : 'flattened'; $('r-place').textContent = `Mission: ${PLACES[route(sim.seed, legAt(sim.dist))].name}`;
  $('record').hidden = !record; $('report').hidden = false; glory(); $('hud-best').textContent = `Best ${Math.max(was, sim.score).toLocaleString()}`;
}

// ---------------------------------------------------------------- the leaderboard
const TABS: readonly (Class | 'all')[] = ['all', ...CLASSES]; let tab: Class | 'all' = 'all', ranks: Board | null = null;
const listed = (b: Board) => (tab === 'all' ? overall(b) : b[tab]);
/** Under the report: ask for a name once, and after that say where he stands. */
async function glory() {
  const box = $('glory'), form = box.querySelector('form')!, says = box.querySelector('p')!, name = playerName(); form.hidden = !!name; says.hidden = !name; if (!name) return;
  says.textContent = 'Checking the leaderboard'; const run = sim, { rows } = await board(); if (run !== sim) return; const at = rows[cls].findIndex((r) => r.me); says.textContent = at < 0 ? `${name}, you are not on the ${CLASS[cls].name} board yet` : `${name}, you are number ${at + 1} as ${CLASS[cls].name}`;
}
/** Saves whatever was typed, and says so if it can't be used. */
async function christen(input: HTMLInputElement, says: HTMLElement) { const button = input.form!.querySelector('button')!; button.disabled = true; says.textContent = ''; const ok = await setName(input.value); button.disabled = false; if (!ok) { says.textContent = 'Use 1 to 14 letters or numbers. Keep it clean.'; input.focus(); } else input.blur(); return ok; }
function line(r: Row, i: number) { const li = document.createElement('li'), n = document.createElement('b'), g = document.createElement('i'), name = document.createElement('span'), score = document.createElement('em'); n.textContent = String(i + 1); g.className = 'glyph'; g.dataset.cls = r.cls; g.title = CLASS[r.cls].name; name.textContent = r.name; score.textContent = r.score.toLocaleString(); li.append(n, g, name, score); if (r.me) li.className = 'me'; if (i < 3) li.dataset.top = String(i + 1); return li; }
function fill() {
  for (const b of $('tabs').children as unknown as HTMLElement[]) b.setAttribute('aria-selected', String(b.dataset.tab === tab)); const list = $('rows'), mine = $('mine'); mine.replaceChildren();
  if (!ranks) { list.replaceChildren(Object.assign(document.createElement('p'), { textContent: 'Counting the fallen' })); return; }
  const all = listed(ranks), at = all.findIndex((r) => r.me); list.replaceChildren(...all.slice(0, 100).map(line)); if (!all.length) list.append(Object.assign(document.createElement('p'), { textContent: tab === 'all' ? 'Nobody yet. Go and die gloriously.' : `No ${CLASS[tab].name} yet. Be the first.` }));
  list.scrollTop = 0; if (at >= 5) mine.append(line(all[at], at)); // his own place, always in sight
}
async function refresh() { const b = await board(); ranks = b.rows; $('where').textContent = b.where; if (!$('board').hidden) fill(); }
function openBoard() { tab = mode === 'dead' ? cls : 'all'; $('board').hidden = false; $<HTMLInputElement>('newname').value = playerName(); $('where').textContent = ''; fill(); $('b-close').focus({ preventScroll: true }); void refresh(); }
function closeBoard() { $('board').hidden = true; if (mode === 'dead' && reported) void glory(); }
for (const t of TABS) { const b = document.createElement('button'), g = document.createElement('i'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = t; if (t === 'all') b.textContent = 'All'; else { g.className = 'glyph'; g.dataset.cls = t; b.append(g, CLASS[t].name); } b.addEventListener('click', () => { tab = t; fill(); }); $('tabs').append(b); }
for (const b of document.querySelectorAll('.ranks')) b.addEventListener('click', openBoard);
$('b-close').addEventListener('click', closeBoard);
$('glory').querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); void christen($<HTMLInputElement>('callsign'), $('glory').querySelector('small')!).then((ok) => { if (ok) void glory(); }); });
$('rename').addEventListener('submit', (e) => { e.preventDefault(); void christen($<HTMLInputElement>('newname'), $('where')).then((ok) => { if (ok) void refresh(); }); });

/** A banner with the name of the place he is about to be in. */
function placard(leg: number, shout: boolean) { const p = PLACES[route(sim.seed, leg)], a = $('alarm'); a.textContent = p.name; a.dataset.who = 'place'; a.classList.remove('go'); void a.offsetWidth; a.classList.add('go'); if (shout) radio(hunter !== 'gulp' && p.name === 'Inside Gulp' ? "OH NO. WE'RE INSIDE A WORM. AND IT FOLLOWED US IN!" : p.shout, 2.6); }
function tick() {
  prev.x = sim.x; prev.y = sim.y; prev.dist = sim.dist;
  if (lesson) lesson.tick(); else { const act = queue.shift(); if (act !== undefined) log.push({ tick: sim.tick, act }); sim.step(act === undefined ? [] : [act]); }
  for (const e of sim.events) {
    if (e.t === 'vault') { snd.sfx.near(3); pop(`OVER THE TOP! +${e.points}`); }
    else if (e.t === 'near') { if (lesson) continue; snd.sfx.near(e.times); pop(`${NICE[e.times - 1]} +${e.points}`); }
    else if (e.t === 'loot') { snd.sfx.loot(sim.combo, e.what === 'seal' || e.what === 'blueprint'); const p = PRIZE[e.what]; if (p) pop(`${p} +${e.points}`); }
    else if (e.t === 'path') { snd.sfx.path(sim.combo); pop(`ON TRACK! +${e.points}`); }
    else if (e.t === 'crash') { snd.sfx.crash(e.kind); view.burst(e.kind, e.lane, e.z, clock); view.bump(0.35); }
    else if (e.t === 'power') { snd.sfx.power(); view.bump(0.25); radio(GOT[e.what][1], 2); navigator.vibrate?.(25); }
    else if (e.t === 'fade') snd.sfx.fade();
    else if (e.t === 'squirt') { if (e.auto) snd.sfx.gun(); else snd.sfx.squirt(); view.squirt(e.lane, e.reach, clock, e.shoulder); if (!e.auto && (cls === 'sniper' || cls === 'techmarine')) tried(cls); }
    else if (e.t === 'sentry') { snd.sfx.gun(); view.volley(e.lane, e.z, clock); }
    else if (e.t === 'ghost') { snd.sfx.ghost(); pop(`STRAIGHT THROUGH! +${e.points}`); }
    else if (e.t === 'kill') { snd.sfx.kill(e.kind, e.by === 'stomp'); view.burst(e.kind, e.lane, e.z, clock); view.bump(e.by === 'stomp' ? 0.4 : 0.15); pop(`${e.by === 'stomp' ? 'STOMP!' : e.by === 'slam' ? 'SQUASHED!' : pick(SPLAT)} +${e.points}`); }
    else if (e.t === 'invade') { const r = RAID[e.faction], a = $('alarm'); a.textContent = r.name; a.dataset.who = e.faction; a.classList.remove('go'); void a.offsetWidth; a.classList.add('go'); const edge = $('raid'); edge.dataset.who = e.faction; edge.classList.remove('go'); void edge.offsetWidth; edge.classList.add('go'); snd.sfx.alarm(); snd.mood(e.faction); radio(r.panic, 2.4); tauntAt = clock + 5; navigator.vibrate?.([40, 60, 40]); }
    else if (e.t === 'repelled') { snd.mood(null); snd.sfx.power(); pop(`INVASION SURVIVED! +${e.points}`); }
    else if (e.t === 'fall') { radio('WHO TOOK THE FLOOR?!', 1.8); snd.say('scream', 0.05); snd.sfx.fall(); }
    else if (e.t === 'crater') { if (!lesson) placard(legAt(sim.dist) + 1, true); snd.sfx.thud(); view.bump(0.9); view.burst('forms', sim.lane, sim.dist + 1, clock, [0x6b5138, 0x4a3828, 0x8a6b48]); navigator.vibrate?.(50); }
    else if (e.t === 'charged') { snd.sfx.charged(); if (!lesson) pop(`${CLASS[cls].verb} ready!`); if (!lesson && clock > quietUntil - 0.6) radio(`${touch ? 'DOUBLE TAP ANYWHERE' : 'PRESS E'} TO ${CLASS[cls].verb.toUpperCase()}!`, 1.6); }
    else if (e.t === 'special') { snd.sfx.special(e.cls); radio(CLASS[e.cls].shout, 1.8); if (e.cls === 'tactical') { view.ring('scan', clock); pop('AUTOPILOT ON!'); } else if (e.cls === 'assault') view.boost(clock); view.bump(0.3); navigator.vibrate?.(40); }
    else if (e.t === 'loaded') { snd.sfx.charged(); pop('EXPLOSIVE BULLET READY!'); navigator.vibrate?.(30); }
    else if (e.t === 'boom') { snd.sfx.boom(); view.boom(e.lane, clock); view.bump(1.1); tried('heavy'); pop(e.n ? `KABOOM! ${e.n} GONE!` : 'KABOOM! MISSED!'); navigator.vibrate?.([80, 30, 60]); }
    else if (e.t === 'step') { /* the diamond shows it */ }
    else if (e.t === 'jump2') { snd.sfx.jump2(); view.leap(clock); view.bump(0.25); pop('DOUBLE JUMP!'); tried('assault'); }
    else if (e.t === 'slam') { snd.sfx.slam(); view.ring('slam', clock); view.bump(e.n === 5 ? 1 : 0.55); view.burst('forms', sim.lane, sim.dist, clock, [0x46616b, 0x3d5660, 0xff8a00]); pop(e.n === 5 ? 'MEGA BONK!' : `BONK ${e.n}!`); navigator.vibrate?.(70); }
    else if (e.t === 'done' && sim.cls === 'tactical') { snd.sfx.power(); pop('YOUR TURN!'); if (!lesson) radio('YOUR TURN! STEER!', 1.4); navigator.vibrate?.([30, 40, 30]); }
    else if (e.t === 'done' && sim.cls === 'sniper') { snd.sfx.done(); pop('THEY CAN SEE YOU!'); navigator.vibrate?.(30); }
    else if (e.t === 'rescue') { snd.sfx.saved(); view.bump(0.7); pop(`SAVED BY YOUR ${CLASS[e.cls].verb}!`); navigator.vibrate?.([30, 30, 60]); }
    else if (e.t === 'kick') { snd.sfx.slam(); view.kick(clock); view.bump(0.9); view.burst('forms', sim.lane, sim.dist, clock, [0x46616b, 0x3d5660, 0xff8a00]); pop(e.n ? `BOOT! ${e.n} FLATTENED!` : 'BOOTS DOWN!'); navigator.vibrate?.(70); }
    else if (e.t === 'block') { snd.sfx.block(); view.guard(clock); tried('bulwark'); view.bump(0.5); pop('BLOCKED!'); }
    else if (e.t === 'saved') { snd.sfx.saved(); view.bump(0.6); pop('HALO SAVED YOU!'); }
    else if (e.t === 'strip') { ouch(); snd.sfx.strip(e.stage); view.strip(e.stage, sim.x, sim.y, clock); view.bump(0.9); layers(); pop(e.lost >= 5 ? `${LOST[e.stage - 1]} COMBO LOST!` : LOST[e.stage - 1]); radio(e.stage === 4 && Math.random() < 0.6 ? HUNT[hunter].doom : pick(OOPS[e.stage - 1]), 2); snd.say('oi', 0.15); navigator.vibrate?.(60); }
    else if (e.t === 'death') { onDeath(e.how); return; }
    else if (e.t === 'ready') { snd.sfx.ready(); }
    else { if (e.t === 'lane' && sim.cls === 'vanguard') { view.dash(clock, sim.x); if (trial && ++trial.steps >= 2) tried('vanguard'); } if (e.t !== 'plate') snd.sfx[e.t](); }
  }
  if (!lesson && !sim.steering && clock > quietUntil) { const o = sim.obstacles.find((q) => !met.has(q.kind) && q.z > sim.dist + 8 && q.z < sim.dist + sim.speed * 1.9); if (o) { met.add(o.kind); radio(sim.cls === 'assault' ? LOOK[o.kind].replace(/GO AROUND!|MOVE!/, 'DOUBLE JUMP!') : LOOK[o.kind], 1.7); } }
  if (!lesson && sim.danger > 0.45 && clock > closeAt && clock > quietUntil) { radio(pick(HUNT[hunter].taunts), 2.2, 'hunter'); closeAt = clock + 9; }
  if (sim.invasion && clock > tauntAt && clock > quietUntil) { radio(pick(RAID[sim.invasion].taunts), 2.6, sim.invasion); tauntAt = clock + 7; }
  if (sim.y <= 0 && !sim.slide && (stepAt += sim.speed / HZ) > 2.3) { stepAt = 0; snd.sfx.foot(); }
}

function frame(ms: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ms - last) / 1000 || 0); last = ms; if (paused) return; clock += dt; advance(dt);
}
/** A hit lands: the run holds still for a blink, and the edges of the screen go red. */
let still = 0;
function ouch() { still = 0.08; const o = $('ouch'); o.classList.remove('go'); void o.offsetWidth; o.classList.add('go'); }
function advance(dt: number) {
  if (mode === 'run') {
    if (lesson) { teach(lesson.showing); if (lesson.done) { graduate(); return; } }
    const held = Math.min(still, dt); still -= held; dt -= held;
    acc += sim.power.watch > 0 ? dt * SLOW : dt * (lesson?.rate ?? 1); while (acc >= 1 / HZ && mode === 'run') { acc -= 1 / HZ; tick(); }
  }
  if (mode === 'run') {
    snd.pump(sim.speed * (sim.power.watch > 0 ? SLOW : 1)); timers(); special(); tryOut(); combo(); ammo(); far(); snd.danger(sim.danger); view.play(sim, prev, acc * HZ, clock, dt);
    { const n = sim.score.toLocaleString(), el = $('score'); if (el.textContent !== n) { el.textContent = n; el.dataset.pad = '00000'.slice(String(sim.score).length); } ($('boss').querySelector('i') as HTMLElement).style.setProperty('--k', (0.12 + sim.danger * 0.88).toFixed(2)); } if (clock > quietUntil) $('radio').classList.remove('on');
  } else if (mode === 'dead') {
    const before = deadFor; deadFor += dt; scene(before); view.death(sim, how, deadFor, clock, dt);
  } else if (mode === 'intro') opening(dt); else view.title(clock, dt);
}

function setPaused(p: boolean) { if (mode !== 'run' || p === paused) return; paused = p; acc = 0; queue = []; snd.suspend(p); $('about').hidden = !!lesson; $('p-how').textContent = `Fill the diamond with loot, then ${touch ? 'tap it, or double tap anywhere' : 'press E'}. If you get hit first, it goes off by itself and saves you.`; $('quit').querySelector('small')!.textContent = lesson || !p ? '' : `Your ${sim.score.toLocaleString()} points won't count`; show(); }
/** Back to the menu in the middle of a run. Only a death writes a score down, so this one is gone: no best, no leaderboard. */
function quit() {
  if (mode !== 'run') return; paused = false; acc = 0; queue = []; log = []; fingers.clear(); snd.suspend(false); snd.hush(); snd.music(false); snd.mood(null); endLesson();
  for (const id of ['radio', 'alarm', 'raid', 'pop', 'ouch']) $(id).classList.remove('on', 'go'); menu(); timers(); special();
}
function act(a: Act) {
  if (lesson) { if (mode === 'run' && !paused && !lesson.act(a)) { const t = $('teach'); t.classList.remove('no'); void t.offsetWidth; t.classList.add('no'); } return; }
  if (mode === 'run' && !paused && queue.length < 3) queue.push(a);
}
/** A tap or Enter: start, resume, or run again. */
function go() { if (paused) setPaused(false); else if (mode === 'intro') { if (rolling > 0.15) hurry = 4; } else if (mode === 'title' || (mode === 'dead' && deadFor > 0.6)) { const film = mode === 'title' && !view.calm; if (store.get('learned')) start(film); else learn(film); } }

/** Seconds: Space shoots, so it does nothing for a while after he dies. Whoever was still shooting gets to see the scene. */
const MASH = 2;
const KEYS: Record<string, Act> = { ArrowLeft: Act.Left, ArrowRight: Act.Right, ArrowUp: Act.Jump, ArrowDown: Act.Slide, Space: Act.Fire, KeyE: Act.Special };
/** The same list on the title and the pause screen. Only where there is a keyboard. */
const HELP = [['← →', 'Move'], ['↑', 'Jump'], ['↓', 'Slide'], ['Space', 'Shoot'], ['E', 'Special'], ['P', 'Pause'], ['M', 'Sound']];
if (!touch) $('again2').textContent = 'Press Enter to run again';
for (const list of document.querySelectorAll<HTMLElement>('.keylist')) {
  list.hidden = touch;
  for (const [keys, what] of HELP) { const item = document.createElement('span'); for (const k of keys.split(' ')) { const key = document.createElement('kbd'); key.textContent = k; if (/[←-↓]/.test(k)) key.className = 'arrow'; item.append(key); } item.append(what); list.append(item); }
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!$('board').hidden) { if (e.code === 'Escape') closeBoard(); return; }
  if ((e.target as HTMLElement).tagName === 'INPUT') return; // typing a name, not playing
  if (e.code === 'Escape' || e.code === 'KeyP') { setPaused(!paused); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if ((e.target as HTMLElement).tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
  if (e.code in KEYS) { e.preventDefault(); if (e.repeat) return; if (mode === 'run' && !paused) act(KEYS[e.code]); else if (mode === 'title' && (KEYS[e.code] === Act.Left || KEYS[e.code] === Act.Right)) choose(KEYS[e.code] === Act.Left ? -1 : 1); else if (e.code === 'Space' && (mode !== 'dead' || deadFor > MASH)) go(); }
  else if (e.code === 'Enter' && !e.repeat) go();
});
// Swipes count as soon as the finger has moved far enough, wherever it started. A short flick counts when it lifts. Only a touch that stayed put is a tap: squirt.
const SWIPE = 22, FLICK = 10;
/** When the last tap was: a second one right after it, anywhere, uses the special if that is ready. A single tap on the diamond does too. */
let tapped = -9999;
/** Every finger on the glass, so that a resting thumb never swallows the other one's swipe. */
const fingers = new Map<number, { x: number; y: number; used: boolean; dial: boolean }>();
/** Touching these never steers, shoots or starts a run. */
const OFF = 'button, #board, #glory';
const swipe = (dx: number, dy: number) => { tapped = -9999; act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? Act.Left : Act.Right) : dy < 0 ? Act.Jump : Act.Slide); };
addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest(OFF)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, used: mode !== 'run' || paused, dial: !!(e.target as HTMLElement).closest('#special') }); });
addEventListener('pointermove', (e) => {
  const from = fingers.get(e.pointerId); if (!from || from.used) return;
  const dx = e.clientX - from.x, dy = e.clientY - from.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
  from.used = true; swipe(dx, dy);
});
addEventListener('pointerup', (e) => {
  const from = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (!from || (e.target as HTMLElement).closest(OFF)) return;
  const dx = e.clientX - from.x, dy = e.clientY - from.y;
  if (mode === 'title') { if (Math.abs(dx) > 40) choose(dx < 0 ? 1 : -1); }
  else if (from.used) { if (mode !== 'dead' || reported || Math.hypot(dx, dy) < SWIPE) go(); }
  else if (Math.max(Math.abs(dx), Math.abs(dy)) >= FLICK) swipe(dx, dy);
  else { const quick = e.timeStamp - tapped < 340; tapped = quick || (from.dial && sim.charged) ? -9999 : e.timeStamp; act(sim.charged && (quick || from.dial) ? Act.Special : Act.Fire); }
});
addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); });
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
addEventListener('blur', () => setPaused(true));
addEventListener('resize', () => { view.resize(); lineup(); }); new ResizeObserver(lineup).observe($('line'));

function toggleMute() { muted = !muted; store.set('muted', muted ? 1 : 0); snd.setMuted(muted); label(); }
function label() { $('mute').textContent = muted ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', String(!muted)); }
$('mute').addEventListener('click', () => { toggleMute(); $('mute').blur(); });
$('pause').addEventListener('click', () => { setPaused(!paused); $('pause').blur(); });
for (const id of ['play', 'again', 'resume']) $(id).addEventListener('click', go);
for (const b of document.querySelectorAll('.learn')) b.addEventListener('click', () => learn());
$('change').addEventListener('click', menu); $('quit').addEventListener('click', () => { quit(); $('quit').blur(); });
$('skip').addEventListener('click', graduate);

for (const el of document.querySelectorAll('[data-name]')) el.textContent = NAME;
document.title = NAME; $('scream').textContent = UP.replace(/U(?=[^U]*$)/, 'UUUU') + '!';
draw(); showClass();
label(); show();
await ready().catch(() => {}); document.body.classList.remove('busy'); // the scans are in, or never will be
if (new URLSearchParams(location.search).has('test')) Object.assign(window, { game: { advance: (s: number) => { clock += s; advance(s); }, start, learn, act, view, choose, menu, get lesson() { return lesson; }, get sim() { return sim; }, get mode() { return mode; }, get deadFor() { return deadFor; }, get hunter() { return hunter; }, hunt: (h: Hunter) => { hunter = h; waiting = true; view.hunt(h); showClass(); }, kill: (d: Death) => { sim.dead = d; onDeath(d); } } });
else requestAnimationFrame(frame);
