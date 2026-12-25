// The leaderboard, without the screen for it. Scores can live in three places, and the game uses the best
// one it can reach: the service next to the public site (server/scores.ts, which keeps them in the GitHub
// repo), the storage of the Claude page it is being tried out on, or just this device.
import { CLASSES, type Class, type Input } from './sim';
import { cleanName } from './names';

/** key tells two players with the same name apart. */
export interface Row { key: string; name: string; cls: Class; score: number; me: boolean }
export type Board = Record<Class, Row[]>;
/** A finished run, with everything needed to play it again and see that the score is real. */
export interface Run { cls: Class; score: number; seed: number; ticks: number; log: Input[]; /** The version of the rules it was played by. Runs saved before there was one have none. */ rules?: number }
interface Home { where: string; load(): Promise<Board>; send(run: Run, name: string): Promise<void>; rename(name: string): Promise<void> }

const KEY = 'spacemarun.', text = { get(k: string) { try { return localStorage.getItem(KEY + k) ?? ''; } catch { return ''; } }, set(k: string, v: string) { try { localStorage.setItem(KEY + k, v); } catch { /* private window */ } } };
const empty = () => Object.fromEntries(CLASSES.map((c) => [c, [] as Row[]])) as Board;
const best = (c: Class) => Math.max(Number(text.get('best.' + c)) || 0, c === 'tactical' ? Number(text.get('best')) || 0 : 0);
const sorted = (b: Board) => { for (const c of CLASSES) b[c].sort((x, y) => y.score - x.score); return b; };

/** Only this browser: a board of one. */
const device: Home = {
  where: 'Saved on this device only.',
  async load() { const b = empty(); for (const c of CLASSES) if (best(c)) b[c].push({ key: 'me', name: playerName() || 'You', cls: c, score: best(c), me: true }); return b; },
  async send() { /* the game has already written the best score down */ }, async rename() { /* same */ },
};

/** The Claude page: one document for each player, which nobody else but the page's owner can change. */
interface Doc { get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>; set(d: Record<string, unknown>): Promise<void> }
interface Store { collection(p: string): { limit(n: number): { get(): Promise<{ docs: { id: string; data(): Record<string, unknown> | undefined }[] }> }; doc(id: string): Doc } }
interface Host { use(n: 'db'): Promise<Store | null>; use(n: 'user'): Promise<{ id(): Promise<string | null> } | null> }
async function page(host: Host): Promise<Home | null> {
  const [db, user] = await Promise.all([host.use('db'), host.use('user')]), id = await user?.id(); if (!db || !id) return null;
  const all = db.collection('scores'), mine = all.doc(id), points = (v: unknown) => (typeof v === 'number' && v > 0 && Number.isFinite(v) ? Math.floor(v) : 0);
  const write = async (name: string, run?: Run) => {
    const s = await mine.get(), old = (s.exists && s.data()) || {}, next: Record<string, unknown> = { name }; for (const c of CLASSES) next[c] = Math.max(points(old[c]), best(c), run?.cls === c ? run.score : 0);
    if (old.name !== name || CLASSES.some((c) => old[c] !== next[c])) await mine.set(next);
  };
  return {
    where: 'Saved with this page. Everyone who can open it sees the board.', send: (run, name) => write(name, run), rename: (name) => write(name),
    async load() { const b = empty(); for (const d of (await all.limit(1000).get()).docs) { const v = d.data(); if (v) for (const c of CLASSES) if (points(v[c])) b[c].push({ key: d.id, name: cleanName(v.name) || 'Nameless', cls: c, score: points(v[c]), me: d.id === id }); } return sorted(b); },
  };
}

/** The public site. The service plays each run again before it believes the score. */
const API = '/api/scores';
async function site(): Promise<Home | null> {
  if (!/^https?:$/.test(location.protocol) || !crypto.subtle) return null;
  let id = text.get('id'); if (!id) text.set('id', (id = crypto.randomUUID()));
  const me = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)))].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
  type Told = Partial<Record<Class, { key: string; name: string; score: number }[]>>; let latest: Told | null = null;
  const ask = async (body?: unknown) => { const r = await fetch(API, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined); if (!r.ok) throw new Error(String(r.status)); latest = ((await r.json()) as { board: Told }).board; };
  try { await ask(); } catch { return null; }
  return {
    where: 'One board for everyone. Every score is checked.',
    async load() { if (!latest) await ask(); const b = empty(); for (const c of CLASSES) for (const p of latest![c] ?? []) b[c].push({ key: p.key, name: cleanName(p.name) || 'Nameless', cls: c, score: p.score, me: p.key === me }); latest = null; return sorted(b); },
    async send(run, name) { await ask({ id, name, cls: run.cls, seed: run.seed, ticks: run.ticks, rules: run.rules, log: run.log.flatMap((i) => [i.tick, i.act]) }); }, async rename(name) { await ask({ id, name }); },
  };
}

let home: Promise<Home> | null = null;
const late = <X,>(p: Promise<X>, ms: number, instead: X) => Promise.race([p.catch(() => instead), new Promise<X>((r) => setTimeout(() => r(instead), ms))]);
/** Finds out where the scores live. Asks again next time if all it got was this device. */
function find(): Promise<Home> {
  return (home ??= (async () => { const host = (window as { claude?: Host }).claude, h = await late(host ? page(host) : site(), 9000, null); if (!h) home = null; return h ?? device; })());
}

export const playerName = () => cleanName(text.get('name'));
/** Runs that beat his best but haven't reached the board, because there was no name yet or no connection. */
const waiting = (): Partial<Record<Class, Run>> => { try { return JSON.parse(text.get('unsent') || '{}'); } catch { return {}; } };
let line: Promise<unknown> = Promise.resolve();
/** Sends whatever is waiting, one at a time. */
function flush() {
  return (line = line.then(async () => {
    const name = playerName(), runs = waiting(); if (!name || !Object.keys(runs).length) return; const h = await find(); if (h === device) return;
    for (const c of CLASSES) { const run = runs[c]; if (!run) continue; try { await h.send(run, name); } catch (e) { if (!/^4/.test((e as Error).message)) return; /* turned down for good: don't ask again */ } const left = waiting(); if (left[c]?.score === run.score) { delete left[c]; text.set('unsent', JSON.stringify(left)); } }
  }).catch(() => {}));
}
/** A new best. */
export function submit(run: Run) { text.set('unsent', JSON.stringify({ ...waiting(), [run.cls]: run })); return flush(); }
/** Gives him a name. False if it can't be used. */
export async function setName(raw: string) {
  const name = cleanName(raw); if (!name) return false; const old = playerName(); text.set('name', name);
  await flush(); if (old !== name) { const h = await find(); await h.rename(name).catch(() => {}); } return true;
}
export async function board(): Promise<{ rows: Board; where: string }> {
  await late(flush(), 6000, null); const h = await find();
  try { return { rows: await h.load(), where: h.where }; } catch { return { rows: await device.load(), where: "Can't reach the board right now. This is only you." }; }
}
/** Everyone once, with the class they did best in. */
export const overall = (b: Board): Row[] => {
  const top = new Map<string, Row>(); for (const c of CLASSES) for (const r of b[c]) { const old = top.get(r.key); if (!old || r.score > old.score) top.set(r.key, r); } return [...top.values()].sort((x, y) => y.score - x.score);
};
