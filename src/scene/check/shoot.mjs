// Usage: node src/scene/check/shoot.mjs <outDir> [case] [filter]   Screenshots of poses x views, both orientations.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
const [out = '/tmp/shots', kase = 'cvs-as', filter = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html`;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const shots = [
  ['supine', 'side', false], ['semi', 'side', false], ['semi', 'side', true], ['sitForward', 'side', true], ['leftLateral', 'side', true], ['rightLateral', 'side', true],
  ['semi', 'foot', true], ['supine', 'footLow', true], ['semi', 'footLow', true], ['supine', 'kneel', true], ['semi', 'head', true], ['semi', 'hands', true], ['semi', 'hands', true, 'armsOut'],
  ['semi', 'chest', true], ['sitForward', 'chest', true], ['leftLateral', 'chest', true], ['supine', 'abdomen', true], ['rightLateral', 'abdomen', true], ['sitForward', 'back', true], ['rightLateral', 'back', true], ['leftLateral', 'back', true], ['supine', 'legs', true], ['semi', 'back', true],
];
for (const [name, width, height] of [['p', 390, 844], ['l', 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('console', (m) => console.log(m.text())); page.on('pageerror', (e) => console.log('ERR', e.message));
  await page.goto(`${base}?bare&hold&case=${kase}`); await page.waitForFunction('window.ready', null, { timeout: 60000 });
  for (const [pose, view, exposed, extra] of shots) {
    const id = `${name}-${pose}-${view}${exposed ? '' : '-gown'}${extra ? '-' + extra : ''}`; if (!new RegExp(filter).test(id)) continue;
    await page.evaluate(([p, v, x, e]) => { scene.stop(); scene.setPose(p); scene.setExposed(x); scene.setView(v); scene.ctx.armsOut && scene.settle(25); if (e) scene.applyEffect(e); scene.settle(3); scene.start(); }, [pose, view, exposed, extra]);
    await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${id}.png` });
  }
  await page.close();
}
await browser.close(); await server.close();
