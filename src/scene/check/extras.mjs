// Usage: node src/scene/check/extras.mjs <outDir>   Tools in use, guide rings, move arrows, reactions, death.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/extras'; mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html?bare&hold&case=cvs-ar`); await page.waitForFunction('window.ready');
const set = (pose, view, tool, exposed = true) => page.evaluate(([p, v, t, x]) => { scene.stop(); scene.setGuide(null); scene.setPose(p); scene.setExposed(x); scene.setView(v); scene.setTool(t); scene.settle(3); scene.start(); }, [pose, view, tool, exposed]);
const shot = async (n, w = 450) => { await page.waitForTimeout(w); await page.screenshot({ path: `${out}/${n}.png` }); };
for (const [tool, pose, view, t] of [['hand', 'semi', 'hands', 'wristR'], ['hand', 'supine', 'abdomen', 'rhc'], ['percuss', 'semi', 'chest', 'antUpperR'], ['diaphragm', 'semi', 'chest', 'aortic'], ['bell', 'leftLateral', 'chest', 'mitral'], ['look', 'semi', 'head', 'eyes'], ['diaphragm', 'sitForward', 'back', 'postMidL']]) {
  await set(pose, view, tool); const s = await page.evaluate((x) => scene.screenPos(x), t); await page.mouse.move(s.x, s.y); await page.mouse.down(); await shot(`tool-${tool}-${t}`, 900); await page.mouse.up(); await page.mouse.move(5, 5);
}
await set('supine', 'side', 'move'); await shot('move'); { await page.mouse.move(195, 420); await page.mouse.down(); await page.mouse.move(195, 250, { steps: 5 }); await shot('move-drag', 900); await page.mouse.up(); }
for (const [n, pose, view, ts, mv, x] of [['handrub', 'supine', 'side', ['handrub'], null, false], ['gown', 'supine', 'side', ['gown'], null, false], ['wrists', 'semi', 'hands', ['wristR', 'wristL']], ['mitral', 'semi', 'chest', ['mitral']], ['chest', 'semi', 'footLow', ['chest']], ['eyes', 'semi', 'head', ['eyes']], ['post', 'sitForward', 'back', ['postBaseR', 'postBaseL']], ['pose', 'supine', 'side', null, 'semi', false]]) { await set(pose, view, 'look', x ?? true); await page.evaluate(([a, b]) => scene.setGuide(a, b ?? undefined), [ts, mv]); await shot(`guide-${n}`, 900); }
for (const r of ['wince', 'giggle', 'shock', 'happy', 'shiver', 'sigh', 'relief', 'talk']) { await set('semi', 'head', 'look'); await page.evaluate((x) => { scene.stop(); scene.react(x); scene.settle(0.5); scene.start(); }, r); await shot(`face-${r}`, 120); }
await set('semi', 'side', 'look', false); await page.evaluate(() => { void scene.die(); }); await shot('die', 1900); const ok = await page.evaluate(async () => { await scene.revive(); return true; }); await shot('revived', 200); console.log('revive', ok);
await browser.close(); await server.close();
