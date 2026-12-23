// Usage: node src/scene/check/characters.mjs <outDir> [case] [who,who]   Every character in the views that matter.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
const [out = '/tmp/chars', kase = 'cvs-normal', list = 'regular,vivian,marcus,mochi'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 640 } }); page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html?bare&hold`); await page.waitForFunction('window.ready');
const shots = [['semi', 'head', false], ['semi', 'side', false], ['semi', 'side', true], ['semi', 'foot', true], ['semi', 'footLow', true], ['supine', 'kneel', true], ['leftLateral', 'chest', true], ['leftLateral', 'side', true], ['sitForward', 'side', true], ['sitForward', 'back', true]];
for (const who of list.split(',')) {
  await page.evaluate(([k, w]) => { scene.stop(); scene.load(cases.find((c) => c.id === k), w); }, [kase, who]); let most = 0, i = 0;
  for (const [pose, view, bare] of shots) {
    await page.evaluate(([p, v, x]) => { scene.stop(); scene.setPose(p); scene.setExposed(x); scene.setView(v); scene.settle(2.4); scene.start(); }, [pose, view, bare]);
    await page.waitForTimeout(380); most = Math.max(most, await page.evaluate(() => scene.stats().triangles)); await page.screenshot({ path: `${out}/${who}-${i++}-${pose}-${view}${bare ? '' : '-gown'}.png` });
  }
  console.log(who, 'max triangles', most);
}
await browser.close(); await server.close();
