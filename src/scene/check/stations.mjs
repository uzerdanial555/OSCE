// Proves that every tool, target, gesture, pose, view and act the stations ask for can really be done with a pointer.
// Usage: node src/scene/check/stations.mjs [station[:character[:case number]] ...] [--sizes]   (default: all 15, regular). Reads the steps from src/content.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const args = process.argv.slice(2), sizes = args.includes('--sizes'); let runs = args.filter((a) => !a.startsWith('--'));
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const { STATIONS } = await server.ssrLoadModule('/src/content/index.ts'); if (!runs.length) runs = STATIONS.map((s) => s.id);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const L = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]); let bad = 0, done = 0, notes = 0;
const DOWN = 380, FIELDS = ['fieldUR', 'fieldUL', 'fieldLL', 'fieldLR'];
for (const run of runs) for (const [name, W, H] of [['390x844', 390, 844], ['1440x900', 1440, 900]]) {
  const [id, who = 'regular', nth = '0'] = run.split(':'), st = STATIONS.find((s) => s.id === id), page = await browser.newPage({ viewport: { width: W, height: H } }), fail = (m) => { bad++; console.log('FAIL', run, name, m); }; page.on('pageerror', (e) => fail('page error ' + e.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html?bare&hold&case=${st.cases[+nth].id}&who=${who}`); await page.waitForFunction('window.ready', null, { timeout: 60000 });
  const all = st.steps.flatMap((s) => [s.need, ...(s.alt ?? [])].flat().map((m) => [s.id, m])), poses = [...new Set([...all.flatMap(([, m]) => L(m.becomes)), st.startPose])], seen = new Set();
  const attempt = async (m, tool, t, pose, view, act) => {
    const v = await page.evaluate(([p, v, a, k, x, t, breath]) => { scene.setAct(null); scene.setTool(k); scene.setPose(p); scene.setExposed(x); if (a) scene.setAct(a); const w = v ?? bestView(t, scene.ctx.pose); scene.setView(w); if (breath) scene.applyEffect(breath); scene.settle(a ? 2 : 1.6); log.length = 0; return w; }, [pose, view, act, tool, t !== 'gown', t, L(m.breath)[0]]);
    const at = (x) => page.evaluate((y) => scene.screenPos(y), x), s = await at(t); if (!s.visible) return `not on show (${pose}/${v}${act ? '/' + act : ''})`;
    if (s.y < H * 0.115 || s.y > H * 0.765 || s.x < 4 || s.x > W - 4) return `under the controls at ${Math.round(s.x)},${Math.round(s.y)} (${pose}/${v})`;
    const g = L(m.gesture), M = page.mouse; await M.move(s.x, s.y); await M.down();
    if (m.through) { for (const f of FIELDS) { const q = await at(f); await M.move(q.x, q.y, { steps: 6 }); } }
    else if (t === 'gown') await M.move(s.x + 50, s.y - 40, { steps: 6 });
    else if (g.includes('hold') || (!g.length && t !== 'handrub') || t === 'clock') await page.waitForTimeout(DOWN);
    else if (g[0] === 'wiggle') { for (const d of [26, -26, 26, 0]) await M.move(s.x + d, s.y, { steps: 4 }); }
    else if (g.includes('link') && m.to) { const q = await at(L(m.to)[0]); if (!q.visible) { await M.up(); return `${L(m.to)[0]} not on show`; } await M.move(q.x, q.y, { steps: 10 }); }
    else if (g.includes('drag')) { const d = m.dir === 'up' || t.startsWith('sole') ? [0, t === 'lump' ? -H * 0.13 : -75] : [45, 0]; await M.move(s.x + d[0], s.y + d[1], { steps: 8 }); }
    await M.up(); const a = await page.evaluate(() => log[log.length - 1] ?? null); if (!a) return 'nothing reported';
    const c = a.ctx, in2 = (w, x) => !L(w).length || L(w).includes(x), got = `${a.tool}:${a.target} ${a.gesture}${a.to ? '>' + a.to : ''}${a.dir ? ' ' + a.dir : ''} (${c.pose}/${c.view}${c.act ? '/' + c.act : ''})`;
    const target = a.target === t || L(m.target).includes(a.target); if (!m.through && !target) return got; if (!['handrub', 'clock', 'gown'].includes(t) && a.tool !== tool) return got;
    if (g.length && !g.includes(a.gesture) || (m.dir && a.dir !== m.dir) || (m.to && !L(m.to).includes(a.to)) || !in2(m.pose, c.pose) || !in2(m.view, c.view) || !in2(m.act, c.act) || (m.through && !m.through.every((x) => a.path.includes(x)))) return `${got} path ${a.path}`;
    return null;
  };
  for (const [step, m] of all) {
    if (m.phrase || m.becomes) continue; const key = JSON.stringify(m); if (seen.has(key)) continue; seen.add(key);
    const targets = L(m.target).length ? L(m.target) : m.through ? [m.through[0]] : [], tools = L(m.tool).length ? L(m.tool) : ['hand'], acts = L(m.act).length ? L(m.act) : [m.through ? 'followFinger' : undefined], good = [], why = [];
    for (const tool of tools) for (const t of targets) for (const act of acts) {
      let reason = null; search: for (const pose of L(m.pose).length ? L(m.pose) : poses) for (const view of L(m.view).length ? L(m.view) : [undefined]) { const r = await attempt(m, tool, t, pose, view, act); done++; if (!r) { reason = null; good.push(t); break search; } reason ??= r; }
      if (reason) why.push(`${tool} ${t}${act ? ' during ' + act : ''}: ${reason}`);
    }
    // a step that names several places needs one of them; the rest are reported so nothing is missed by accident
    if (!good.length || (why.length && (targets.length === 1 || tools[0] !== 'look'))) fail(`${step}: ${why.join('; ')}`); else if (why.length) { notes++; if (args.includes('--notes')) console.log('note', run, name, step, why.join('; ')); }
  }
  if (id === 'spine' || id === 'llneuro') for (const act of ['walk', 'tandem', 'romberg']) for (const wait of [3.6, 9]) { // from behind, a press lands on his back, during the walk and after it
    const s = await page.evaluate(([a, w]) => { scene.setAct(null); scene.setTool('hand'); scene.setPose('standing'); scene.setExposed(true); scene.setView('behind'); scene.settle(1); const s = scene.screenPos('spineT'); scene.setAct(a); scene.settle(w); log.length = 0; return w > 8 ? scene.screenPos('spineT') : s; }, [act, wait]);
    if (id === 'llneuro') continue; if (wait > 8 && !s.visible) fail(`spineT hidden after ${act}`); const M = page.mouse; await M.move(wait > 8 ? s.x : W / 2, wait > 8 ? s.y : H * 0.33); await M.down(); await page.waitForTimeout(DOWN); await M.up(); const a = await page.evaluate(() => log[log.length - 1] ?? null); done++;
    if (!a || !/^(spine|para|back)/.test(a.target) || a.ctx.act !== act) fail(`press from behind ${wait} s into ${act}: ${a?.target} ${a?.ctx.act}`);
  }
  if (sizes && W === 390) for (const [, m] of all) for (const t of L(m.target)) { const tool = L(m.tool)[0] ?? 'hand', k = `size ${tool} ${t}`; if (seen.has(k) || ['handrub', 'gown'].includes(t) || tool === 'look') continue; seen.add(k); const pose = L(m.pose)[0] ?? poses[0];
    const n = await page.evaluate(([p, a, k2, x, v]) => { scene.setAct(null); scene.setTool(k2); scene.setPose(p); scene.setExposed(true); if (a) scene.setAct(a); scene.setView(v ?? bestView(x, scene.ctx.pose)); scene.settle(1.6); const s = scene.screenPos(x); let c = 0; for (let i = -40; i <= 40; i += 4) for (let j = -40; j <= 40; j += 4) if (scene.probe(s.x + i, s.y + j, k2) === x) c++; return [Math.round(Math.sqrt(c * 16)), scene.ctx.view]; }, [pose, L(m.act)[0], tool, t, L(m.view)[0]]); if (n[0] < 40) console.log(`size ${run} ${tool} ${t}: ${n[0]} px (${pose}/${n[1]})`); }
  await page.close();
}
console.log(`${bad ? bad + ' failures' : 'Every combination works'} (${done} presses, ${notes} alternatives not reachable but not needed)`); await browser.close(); await server.close(); process.exit(bad ? 1 : 0);
