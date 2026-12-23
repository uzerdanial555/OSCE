// Plays any of the 19 stations on Easy with real pointer input, doing only what the on-screen guide says.
// Usage: npm run dev -- --port 5199, then: node tests/e2e/play.mjs [station|all] [width] [height] [who]
// FAKE=1 uses the flat stand-in scene, PORT and OUT change the server port and the screenshot folder, EVERY=6 how often to take one.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const [which = 'cvs', W = '390', H = '844', who = 'regular'] = process.argv.slice(2);
const { PORT = '5199', OUT = 'shots', FAKE = '', EVERY = '6', CASE = '' } = process.env;
const ALL = ['cvs', 'resp', 'abdo', 'thyroid', 'posturalbp', 'cranial', 'ulneuro', 'llneuro', 'hand', 'spine', 'breast', 'arterial', 'venous', 'hernia', 'lumps', 'history', 'badl', 'iadl', 'amt'];
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;

async function play(station) {
  const page = await browser.newPage({ viewport: { width: +W, height: +H } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const wait = (ms) => page.waitForTimeout(ms), settle = (ms) => wait(FAKE ? Math.min(ms, 60) : ms);
  const next = () => page.evaluate(() => window.__next());
  const pos = (t) => page.evaluate((t) => window.__scene.screenPos(t), t);
  const shot = (n) => page.screenshot({ path: `${OUT}/${station}-${W}-${n}.png` });
  const { mouse } = page;
  await page.goto(`http://localhost:${PORT}/${FAKE ? '?fake=1' : ''}`);
  if (CASE) await page.evaluate((i) => { Math.random = () => +i; }, CASE); // 0 picks the first case, 0.99 the last
  await page.click(`[data-station=${station}]`); await page.click('[data-level=practice]');
  if (await page.$(`[data-who=${who}]`)) await page.click(`[data-who=${who}]`);
  await shot('card'); await page.click('[data-begin]');
  if (await page.$('.coach')) await page.click('text=Skip');
  await settle(2500);
  if (await page.$('.talk')) return talk(page, station, errors, { wait, shot });

  const T0 = Date.now();
  let last = '', tries = 0, stuck = null, n = 0;
  for (;;) {
    const g = await next(); if (!g) break;
    const { todo, match } = g;
    const key = g.id + JSON.stringify(match) + g.ctx.pose + g.ctx.view + g.ctx.breath + g.ctx.armsOut + g.ctx.act;
    tries = key === last ? tries + 1 : 0; last = key;
    if (tries > 3 || n > 400) { stuck = g; await shot('stuck'); break; }
    n++;
    if (n % +EVERY === 0) await shot(String(n).padStart(3, '0'));
    console.log(`${((Date.now() - T0) / 1000).toFixed(0)}s ${tries ? 'retry ' : ''}${g.id}: ${todo.text}`);
    if (todo.view) { await page.click('[data-act=view]'); await page.click(`[data-view=${todo.view}]`); await settle(1500); if (!todo.targets) continue; }
    if (todo.speak) { await page.click('[data-act=speak]'); await page.click(`[data-phrase=${todo.speak}]`); await settle(g.ctx.act ? 900 : 1500); continue; }
    if (todo.tool) await page.click(`[data-tool=${todo.tool}]`);
    if (todo.move) { await bed(todo.move, g.ctx.pose, tries); continue; }

    // any of the glowing spots will do, except where the drag has to end
    const ends = [match.to ?? []].flat();
    const from = match.through ? [] : todo.targets.filter((t) => !ends.includes(t));
    const spots = await Promise.all((match.through ?? (from.length ? from : todo.targets)).map(pos));
    const a = spots.find((s) => s.visible) ?? spots[0];
    if (!a.visible) console.log('  not on show:', todo.targets.join(), 'from', g.ctx.view, g.ctx.pose);
    const ges = [match.gesture ?? []].flat(), first = todo.targets[0], hold = (match.minMs ?? 0) + 350;
    await mouse.move(a.x, a.y); await mouse.down();
    if (first === 'gown') { await mouse.move(a.x + 10, a.y + 90, { steps: 8 }); await wait(100); }
    else if (match.through) { await wait(100); for (const s of [...spots.slice(1), spots[0]]) await mouse.move(s.x, s.y, { steps: 10 }); await wait(80); }
    else if (match.to) { const b = (await Promise.all(ends.map(pos))).find((s) => s.visible) ?? await pos(ends[0]); await wait(120); await mouse.move(b.x, b.y, { steps: 14 }); await wait(120); }
    else if (ges.includes('drag') && !ges.includes('hold')) { await wait(120); await mouse.move(a.x + (FAKE ? W / 20 : 0), a.y - 80, { steps: 10 }); } // between the flat spots, so it is no link
    else if (ges[0] === 'wiggle') { await wait(120); for (const dx of [34, -34, 34, 0]) await mouse.move(a.x + dx, a.y, { steps: 6 }); }
    else if (first === 'handrub' || first === 'pillowHands' || ges[0] === 'tap' || (!ges.length && !match.minMs)) await wait(60);
    else {
      await wait(hold * 0.7);
      if (match.tool === 'cuff' || first === 'clock' || match.tool === 'torch') await shot(`${n}-${g.id}-press`);
      await wait(Math.max(hold * 0.3, 160));
    }
    await mouse.up(); await wait(first === 'gown' && !FAKE ? 1200 : FAKE ? 120 : 420);
    if (match.tool === 'cuff' && match.minMs) { await wait(4000); await shot(`${n}-${g.id}-gauge`); await page.waitForSelector('[data-gauge]', { state: 'detached', timeout: 40_000 }); await wait(200); await shot(`${n}-${g.id}-reading`); }
  }
  async function bed(goal, pose, tries) {
    const p = { x: W / 2, y: H * 0.5 };
    if (goal.endsWith('Lateral')) {
      // try one way, then the other
      const dir = (goal === 'leftLateral' ? 1 : -1) * (tries % 2 ? -1 : 1);
      await mouse.move(p.x, p.y); await mouse.down();
      await mouse.move(p.x + dir * 130, p.y, { steps: 8 }); await wait(150);
    } else {
      const from = { supine: 0, semi: 45, sitForward: 74, leftLateral: 8, rightLateral: 8 }[pose];
      const to = { supine: -8, semi: 45, sitForward: 80 }[goal];
      const dy = -((to - from) * (await page.evaluate(() => document.querySelector('canvas').clientHeight))) / 190;
      const y = dy < 0 ? Math.max(p.y, 200 - dy) : p.y; // start low enough to have room
      await mouse.move(p.x, y); await mouse.down();
      await mouse.move(p.x, y + dy, { steps: 8 }); await wait(250);
    }
    await mouse.up(); await settle(1500);
  }
  console.log(station, W, stuck ? `STUCK at ${stuck.id}: ${stuck.todo.text}` : `exam done in ${n} actions`);
  await shot('end');
  if (!stuck) {
    await page.click('[data-act=finish]'); await shot('finish'); await page.click('[data-done]');
    await settle(600);
    for (let i = 0; i < 20 && await page.$('.offers'); i++) { if (i === 1) await shot('offers'); await page.keyboard.press('ArrowRight'); await wait(500); }
    await page.waitForSelector('[data-submit]'); await shot('present'); await page.click('[data-submit]');
    await wait(900); await sheet(page, station, shot, errors);
  }
  if (stuck) failed++;
  await close(page, station, errors);
}

/** Every required step ticked, or say which was not. */
async function sheet(page, station, shot, errors) {
  await shot('debrief');
  const missed = await page.$$eval('.marks .miss .what', (xs) => xs.map((x) => x.firstChild.textContent));
  if (missed.length) errors.push(`missed: ${missed.join(' / ')}`);
  const unsafe = await page.$$eval('.report .why li', (xs) => xs.map((x) => x.textContent));
  if (unsafe.length) errors.push(`the guide led to an unsafe act: ${unsafe.join(' / ')}`);
  console.log((await page.innerText('.layer')).replace(/\n+/g, ' | ').slice(0, 330));
}
async function close(page, station, errors) {
  if (errors.length) failed++;
  console.log(station, errors.length ? 'ERRORS ' + errors.join('; ') : 'ok');
  await page.close();
}

/** Talking stations: play the glowing card, then the tray the engine marks right. */
async function talk(page, station, errors, { wait, shot }) {
  await shot('talk');
  for (let n = 0; n < 120; n++) {
    const right = await page.evaluate(() => { const s = window.__talk.state, id = window.__case; return s.pending?.judge?.right[id] ?? null; });
    if (right) { await page.click(`[data-tray="${right}"]`); await wait(900); continue; }
    const card = await page.$('.t-card.pulse');
    if (!card) { if (/That is everything/.test(await page.innerText('.t-guide'))) break; await wait(300); continue; }
    const c = await card.boundingBox(), w = await (await page.$('.t-window')).boundingBox();
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.mouse.down();
    await page.mouse.move(w.x + w.width / 2, w.y + w.height / 2, { steps: 8 });
    await page.mouse.up(); await wait(450);
    if (n === 3 || (await page.$('.slip.bubble') && !talk.seen)) { talk.seen = !!(await page.$('.slip.bubble')); await shot(`talk-${n}`); }
  }
  if (!/That is everything/.test(await page.innerText('.t-guide'))) { await shot('stuck'); throw new Error(`stuck: ${(await page.innerText('.t-guide')).slice(0, 80)} ${JSON.stringify(await page.evaluate(() => window.__talk.state.pending))}`); }
  await page.click('[data-act=finish]'); await page.click('[data-done]'); await wait(400);
  await page.locator('[data-option]').first().click(); await wait(200); await page.locator('[data-option]').first().click(); await wait(700);
  await page.click('[data-sheet]'); await wait(900);
  await sheet(page, station, shot, errors);
  await close(page, station, errors);
}

for (const s of which === 'all' ? ALL : which.split(',')) await play(s).catch((e) => { failed++; console.log(s, 'FAILED', e.message.split('\n').slice(0, 3).join(' ')); });
await browser.close();
process.exit(failed ? 1 : 0);
