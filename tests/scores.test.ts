// The score service, with a pretend GitHub: real runs count, made-up ones don't, and two at once both land.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Act, RULES, Sim, type Class, type Input } from '../src/sim.ts';
import { cleanName } from '../src/names.ts';

let file: { content: string; sha: string } | null = null, hasBranch = false, writes = 0; const seen: string[] = [];
globalThis.fetch = (async (url: string, init: RequestInit) => {
  const to = String(url), say = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status }); assert.ok(to.startsWith('https://api.github.com/repos/me/game/')); assert.equal((init.headers as Record<string, string>).authorization, 'Bearer secret'); seen.push(`${init.method} ${to.slice(37)}`);
  if (to.endsWith('git/ref/heads/main')) return say({ object: { sha: 'm' } }); if (to.endsWith('git/refs')) { hasBranch = true; return say({}, 201); }
  if (init.method === 'GET') return file ? say(file) : say({}, 404);
  const b = JSON.parse(init.body as string); assert.equal(b.branch, 'scores'); if (!hasBranch) return say({}, 404); if ((b.sha ?? '') !== (file?.sha ?? '')) return say({}, 409); file = { content: b.content, sha: 's' + ++writes }; return say({});
}) as typeof fetch;
process.env.SCORES_TOKEN = 'secret'; process.env.SCORES_REPO = 'me/game';
const { GET, POST } = await import('../api/scores.js' as string) as { GET(): Promise<Response>; POST(r: Request): Promise<Response> };

/** Someone who plays by mashing. */
function play(seed: number, cls: Class, rules = RULES) { const s = new Sim(seed, cls, rules), log: Input[] = []; let r = seed; while (!s.dead && s.tick < 60 * 600) { r = (r * 16807) % 2147483647; const act = s.charged ? Act.Special : r % 23 < 5 ? ([Act.Left, Act.Right, Act.Jump, Act.Slide, Act.Fire] as const)[r % 5] : null; if (act !== null) log.push({ tick: s.tick, act }); s.step(act === null ? [] : [act]); } return { cls, seed, rules, ticks: s.tick, log: log.flatMap((i) => [i.tick, i.act]), score: s.score }; }
const send = async (b: unknown) => { const r = await POST(new Request('http://x/api/scores', { method: 'POST', body: JSON.stringify(b) })); return { status: r.status, body: await r.json() as { board: Record<Class, { key: string; name: string; score: number }[]>; error?: string } }; };
const A = 'a'.repeat(36), B = 'b'.repeat(36), one = play(11, 'tactical'), two = play(12, 'tactical'), three = play(13, 'heavy');

let r = await send({ id: A, name: ' Danny ', ...one, score: 999999 }); assert.equal(r.status, 200, r.body.error); assert.deepEqual(r.body.board.tactical.map((p) => [p.name, p.score]), [['Danny', one.score]], 'the score is worked out, not believed');
const [x, y] = await Promise.all([send({ id: B, name: 'Bob', ...two }), send({ id: A, name: 'Danny', ...three })]); assert.equal(x.status, 200); assert.equal(y.status, 200);
let now = (await (await GET()).json() as typeof r.body).board; assert.equal(now.tactical.length, 2); assert.equal(now.heavy.length, 1); assert.ok(now.tactical[0].score >= now.tactical[1].score); assert.ok(!JSON.stringify(now).includes(A), 'ids stay secret');
// A page from before the rules changed says nothing about them, and its run still counts for what it showed.
const longest = (rules: number) => Array.from({ length: 80 }, (_, i) => play(500 + i, 'vanguard', rules)).sort((p, q) => q.score - p.score)[0], C = 'c'.repeat(36), early = longest(1), late = longest(2);
r = await send({ id: C, name: 'Old', ...early, rules: undefined }); assert.equal(r.body.board.vanguard[0].score, early.score); r = await send({ id: C.replace(/c/g, 'd'), name: 'New', ...late }); assert.ok(r.body.board.vanguard.some((p) => p.score === late.score)); assert.equal((await send({ id: C, name: 'Old', ...late, rules: 9 })).status, 400);
const before = writes; await send({ id: A, name: 'Danny', ...one }); assert.equal(writes, before, 'nothing new, nothing written');
r = await send({ id: A, name: 'Dan the Man' }); assert.equal(r.body.board.heavy[0].name, 'Dan the Man');
for (const bad of [{ id: A, name: 'x', ...one, ticks: 5 }, { id: A, name: 'x', ...one, seed: -1 }, { id: A, name: 'x', ...one, cls: 'boss' }, { id: A, name: 'x', ...one, log: [5, 1, 2, 1] }, { id: A, name: '<>', ...one }, { id: 'me', name: 'x', ...one }]) assert.equal((await send(bad)).status, 400);
delete process.env.SCORES_TOKEN; assert.equal((await GET()).status, 503);

assert.equal(cleanName('  Sgt.   Bacon!! '), 'Sgt. Bacon!!'); assert.equal(cleanName('<b>hi</b>'), 'bhib'); assert.equal(cleanName('สเปซมารัน'), 'สเปซมารัน'); assert.equal(cleanName('H1tler'), ''); assert.equal(cleanName('...'), ''); assert.equal([...cleanName('x'.repeat(40))].length, 14);
assert.ok(!readFileSync('dist/index.html', 'utf8').includes('SCORES_TOKEN'), 'the page knows nothing about the key'); console.log('scores ok:', writes, 'writes');
