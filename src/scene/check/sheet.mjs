// Usage: node src/scene/check/sheet.mjs <out.png> <WxH> <columns> <shot> ...   One contact sheet. A shot is
// case[:who],pose,view[,bare][,act=x][,tool=x][,t=seconds][,press=target][,weak=R][,tap=target]
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
const [out, size, cols, ...shots] = process.argv.slice(2), [width, height] = size.split('x').map(Number), dir = mkdtempSync('/tmp/sheet-');
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width, height } }); page.on('pageerror', (e) => console.log('ERR', e.message)); await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html?bare&hold`); await page.waitForFunction('window.ready');
const files = []; let last = '', most = 0;
for (const [i, shot] of shots.entries()) {
  const [who, pose, view, ...rest] = shot.split(','), o = Object.fromEntries(rest.map((r) => r.split('=')).map(([a, b]) => [a, b ?? true])), [kase, ch = 'regular'] = who.split(':');
  await page.evaluate(([k, w, p, v, x, fresh]) => { scene.stop(); if (fresh) open(k, w); scene.setAct(null); scene.setTool(x.tool ?? 'look'); scene.setPose(p); scene.setExposed(!!x.bare); scene.setView(v); scene.settle(2.4); if (x.act) { scene.setAct(x.act, x.weak ? { weakSide: x.weak } : undefined); scene.settle(Number(x.t ?? 1.5)); } }, [kase, ch, pose, view, o, last !== who]); last = who;
  if (o.press || o.tap) { const s = await page.evaluate((t) => scene.screenPos(t), o.press ?? o.tap); if (!s.visible) console.log(shot, 'target not visible'); await page.mouse.move(s.x, s.y); await page.mouse.down(); await page.waitForTimeout(o.tap ? 20 : 200); if (o.tap) { await page.mouse.up(); } await page.evaluate(() => scene.settle(0.3)); }
  await page.evaluate(() => scene.start()); await page.waitForTimeout(260); await page.evaluate(() => scene.stop()); most = Math.max(most, await page.evaluate(() => scene.stats().triangles)); const f = `${dir}/${String(i).padStart(2, '0')}.png`; await page.screenshot({ path: f }); files.push('-label', rest.length ? `${pose} ${view} ${rest.join(' ')}` : `${pose} ${view}`, f); if (o.press) await page.mouse.up(); await page.mouse.move(1, 1);
}
execFileSync('montage', [...files, '-tile', `${cols}x`, '-geometry', '+3+3', '-pointsize', '13', out]); console.log(out, 'max triangles', most); await browser.close(); await server.close();
