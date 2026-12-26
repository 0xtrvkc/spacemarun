// Opens the game with the sculpting hook on, builds every model once, and writes their plain parts to a file.
// node tools/capture.mjs dist/index.html parts.json
import { chromium } from 'playwright-core'; import { writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const [, , page = 'dist/index.html', out = '/tmp/parts.json'] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 64, height: 64 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); await p.addInitScript(() => { globalThis.forge = new Map(); }); await p.goto('file://' + resolve(page) + '?test=1'); await p.waitForFunction(() => globalThis.game?.view);
await p.evaluate(() => { const v = game.view; v.gl.render = () => {}; v.gl.compile = () => {}; for (const c of ['tactical', 'assault', 'bulwark', 'vanguard', 'heavy', 'sniper', 'techmarine']) v.dress(c); while (v.construct()); });
const all = await p.evaluate(() => JSON.stringify([...globalThis.forge])); writeFileSync(out, all); const m = JSON.parse(all); let tris = 0, parts = 0; for (const [, q] of m) for (const x of q) { parts++; tris += (x.index ? x.index.length : x.pos.length / 3) / 3; } console.log(m.length, 'models', parts, 'parts', Math.round(tris), 'triangles'); await b.close();
