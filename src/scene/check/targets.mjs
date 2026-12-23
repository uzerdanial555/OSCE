// Proves every Target can really be pressed. Usage: node src/scene/check/targets.mjs [case[:character] ...], e.g. abdo-cld:mochi; writes docs/SCENE.md with --write.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
const args = process.argv.slice(2), write = args.includes('--write'), cases = args.filter((a) => !a.startsWith('--')); if (!cases.length) cases.push('cvs-as');
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html`;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const REGION = new Set(['chest', 'abdomen', 'back', 'hands']), nine = ['rhc', 'epigastric', 'lhc', 'lumbarR', 'umbilical', 'lumbarL', 'rif', 'suprapubic', 'lif'];
const post = ['postUpperR', 'postUpperL', 'postMidR', 'postMidL', 'postBaseR', 'postBaseL'];
const ant = ['aortic', 'pulmonary', 'tricuspid', 'mitral', 'parasternal', 'antUpperR', 'antUpperL', 'antLowerR', 'antLowerL', 'axillaR', 'axillaL'];
const abdo = [...nine, 'flankR', 'flankL', 'renalR', 'renalL'];
// [view, pose, targets, effect, tool]
const combos = [
  ['kneel', 'supine', [...nine, 'face']], ['foot', 'semi', ['chest', 'abdomen']], ['foot', 'supine', ['chest', 'abdomen']], ['footLow', 'semi', ['chest', 'abdomen']], ['footLow', 'supine', ['chest', 'abdomen']],
  ['chest', 'leftLateral', ['mitral']], ['chest', 'leftLateral', ['mitral'], null, 'bell'], ['abdomen', 'rightLateral', ['flankL', 'lhc']], ['abdomen', 'rightLateral', ['flankL'], null, 'percuss'], ['back', 'rightLateral', ['sacrum']], ['abdomen', 'leftLateral', ['flankR']],
  ['chest', 'sitForward', ['aortic', 'pulmonary', 'tricuspid'], null, 'diaphragm'], ['back', 'sitForward', [...post, 'back', 'sacrum']], ['back', 'sitForward', post, null, 'percuss'],
  ['hands', 'semi', ['hands'], 'armsOut'], ['hands', 'supine', ['hands'], 'armsOut'], ['hands', 'semi', ['hands', 'wristR', 'wristL']], ['hands', 'supine', ['hands', 'wristR', 'wristL']],
  ['abdomen', 'supine', ['abdomen', ...abdo]], ['abdomen', 'supine', ['umbilical', 'flankL', 'flankR'], null, 'percuss'], ['abdomen', 'supine', ['umbilical', 'renalR', 'renalL', 'rhc'], null, 'diaphragm'], ['legs', 'supine', ['shinR', 'shinL']], ['legs', 'semi', ['shinR', 'shinL']],
  ['head', 'semi', ['face', 'eyes', 'mouth', 'parotidR', 'parotidL', 'neck', 'trachea', 'carotidR', 'carotidL']], ['head', 'supine', ['face', 'eyes', 'mouth', 'parotidR', 'parotidL', 'neck', 'trachea', 'carotidR', 'carotidL']], ['head', 'sitForward', ['neck', 'trachea', 'carotidR', 'carotidL']],
  ['chest', 'semi', ['chest', ...ant]], ['chest', 'supine', ['chest', ...ant]], ['chest', 'semi', ant, null, 'percuss'], ['side', 'supine', ['handrub', 'gown', 'face', 'hands']], ['side', 'semi', ['handrub', 'gown', 'face', 'hands']], ['side', 'sitForward', ['handrub', 'gown']],
];
const links = [['hands', 'semi', 'wristR', 'wristL'], ['hands', 'supine', 'wristL', 'wristR'], ['abdomen', 'supine', 'flankR', 'lumbarR'], ['abdomen', 'supine', 'flankL', 'lumbarL'], ['abdomen', 'supine', 'rif', 'rhc'], ['abdomen', 'supine', 'rif', 'lhc'], ['chest', 'semi', 'antLowerR', 'antLowerL'], ['back', 'sitForward', 'postMidR', 'postMidL'], ['back', 'sitForward', 'postBaseR', 'postBaseL'], ['abdomen', 'supine', 'umbilical', 'flankL', 'percuss']];
const views = ['side', 'foot', 'footLow', 'kneel', 'head', 'hands', 'chest', 'abdomen', 'back', 'legs'], poses = ['supine', 'semi', 'sitForward', 'leftLateral', 'rightLateral'];
let bad = 0; const reach = {}; const fail = (m) => { bad++; console.log('FAIL', m); };
for (const entry of cases) for (const [name, width, height] of [['390x844', 390, 844], ['1440x900', 1440, 900]]) {
  const [kase, who = 'regular'] = entry.split(':'); const page = await browser.newPage({ viewport: { width, height } }); page.on('pageerror', (e) => fail('page error ' + e.message));
  await page.goto(`${base}?bare&hold&case=${kase}&who=${who}`); await page.waitForFunction('window.ready', null, { timeout: 60000 });
  const set = (view, pose, exposed, tool, fx) => page.evaluate(([v, p, x, t, e]) => { scene.settle(scene.ctx.armsOut ? 21 : 0); scene.setPose(p); scene.setExposed(x); scene.setView(v); scene.setTool(t); if (e) scene.applyEffect(e); scene.settle(2.5); log.length = 0; }, [view, pose, exposed, tool, fx]);
  const pos = (t) => page.evaluate((x) => scene.screenPos(x), t), last = () => page.evaluate(() => log[log.length - 1] ?? null);
  const press = async (t, tool, tag) => {
    const s = await pos(t); if (!s.visible) return fail(`${tag} ${t}: not visible at ${Math.round(s.x)},${Math.round(s.y)}`);
    if (s.y < height * 0.12 || s.y > height * 0.75 || s.x < 4 || s.x > width - 4) fail(`${tag} ${t}: outside the free area (${Math.round(s.x)},${Math.round(s.y)})`);
    await page.evaluate(() => { log.length = 0; }); await page.mouse.move(s.x, s.y); await page.mouse.down();
    if (t === 'gown') { await page.mouse.move(s.x + 20, s.y + 20, { steps: 3 }); await page.mouse.move(s.x + 60, s.y + 40, { steps: 3 }); } else await page.waitForTimeout(tool === 'percuss' ? 30 : 380);
    await page.mouse.up(); const a = await last();
    if (!a || a.target !== t || (t !== 'handrub' && a.tool !== tool)) { fail(`${tag} ${t}: pressed, got ${a ? a.tool + ':' + a.target : 'nothing'}`); return; }
    if (t !== 'gown' && t !== 'handrub' && a.gesture !== (tool === 'percuss' ? 'tap' : 'hold')) fail(`${tag} ${t}: gesture ${a.gesture}`);
    await page.evaluate(() => { scene.settle(0.4); });
    return true;
  };
  for (const [view, pose, targets, fx, forced] of combos) for (const t of targets) {
    const tool = forced ?? (REGION.has(t) || ['face', 'neck'].includes(t) ? 'look' : 'hand'), tag = `${entry} ${name} ${view}/${pose}/${tool}`;
    await set(view, pose, t !== 'gown', tool, fx); if (await press(t, tool, tag)) ((reach[t] ??= {})[name] ??= new Set()).add(view);
  }
  for (const [view, pose, a, b, tool = 'hand'] of links) {
    await set(view, pose, true, tool); const p = await pos(a), q = await pos(b), tag = `${kase} ${name} link ${a}>${b}`; if (!p.visible || !q.visible) { fail(tag + ' not both visible'); continue; }
    await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2, { steps: 5 }); await page.mouse.move(q.x, q.y, { steps: 5 }); await page.waitForTimeout(30); await page.mouse.up();
    const r = await last(); if (r?.gesture !== 'link' || r.target !== a || r.to !== b) fail(`${tag}: got ${JSON.stringify(r)}`);
  }
  // Collapsing pulse: drag the wrist up.
  await set('hands', 'semi', true, 'hand'); { const p = await pos('wristR'); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x, p.y - 90, { steps: 8 }); await page.mouse.up(); const r = await last(); if (r?.gesture !== 'drag' || r.dir !== 'up' || r.target !== 'wristR') fail(`${kase} ${name} wrist drag up: ${JSON.stringify(r)}`); }
  // Bed: every change of position by dragging, in every view that a student is likely to do it from.
  for (const view of ['side', 'foot', 'chest', 'abdomen', 'hands']) for (const [from, dx, dy, want] of [['supine', 0, -0.237, 'semi'], ['supine', 0, -0.38, 'sitForward'], ['semi', 0, 0.24, 'supine'], ['sitForward', 0, 0.155, 'semi'], ['supine', 1, 0, 'leftLateral'], ['supine', -1, 0, 'rightLateral'], ['semi', 1, 0, 'leftLateral'], ['leftLateral', -1, 0, 'supine'], ['rightLateral', 1, 0, 'supine']]) {
    await set(view, from, true, 'move'); const x = width / 2, y = height * 0.5, X = x + dx * Math.min(width * 0.28, 190), Y = y + dy * height;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move((x + X) / 2, (y + Y) / 2, { steps: 4 }); await page.mouse.move(X, Y, { steps: 4 }); await page.mouse.up(); const r = await last(); if (r?.kind !== 'pose' || r.pose !== want) fail(`${kase} ${name} ${view} drag ${from}->${want}: ${JSON.stringify(r)}`);
  }
  // Real touch input goes the same way as the mouse.
  { await set('chest', 'semi', true, 'bell'); const p = await pos('mitral'), c = await page.context().newCDPSession(page); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }); await page.waitForTimeout(400); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); const r = await last(); if (r?.target !== 'mitral' || r.gesture !== 'hold') fail(`${name} touch: ${JSON.stringify(r)}`); }
  // Hit areas: how many pixels wide is each small target in its best view?
  if (entry === cases[0] && width === 390) {
    const small = await page.evaluate(() => { const out = []; for (const t of TARGETS.slice(0, TARGETS.indexOf('clock'))) { if (['handrub', 'gown'].includes(t)) continue; out.push(t); } return out; });
    const sizes = {}; for (const t of small) { const pose = t.startsWith('post') || t === 'back' || t === 'sacrum' ? 'sitForward' : nine.concat('flankR', 'flankL', 'renalR', 'renalL', 'abdomen').includes(t) ? 'supine' : 'semi', tool = REGION.has(t) ? 'look' : 'hand'; const view = await page.evaluate(([a, b]) => bestView(a, b), [t, pose]); await set(view, pose, true, tool); sizes[t] = await page.evaluate(([x, k]) => { const s = scene.screenPos(x); let n = 0; for (let i = -60; i <= 60; i += 4) for (let j = -60; j <= 60; j += 4) if (scene.probe(s.x + i, s.y + j, k) === x) n++; return Math.round(Math.sqrt(n * 16)); }, [t, tool]); if (sizes[t] < 44) console.log(`note: ${t} is about ${sizes[t]} px across at 390 wide (${view})`); }
  }
  // Coverage table: every view and pose where a target is on show.
  if (entry === cases[0]) for (const pose of poses) for (const view of views) { await set(view, pose, true, 'hand'); const seen = await page.evaluate((h) => TARGETS.slice(0, TARGETS.indexOf('clock')).filter((t) => { const s = scene.screenPos(t); return s.visible && s.y > h * 0.1 && s.y < h * 0.77; }), height); for (const t of seen) { const k = `${pose}`; (((reach[t] ??= {}).all ??= {})[k] ??= new Map()).set(view, (((reach[t].all[k].get(view)) ?? 0) + 1)); } }
  await page.close();
}
const all = await (async () => { const p = await browser.newPage(); await p.goto(base + '?hold'); await p.waitForFunction('window.ready'); return p.evaluate(() => TARGETS.slice(0, TARGETS.indexOf('clock')).map((t) => [t, bestView(t, 'semi')])); })();
for (const [t] of all) for (const n of ['390x844', '1440x900']) if (!reach[t]?.[n]?.size) fail(`${t}: no successful press at ${n}`);
if (write) {
  const rows = all.map(([t, b]) => { const a = reach[t]?.all ?? {}; return `| ${t} | ${b} | ${poses.map((p) => [...(a[p] ?? new Map())].filter(([, n]) => n === 2).map(([v]) => v).join(', ') || '-').join(' | ')} |`; });
  const old = await import('node:fs').then((f) => (f.existsSync('docs/SCENE.md') ? f.readFileSync('docs/SCENE.md', 'utf8') : '# Scene\n')); const head = old.split('<!-- table -->')[0].trimEnd();
  writeFileSync('docs/SCENE.md', `${head}\n\n<!-- table -->\n## Which view reaches which target\nGenerated by \`node src/scene/check/targets.mjs --write\`. A view is listed when the target is on show, unobstructed and in the free part of the screen at both 390x844 and 1440x900 (gown off). "Best" is what \`bestView()\` suggests.\n\n| Target | Best | ${poses.join(' | ')} |\n|---|---|${poses.map(() => '---').join('|')}|\n${rows.join('\n')}\n`);
}
console.log(bad ? `${bad} failures` : `All ${all.length} targets pass in both sizes.`); await browser.close(); await server.close(); process.exit(bad ? 1 : 0);
