// Plays full stations on Easy with real pointer input, doing only what the on-screen guide says.
// Usage: npm run dev -- --port 5199, then: node tests/e2e/play.mjs [station] [width] [height]
import { chromium } from 'playwright-core';
const [station = 'cvs', W = '390', H = '844', who = 'regular'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const wait = (ms) => page.waitForTimeout(ms);
const next = () => page.evaluate(() => window.__next());
const pos = (t) => page.evaluate((t) => window.__scene.screenPos(t), t);
const KEY = { look: 1, hand: 2, percuss: 3, diaphragm: 4, bell: 5, move: 6 };
const shot = (n) => page.screenshot({ path: `shots/${station}-${W}-${n}.png` });
await page.goto('http://localhost:5199/');
await page.click(`[data-station=${station}]`); await page.click('[data-level=practice]'); await page.click(`[data-who=${who}]`); await shot(`card-${who}`); await page.click('[data-begin]');
if (await page.$('.coach')) await page.click('text=Skip');
await wait(2500);
const T0 = Date.now();
let last = '', tries = 0, stuck = null, n = 0;
for (;;) {
  const g = await next(); if (!g) break;
  const key = g.id + JSON.stringify(g.match) + g.ctx.pose + g.ctx.view + g.ctx.breath + g.ctx.armsOut;
  tries = key === last ? tries + 1 : 0; last = key;
  if (tries > 3) { stuck = g; await shot('stuck'); break; }
  if (tries) console.log('  retry', g.id, g.todo.text);
  const { todo, match } = g; n++;
  if (n % 6 === 0) await shot(`${who}-${n}`);
  console.log(((Date.now()-T0)/1000).toFixed(0)+'s', g.id, todo.text.slice(0,80));
  if (todo.speak) { await page.click('[data-act=speak]').catch(() => page.keyboard.press('s')); await page.click(`[data-phrase=${todo.speak}]`); await wait(300); continue; }
  if (todo.move) {
    await page.keyboard.press('6');
    const p = { x: W / 2, y: H * 0.5 };
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    if (todo.move.endsWith('Lateral')) {
      // try one way, then the other
      const dir = (todo.move === 'leftLateral' ? 1 : -1) * (tries % 2 ? -1 : 1);
      await page.mouse.move(p.x + dir * 130, p.y, { steps: 8 }); await wait(150);
    } else {
      const from = { supine: 0, semi: 45, sitForward: 74, leftLateral: 8, rightLateral: 8 }[g.ctx.pose];
      const goal = { supine: 2, semi: 45, sitForward: 76 }[todo.move];
      const dy = -((goal - from) * (await page.evaluate(() => document.querySelector('canvas').clientHeight))) / 190;
      const y = dy < 0 ? Math.max(p.y, 200 - dy) : p.y; // start low enough to have room
      await page.mouse.up(); await page.mouse.move(p.x, y); await page.mouse.down();
      await page.mouse.move(p.x, y + dy, { steps: 8 }); await wait(250);
    }
    await page.mouse.up(); await wait(1500); continue;
  }
  if (todo.view) { await page.click('[data-act=view]'); await page.click(`[data-view=${todo.view}]`); await wait(1500); }
  if (todo.tool) await page.keyboard.press(String(KEY[todo.tool]));
  const t = [].concat(match.target)[0], a = await pos(t);
  if (!a.visible) { console.log('  not visible', t, g.ctx.view, g.ctx.pose); }
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  const ges = [].concat(match.gesture ?? []);
  if (t === 'gown') { await page.mouse.move(a.x + 10, a.y + 90, { steps: 8 }); await wait(100); }
  else if (match.to) { const b = await pos([].concat(match.to)[0]); await wait(120); await page.mouse.move(b.x, b.y, { steps: 14 }); await wait(120); }
  else if (ges.includes('drag')) { await wait(120); await page.mouse.move(a.x, a.y - 110, { steps: 10 }); }
  else if (t === 'handrub' || ges[0] === 'tap') await wait(60);
  else await wait((match.minMs ?? 500) + 350);
  await page.mouse.up(); await wait(t === 'gown' ? 1200 : 420);
}
console.log(station, W, stuck ? `STUCK at ${stuck.id}: ${stuck.todo.text}` : `exam done in ${n} actions`);
await shot('end');
if (!stuck) {
  await page.click('[data-act=finish]'); if (await page.$('[data-done]')) await page.click('[data-done]');
  await wait(600);
  for (let i = 0; i < 20 && await page.$('.offers'); i++) { await page.keyboard.press('ArrowRight'); await wait(900); }
  await wait(400); if (await page.$('[data-submit]')) await page.click('[data-submit]');
  await wait(1500); await shot('debrief');
  console.log((await page.innerText('.layer')).replace(/\n+/g, ' | ').slice(0, 420));
}
console.log(errors.length ? 'ERRORS ' + errors.join('; ') : 'no console errors');
await browser.close();
process.exit(stuck || errors.length ? 1 : 0);
