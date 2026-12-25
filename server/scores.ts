// The score service for the public site. It runs on the server, never in the page: it holds the key that may
// write to the repo. Scores live in one file, scores.json, on a branch of their own called "scores", so the
// history of the game and the history of the board stay apart. `npm run build` turns this into api/scores.js.
//
// It needs one secret, SCORES_TOKEN: a GitHub token that can write the contents of this one repo.
import { CLASSES, RULES, replay, type Act, type Class, type Input } from '../src/sim.ts';
import { cleanName } from '../src/names.ts';

type Player = { name: string; best: Partial<Record<Class, number>>; at: string };
type File = { players: Record<string, Player> };
const KEEP = 100, BRANCH = 'scores', PATH = 'scores.json', LONG = 60 * 60 * 45, env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const json = (body: unknown, status = 200, hold = 0) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': hold ? `public, s-maxage=${hold}, stale-while-revalidate=60` : 'no-store' } });
class No extends Error { status: number; constructor(status: number, why: string) { super(why); this.status = status; } }

async function github(path: string, init: { method?: string; body?: unknown } = {}) {
  const repo = env.SCORES_REPO ?? `${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}`; if (!env.SCORES_TOKEN) throw new No(503, 'SCORES_TOKEN is not set');
  return fetch(`https://api.github.com/repos/${repo}/${path}`, { method: init.method ?? 'GET', headers: { authorization: `Bearer ${env.SCORES_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'score-service' }, body: init.body ? JSON.stringify(init.body) : undefined });
}
async function read(): Promise<{ file: File; sha?: string }> {
  const r = await github(`contents/${PATH}?ref=${BRANCH}`); if (r.status === 404) return { file: { players: {} } }; if (!r.ok) throw new No(502, `GitHub said ${r.status}`);
  const f = (await r.json()) as { content: string; sha: string }; return { file: JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\s/g, '')), (c) => c.charCodeAt(0)))) as File, sha: f.sha };
}
async function branch() {
  const main = await github('git/ref/heads/main'); if (!main.ok) throw new No(502, 'no main branch'); const { object } = (await main.json()) as { object: { sha: string } };
  const r = await github('git/refs', { method: 'POST', body: { ref: `refs/heads/${BRANCH}`, sha: object.sha } }); if (!r.ok && r.status !== 422) throw new No(502, `GitHub said ${r.status}`);
}
/** Nobody below the last place shown is kept, so the file never grows without end. */
function trim(f: File) {
  for (const c of CLASSES) { const cut = Object.values(f.players).map((p) => p.best[c] ?? 0).sort((a, b) => b - a)[KEEP] ?? 0; for (const p of Object.values(f.players)) if (cut && (p.best[c] ?? 0) <= cut) delete p.best[c]; }
  for (const [k, p] of Object.entries(f.players)) if (!Object.keys(p.best).length) delete f.players[k];
}
/** Changes the file, and tries again if somebody else got there first. `edit` says whether anything changed. */
async function change(edit: (f: File) => string | null): Promise<File> {
  for (let go = 0; go < 6; go++) {
    const { file, sha } = await read(), before = JSON.stringify(file), what = edit(file); trim(file); if (!what || JSON.stringify(file) === before) return file;
    const text = JSON.stringify(file, null, 1), content = btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(''));
    const r = await github(`contents/${PATH}`, { method: 'PUT', body: { message: `${what} [skip ci]`, content, branch: BRANCH, sha } }); if (r.ok) return file;
    if (r.status === 404 && !sha) await branch(); else if (r.status !== 409 && r.status !== 422) throw new No(502, `GitHub said ${r.status}`); await new Promise((d) => setTimeout(d, 120 + Math.random() * 400 * (go + 1)));
  }
  throw new No(503, 'busy');
}
const shown = (f: File) => ({ board: Object.fromEntries(CLASSES.map((c) => [c, Object.entries(f.players).filter(([, p]) => p.best[c]).map(([key, p]) => ({ key, name: p.name, score: p.best[c]! })).sort((a, b) => b.score - a.score).slice(0, KEEP)])) });

const fail400 = (): never => { throw new No(400, 'not a run'); };
/** Plays the run again with the game's own rules, or the older ones if it was played before they changed. The score is whatever that gives, not what the page claims. */
export function check(b: { cls?: unknown; seed?: unknown; ticks?: unknown; log?: unknown; rules?: unknown }): { cls: Class; score: number } {
  const cls = b.cls as Class, whole = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
  if (!CLASSES.includes(cls) || !whole(b.seed, 2 ** 32 - 1) || !whole(b.ticks, LONG) || !Array.isArray(b.log) || b.log.length > 60000 || b.log.length % 2) throw new No(400, 'not a run');
  const log: Input[] = []; for (let i = 0, last = 0; i < b.log.length; i += 2) { const tick: unknown = b.log[i], act: unknown = b.log[i + 1]; if (!whole(tick, LONG) || !whole(act, 5) || tick < last) throw new No(400, 'not a run'); last = tick; log.push({ tick, act: act as Act }); }
  const s = replay(b.seed, log, b.ticks, cls, b.rules === undefined ? 1 : whole(b.rules, RULES) && b.rules > 0 ? b.rules : fail400()); if (!s.dead) throw new No(400, 'that run never ended'); return { cls, score: s.score };
}

export async function GET() { try { return json(shown((await read()).file), 200, 15); } catch (e) { return fail(e); } }
export async function POST(request: Request) {
  try {
    const raw = await request.text(); if (raw.length > 600000) throw new No(413, 'too long'); let b: Record<string, unknown>; try { b = JSON.parse(raw) as Record<string, unknown>; } catch { throw new No(400, 'not JSON'); }
    const name = cleanName(b?.name); if (!name) throw new No(400, 'name'); if (typeof b.id !== 'string' || b.id.length < 30 || b.id.length > 60) throw new No(400, 'id');
    // The board shows a fingerprint of the player's id, never the id itself, so nobody can write over anybody else.
    const key = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(b.id))).slice(0, 8), (x) => x.toString(16).padStart(2, '0')).join(''), run = b.cls === undefined ? null : check(b);
    return json(shown(await change((f) => {
      const old = f.players[key]; if (!run) { if (!old || old.name === name) return null; old.name = name; return 'A new name'; }
      if (old && (old.best[run.cls] ?? 0) >= run.score && old.name === name) return null;
      const p = (f.players[key] = old ?? { name, best: {}, at: '' }); p.name = name; p.best[run.cls] = Math.max(p.best[run.cls] ?? 0, run.score); p.at = new Date().toISOString().slice(0, 10); return `${run.cls}: ${run.score}`;
    })));
  } catch (e) { return fail(e); }
}
function fail(e: unknown) { if (e instanceof No) return json({ error: e.message }, e.status); console.error(e); return json({ error: 'broken' }, 500); }
