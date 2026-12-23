// Usage: node src/scene/check/faces.mjs <outDir> [who,who]   Large face, foot-of-bed and back pictures.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
const [out = '/tmp/faces', list = 'vivian,marcus,mochi'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 620, height: 900 } }); page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html?bare&hold`); await page.waitForFunction('window.ready');
for (const who of list.split(',')) { await page.evaluate((w) => { scene.stop(); scene.load(cases[0], w); }, who); for (const view of ['head', 'footLow', 'back']) { await page.evaluate((v) => { scene.stop(); scene.setPose(v === 'back' ? 'sitForward' : 'semi'); scene.setExposed(v !== 'head'); scene.setView(v); scene.settle(2.4); scene.start(); }, view); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${who}-${view}.png` }); } }
await browser.close(); await server.close();
