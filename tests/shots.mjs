import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const [,, out, only, ...want] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sizes = { wide: { width: 1280, height: 720 }, phone: { width: 390, height: 844 } };
for (const [name, viewport] of Object.entries(sizes)) {
  if (only && only !== name) continue;
  const p = await b.newPage({ viewport }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  await p.goto(pathToFileURL('dist/index.html').href + '?test=1'); await p.waitForFunction(() => !document.body.classList.contains('busy')); await p.evaluate(() => document.fonts.ready);
  const go = (s) => p.evaluate((s) => { for (let i = 0; i < Math.round(s * 30); i++) game.advance(1 / 30); }, s);
  const snap = async (n) => { if (!want.length || want.includes(n)) await p.screenshot({ path: `${out}/${name}-${n}.jpg`, type: 'jpeg', quality: 80 }); };
  p.setDefaultTimeout(90000); await p.evaluate(() => { const v = game.view, draw = v.gl.render.bind(v.gl); v.gl.render = () => {}; window.paint = () => draw(v.scene, v.cam); });
  { const shot = p.screenshot.bind(p); p.screenshot = async (o) => { await p.evaluate(() => paint()); return shot(o); }; } // only draws the frames that get looked at
  await p.evaluate(() => { window.naked = () => { game.sim.stage = 4; game.view.strip(4, 0, 0, -9); }; });
  await go(0.5); await snap('title');
  // Turntable: front, side, back.
  for (const [n, x, z] of [['front', 1.1, -3.2], ['side', 3.4, 0.2], ['back', -1.2, 3.2]]) if (want.includes(n)) { await p.evaluate(([x, z]) => { const v = game.view; v.worm.visible = false; v.cam.position.set(x, 1.7, z); v.cam.lookAt(0, 0.95, 0); }, [x, z]); await p.evaluate(() => { document.getElementById('title').style.opacity = 0; }); await p.screenshot({ path: `${out}/${name}-${n}.jpg`, type: 'jpeg', quality: 85 }); }
  await p.evaluate(() => { document.getElementById('title').style.opacity = 1; });
  // Keep him alive with the safe lane so the middle of a run can be seen.
  const steer = (secs, stop) => p.evaluate(([secs, stop]) => { for (let i = 0; i < secs * 60; i++) { const s = game.sim; const r = s.rows.find((r) => r.z + 0.95 > s.dist); if (r && s.lane !== r.safe) game.act(r.safe < s.lane ? 0 : 1); const o = r && s.obstacles.find((q) => q.z === r.z && q.lane === r.safe); if (o && !o.done && s.y <= 0) { const t = (o.z - 0.4 - s.dist) / s.speed; if (['forms', 'snot', 'buggy', 'biter', 'boy', 'fence', 'swarm', 'eggs'].includes(o.kind) && t < 0.2) game.act(2); if (['gate', 'chain', 'wrecker', 'disc', 'tail'].includes(o.kind) && t < 0.2 && s.slide < 8) game.act(3); } game.advance(1 / 60); if (stop && s.y > 1 && s.dist > 60) break; } }, [secs, stop]);
  await p.evaluate(() => { game.start(); }); await steer(9, false); await snap('run');
  console.log(name, 'calls', await p.evaluate(() => paint() || [game.view.gl.info.render.calls, game.view.gl.info.render.triangles, Math.round(game.sim.dist), game.mode]));
  // Every stage of undress: running, jumping, ducking.
  if (want.includes('stages')) for (let stage = 0; stage <= 4; stage++) for (const pose of ['run', 'jump', 'duck']) {
    await p.evaluate(([stage, pose]) => { game.start(); const clear = () => { game.sim.obstacles.length = 0; game.sim.gap = 14 - 1.6 * stage; }; const go = (n) => { for (let i = 0; i < n; i++) { clear(); game.advance(1 / 60); } }; go(20); if (stage) { game.sim.stage = stage; game.view.strip(stage, 0, 0, -9); } go(40); if (pose !== 'run') game.act(pose === 'jump' ? 2 : 3); go(pose === 'run' ? 3 : 15); document.getElementById('radio').classList.remove('on'); }, [stage, pose]);
    await p.screenshot({ path: `${out}/${name}-s${stage}-${pose}.jpg`, type: 'jpeg', quality: 80, clip: name === 'wide' ? { x: 440, y: 270, width: 400, height: 400 } : { x: 20, y: 380, width: 350, height: 350 } });
  }
  if (want.includes('hits')) { await p.evaluate(() => game.start()); for (let n = 1; n <= 4; n++) { await p.evaluate((n) => { const s = game.sim; for (let i = 0; i < 400 && s.stage < n; i++) { if (!s.obstacles.some((o) => o.id === 9000 + n)) s.obstacles = [{ id: 9000 + n, kind: ['forms', 'vending', 'gate', 'snot'][n - 1], lane: 1, z: s.dist + 25, hit: false, done: false, broken: false, minY: 99, touched: false }]; else s.obstacles = s.obstacles.filter((o) => o.id >= 9000); game.advance(1 / 60); } for (let i = 0; i < 14; i++) game.advance(1 / 60); }, n); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${name}-hit${n}.jpg`, type: 'jpeg', quality: 80 }); } }
  // Each obstacle, a little way off and up close.
  if (want.includes('things')) for (const kind of ['forms', 'vending', 'snot', 'gate', 'buggy', 'pod', 'biter', 'grandad', 'chain', 'junior', 'boy', 'wrecker', 'bucket', 'elf', 'fence', 'disc', 'portal', 'swarm', 'eggs', 'tail'].filter((k) => !want.some((w) => w.startsWith('k:')) || want.includes('k:' + k))) for (const at of [17, 5]) {
    await p.evaluate(([kind, at]) => { game.start(); game.advance(0.05); const s = game.sim, z = 40; for (let i = 0; i < 400; i++) { s.obstacles = [{ id: 7, kind, lane: 1, z, hit: false, done: false, broken: false, minY: 99, touched: false }]; s.lootList = []; s.lane = 0; if (z - s.dist < at) break; game.advance(1 / 60); } }, [kind, at]);
    await p.screenshot({ path: `${out}/${name}-t-${kind}-${at}.jpg`, type: 'jpeg', quality: 82, clip: name === 'wide' ? { x: 440, y: at === 5 ? 60 : 60, width: 560, height: 560 } : { x: 20, y: 220, width: 370, height: 370 } });
  }
  // Each invasion, mid-flow. n picks which one.
  for (const [n, who] of ['orcs', 'elves', 'bugs'].entries()) if (want.includes(who)) {
    const jumpTo = (z) => p.evaluate((z) => { game.start(); const s = game.sim; s.obstacles.length = s.lootList.length = s.rows.length = s.pickups.length = 0; s.dist = z; s.nextZ = z + 26; s.nextPower = 1e9; document.querySelectorAll('#radio').forEach((r) => r.classList.remove('on')); }, z);
    await jumpTo(215 + n * 520); await go(0.6); await p.evaluate(() => document.getElementById('alarm').getAnimations().forEach((a) => { a.pause(); a.currentTime = 700; })); await p.screenshot({ path: `${out}/${name}-${who}-0.jpg`, type: 'jpeg', quality: 82 });
    await p.evaluate(() => document.getElementById('alarm').classList.remove('go')); await steer(4, false); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/${name}-${who}-1.jpg`, type: 'jpeg', quality: 82 });
    await steer(1.4, false); await p.evaluate(() => { const s = game.sim, o = s.obstacles.find((q) => ['boy', 'elf', 'swarm', 'biter'].includes(q.kind) && q.z > s.dist + 8); if (o) { s.lane = o.lane; s.x = (o.lane - 1) * 2.2; s.obstacles = s.obstacles.filter((q) => q === o || q.z > o.z || q.lane !== o.lane); while (o.z - s.dist > 11) game.advance(1 / 60); } game.act(4); for (let i = 0; i < 5; i++) game.advance(1 / 60); }); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${name}-${who}-2.jpg`, type: 'jpeg', quality: 82 });
  }
  // Each power-up: waiting to be picked up, then in use.
  if (want.includes('powers')) for (const what of ['beer', 'toaster', 'halo', 'magnet', 'watch']) {
    await p.evaluate((what) => { game.start(); game.advance(0.05); const s = game.sim; s.obstacles = s.obstacles.filter((o) => o.z > 60); s.lootList = s.lootList.filter((o) => o.z > 60); s.pickups = [{ id: 5, lane: 1, z: 10, what, taken: false }]; for (let i = 0; i < 12; i++) game.advance(1 / 60); }, what); await p.screenshot({ path: `${out}/${name}-p-${what}-1.jpg`, type: 'jpeg', quality: 80 });
    await p.evaluate(() => { for (let i = 0; i < 95; i++) { game.sim.obstacles = game.sim.obstacles.filter((o) => o.z > game.sim.dist + 12); game.advance(1 / 60); } }); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}-p-${what}-2.jpg`, type: 'jpeg', quality: 80 });
  }
  if (want.includes('loot')) { await p.evaluate(() => { game.start(); game.advance(0.05); const s = game.sim; s.obstacles = s.obstacles.filter((o) => o.z > 60); s.pickups = []; s.combo = 24; s.lootList = ['tooth', 'ration', 'coffee', 'seal', 'blueprint', 'tooth'].map((what, i) => ({ what, id: 100 + i, lane: i % 3, z: 7 + Math.floor(i / 3) * 3, taken: false, high: false })); s.lootList.push({ what: 'seal', id: 120, lane: 1, z: 1.5, taken: false, high: false }); for (let i = 0; i < 9; i++) game.advance(1 / 60); }); await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${name}-loot.jpg`, type: 'jpeg', quality: 85 }); }
  if (want.includes('slide')) { await p.evaluate(() => { game.start(); let n = 0; for (;;) { const s = game.sim, o = s.obstacles.find((q) => q.kind === 'gate' && q.z > s.dist); if (o) { s.obstacles = s.obstacles.filter((q) => q.lane === o.lane && q.z >= o.z); s.lane = o.lane; s.x = (o.lane - 1) * 2.2; if (o.z - s.dist < 4) break; } game.advance(1 / 60); if (n++ > 2000) break; } game.act(3); for (let i = 0; i < 60; i++) { game.advance(1 / 60); const s = game.sim, o = s.obstacles.find((q) => q.kind === 'gate'); if (o && o.z - s.dist < 0.4) break; } }); await snap('slide'); }
  await p.evaluate(() => { game.sim.gap = 3.5; }); await steer(0.35, false); await snap('danger');
  await p.evaluate(() => { naked(); game.kill('gulp'); }); await go(0.27); await snap('gulp'); await go(1.2); await p.waitForTimeout(1900); await snap('report');
  await p.evaluate(() => { game.start(); }); await steer(3, false);
  await p.evaluate(() => { const s = game.sim; const o = s.obstacles.find((q) => q.kind === 'vending' && q.z > s.dist + 1); s.obstacles = s.obstacles.filter((q) => q === o || q.z > o.z); s.dist = o.z - 0.85; s.lane = o.lane; s.x = (o.lane - 1) * 2.2; naked(); game.kill('vending'); });
  await go(0.5); await snap('vend1'); await go(0.45); await snap('vend2');
  await p.evaluate(() => { game.start(); }); await steer(3, false); await p.evaluate(() => { game.sim.obstacles = game.sim.obstacles.filter((q) => q.z > game.sim.dist + 8); naked(); game.kill('slip'); }); await go(0.7); await snap('ban1'); await go(0.4); await snap('ban2');
  await p.close();
}
await b.close();
