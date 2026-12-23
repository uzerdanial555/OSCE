// Walks every talking station with real pointer drags, then checks taps, keys, death and Hard.
// Usage: npm run dev -- --port 5211, then: node tests/e2e/talk.mjs [width] [height] [outDir] [parts, comma separated]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const [W = '390', H = '844', out = 'shots', only = 'fits,history,badl,iadl,amt,easy,hard,input,death'] = process.argv.slice(2);
const want = (x) => only.split(',').includes(x);
const port = process.env.PORT || 5211;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];
const fail = (m) => { problems.push(m); console.log('  PROBLEM', m); };
const page = await browser.newPage({ viewport: { width: +W, height: +H } });
page.on('pageerror', (e) => fail(e.message));
page.on('console', (m) => m.type() === 'error' && fail(m.text()));
const wait = (ms) => page.waitForTimeout(ms);
// software rendering is slow, so the 3D scene only runs while something is worth looking at
const live = async (on) => { await page.evaluate((on) => (on ? window.__scene.start() : window.__scene.stop()), on); if (on) await wait(500); };
const shot = (n) => page.screenshot({ path: `${out}/${W}-${n}.png` });
const start = async (query) => { await page.goto(`http://localhost:${port}/tests/e2e/talk.html?${query}`); await page.waitForSelector('.t-card'); await wait(1800); };
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); if (!b) throw new Error(`no ${sel}`); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
async function drag(from, to, peek, linger = 0) {
  const a = await mid(from), b = await mid(to);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  if (peek) await shot(peek);
  await wait(linger); await page.mouse.up(); await page.waitForFunction(() => !document.querySelector('.held')); await wait(150);
}
const next = () => page.evaluate(() => {
  const s = window.__talk.state, g = window.__talk.guide();
  if (!g) return null;
  const card = window.__station.cards.find((c) => s.hand.some((h) => h.id === c.id) && c.section === g.section && c.id !== 'h-menses');
  return { id: card?.id, pending: s.pending?.id, right: s.pending?.judge.right[window.__case.id] };
});
/** Nothing may sit on the patient, overflow, or be too small to hit. */
const audit = async (where) => {
  for (const p of await page.evaluate(() => {
    const bad = [], win = document.querySelector('.t-window').getBoundingClientRect(), can = document.querySelector('canvas').getBoundingClientRect();
    if (Math.abs(win.top - can.top) > 2 || Math.abs(win.height - can.height) > 2) bad.push('canvas and window differ');
    if (win.height < innerHeight * 0.3) bad.push(`patient only gets ${Math.round(win.height)} px`);
    for (const e of document.querySelectorAll('.t-card:not(.held), .t-tray, .t-bubble, .act, .t-note')) {
      const r = e.getBoundingClientRect(); if (!r.height) continue;
      const name = `${e.className} "${e.textContent.slice(0, 24)}"`;
      if (r.top < win.bottom - 14 && r.bottom > win.top) bad.push(`${name} covers the patient`);
      if (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`${name} is off screen`);
      if (e.tagName === 'BUTTON' && (r.height < 44 || r.width < 44)) bad.push(`${name} is ${Math.round(r.width)}x${Math.round(r.height)}`);
      const inner = e.querySelector('span');
      if (e.className.includes('t-tray') ? inner.scrollWidth > inner.clientWidth + 1 && inner.getBoundingClientRect().width > r.width - 4 : e.scrollWidth > e.clientWidth + 1 || (e.tagName === 'BUTTON' && e.scrollHeight > e.clientHeight + 1)) bad.push(`${name} text overflows`);
    }
    const lane = document.querySelector('.t-lane').getBoundingClientRect();
    for (const e of document.querySelectorAll('.t-lane > *')) if (e.getBoundingClientRect().bottom > lane.bottom + 1) bad.push(`lane overflows: "${e.textContent.slice(0, 40)}"`);
    if (document.querySelector('[class*="right"], [data-right]')) bad.push('answer key in the DOM');
    return bad;
  })) fail(`${where}: ${p}`);
};
/** Tries every line a station can show in the lane and reports any that would spill out of it. */
async function fits(id) {
  await start(`s=${id}`); await live(false);
  const bad = await page.evaluate(() => {
    const s = window.__station, lane = document.querySelector('.t-lane'), out = [];
    const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });
    const show = (kind, text, extra) => {
      const b = el('div', 't-bubble', ''); b.append(el('small', '', 'Who'), el('p', '', text));
      lane.className = `t-lane ${kind}`; lane.replaceChildren(b, ...(extra ? [extra] : [])); window.__squeeze();
      const over = Math.max(...[...lane.children].map((c) => Math.max(c.offsetTop + c.offsetHeight - lane.clientHeight, -c.offsetTop)));
      if (over > 0 || parseFloat(getComputedStyle(b).fontSize) < (innerHeight > 700 ? 12.9 : 12)) out.push(`${kind} +${Math.round(over)}px: ${text.slice(0, 60)}`);
    };
    for (const c of [...s.cards, ...s.decoys]) {
      show('you', c.ask, el('button', 't-go', 'Ask him'));
      for (const a of Object.values(c.answer ?? { x: c.reply })) show('him', a.replace(/\{([^|]*)\|[^}]*\}/g, '$1'), el('p', 't-note', 'Drag the answer to a tray, or tap the tray.'));
      if (c.judge) for (const r of new Set(Object.values(c.judge.right))) show('red', `${r}. ${c.judge.why}`, null);
      if (c.tip) show('tip', `${c.topic}. ${c.tip}`, null);
    }
    return out;
  });
  for (const b of bad) fail(`${id} ${b}`);
}
if (want('fits')) for (const id of ['history', 'badl', 'iadl', 'amt']) await fits(id);
async function walk(id, mode, extra = '') {
  await start(`s=${id}&mode=${mode}${extra}`);
  await shot(`${id}-${mode}-0`); await audit(`${id} start`);
  let n = 0;
  for (; n < 90; n++) {
    const g = await next(); if (!g) break;
    if (g.pending) {
      await audit(`${id} ${g.pending} trays`);
      if (['b-walk', 'a-job', 'h-dx', 'i-meds'].includes(g.pending)) await shot(`${id}-${mode}-${g.pending}`);
      await drag('.t-bubble', `[data-tray="${g.right}"]`, g.pending === 'b-eat' ? `${id}-${mode}-filing` : null);
      await page.waitForSelector('.t-dock.hand'); continue;
    }
    if (mode === 'practice') {
      const [step, want] = await page.evaluate(() => [document.querySelector('.g-step').textContent, window.__talk.guide().card.topic]);
      if (!step.includes(want)) fail(`guide says "${step}", next is "${want}"`);
    }
    if (!g.id) { fail(`${id}: nothing useful in hand`); break; }
    await drag(`[data-card="${g.id}"]`, '.t-window', n === 1 ? `${id}-${mode}-drag` : null);
    await audit(`${id} ${g.id}`);
    if (n === 2) { await shot(`${id}-${mode}-mid`); await live(false); }
  }
  await live(true);
  await page.click('[data-act=finish]'); await wait(300); await shot(`${id}-${mode}-confirm`);
  await page.click('[data-done]'); await wait(500); await shot(`${id}-${mode}-sum`);
  const i = await page.evaluate(() => [...document.querySelectorAll('[data-option]')].findIndex((e) => e.dataset.option === window.__case.summary.right));
  await page.locator('[data-option]').nth(i).click(); await wait(200); await shot(`${id}-${mode}-sum2`);
  await page.locator('[data-option]').nth(i).click(); await wait(600);
  if (mode !== 'exam') { await shot(`${id}-${mode}-why`); await page.click('[data-sheet]'); }
  const r = await page.evaluate(() => window.__report);
  console.log(`${id} ${mode}: ${n} moves, ${Math.round(r.completion * 100)}%, ${r.grade}, ${r.score}, ×${r.bestCombo}`);
  if (r.completion !== 1 || r.grade !== (mode === 'practice' ? 'B' : 'S')) fail(`${id} ${mode}: ${r.completion} ${r.grade}`);
}
for (const id of ['history', 'badl', 'iadl', 'amt']) if (want(id)) await walk(id, 'ward');
if (want('easy')) await walk('badl', 'practice');
if (want('hard')) await walk('amt', 'exam', '&case=amt-osman');

// keyboard only
if (want('input')) {
await start('s=badl&mode=ward'); await live(false);
const key = async (id) => { const i = await page.evaluate((id) => window.__talk.state.hand.findIndex((c) => c.id === id), id); await page.keyboard.press(String(i + 1)); await wait(80); return i; };
let i = await key('b-intro'); await shot('preview'); await audit('preview'); await page.keyboard.press(String(i + 1)); await wait(400);
const g = await next(); await key(g.id); await page.keyboard.press('ArrowUp'); await wait(400);
if (!(await next()).pending) fail('keyboard ask did not work');
await page.keyboard.press('1'); await wait(700);
if ((await next()).pending) fail('keyboard file did not work');
// tap, notes, new hand, a card dropped on the pile, a card let go nowhere
await page.click('[data-act=notes]'); await wait(100); await shot('notes'); await page.click('.t-notes');
await page.click('[data-act=swap]'); await wait(300);
const hand = () => page.evaluate(() => window.__talk.state.hand.map((c) => c.id).join());
let before = await hand(); await drag('.t-card', '[data-act=swap]'); if (before === await hand()) fail('dropping on the pile did nothing');
before = await hand(); await drag('.t-card', '.t-lane', null, 600); if (before !== await hand()) fail('a dropped card was played');
await page.click('[data-act=hint]'); await shot('hint1'); await page.click('[data-act=hint]'); await wait(200); await shot('hint2'); await audit('hint');
}

// death: every safety answer filed wrong
if (want('death')) {
await start('s=badl&case=badl-samad&mode=ward&who=mochi');
for (let n = 0; n < 80 && !(await page.$('[data-resus]')); n++) {
  const s = await page.evaluate(() => { const s = window.__talk.state; return { dead: s.dead, card: s.hand.find((c) => window.__station.cards.some((x) => x.id === c.id && x.critical && x.judge))?.id, other: s.hand[0]?.id, right: s.pending?.judge.right[window.__case.id], options: s.pending?.judge.options }; });
  if (s.dead) { await wait(400); continue; }
  if (s.right) { await page.click(`[data-tray="${s.options.find((o) => o !== s.right)}"]`); await wait(300); if (n < 8) await shot('wrong'); await wait(500); await audit('correction'); continue; }
  if (!s.card && !s.other) break;
  const id = s.card ?? s.other;
  await page.click(`[data-card="${id}"]`); await page.click('[data-ask]'); await wait(400); if (n < 1) await shot('unsafe');
}
await wait(300);
if (await page.$('[data-resus]')) { await shot('dead'); await page.click('[data-resus]'); await wait(500); await shot('revived'); } else fail('never died');
}
console.log(problems.length ? `${problems.length} PROBLEMS` : 'no problems');
await browser.close();
process.exit(problems.length ? 1 : 0);
