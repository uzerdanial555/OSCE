// Usage: node src/scene/check/lineup.mjs <outDir>   One portrait of every patient's face and belly.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/lineup'; mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 420, height: 560 } }); page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html?bare&hold`); await page.waitForFunction('window.ready');
for (let i = 0; i < await page.evaluate(() => cases.length); i++) for (const view of ['head', 'footLow']) {
  const id = await page.evaluate(([n, v]) => { scene.stop(); scene.load(cases[n]); scene.setPose('semi'); if (v !== 'head') scene.setExposed(true); scene.setView(v); scene.settle(3); scene.start(); return cases[n].id; }, [i, view]);
  await page.waitForTimeout(350); await page.screenshot({ path: `${out}/${id}-${view}.png` });
}
await browser.close(); await server.close();
