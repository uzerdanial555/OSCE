// Usage: node src/scene/check/ward.mjs <outDir>   The room and the professors in the wide views, both orientations.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/ward'; mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
for (const [n, width, height] of [['p', 390, 844], ['l', 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width, height } }); page.on('pageerror', (e) => console.log('ERR', e.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html?bare&hold&case=cvs-ar`); await page.waitForFunction('window.ready');
  for (const [pose, view, cheer] of [['semi', 'side', 0], ['semi', 'side', 2], ['supine', 'side', 0], ['semi', 'foot', 0], ['semi', 'foot', 3], ['semi', 'footLow', 1], ['supine', 'kneel', 0]]) {
    await page.evaluate(([p, v, c]) => { scene.stop(); scene.setPose(p); scene.setView(v); scene.settle(3); if (c) { scene.cheer(c); scene.settle(0.5); } scene.start(); }, [pose, view, cheer]);
    await page.waitForTimeout(300); await page.screenshot({ path: `${out}/${n}-${pose}-${view}${cheer || ''}.png` }); if (!cheer) console.log(n, pose, view, JSON.stringify(await page.evaluate(() => [scene.stats().triangles, scene.stats().calls, ...['checks', 'stripes', 'redtie'].map((w) => { const q = scene.profPos(w); return [Math.round(q.x), Math.round(q.y), q.visible]; })])));
  }
  await page.close();
}
await browser.close(); await server.close();
