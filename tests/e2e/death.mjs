// Normal and Hard on the real ward: three unsafe acts, flatline, resuscitate; and the examiner stopping you.
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
for (const [W, H, level] of [[1440, 900, 'ward'], [390, 844, 'exam']]) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const wait = (ms) => page.waitForTimeout(ms), shot = (n) => page.screenshot({ path: `shots/${level}-${n}.png` });
  const pos = (t) => page.evaluate((t) => window.__scene.screenPos(t), t);
  await page.goto('http://localhost:5199/'); await wait(1500); await shot('home');
  await page.click('[data-station=cvs]'); await page.click(`[data-level=${level}]`); await page.click('[data-begin]');
  if (await page.$('.coach')) await page.click('text=Skip'); await wait(2500); await shot('start');
  await page.keyboard.press('2');
  await page.click('[data-act=view]'); await page.click('[data-view=hands]'); await wait(2000);
  let p = await pos('wristR'); await page.mouse.move(p.x, p.y); await page.mouse.down(); await wait(700); await page.mouse.up(); await wait(500); await shot('unsafe');
  await page.click('[data-act=view]'); await page.click('[data-view=head]'); await wait(2000);
  for (let i = 0; i < 2; i++) {
    const a = await pos('carotidR'), b = await pos('carotidL');
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await wait(150); await page.mouse.move(b.x, b.y, { steps: 10 }); await wait(150); await page.mouse.up(); await wait(900);
    await shot('carotid' + i);
  }
  await wait(5000); await shot('dead'); console.log(level, (await page.innerText('.layer')).replace(/\n+/g, ' | ').slice(0, 260));
  if (level === 'ward') { await page.click('text=Resuscitate'); await wait(4500); await shot('revived'); console.log('panel open after revive:', !!(await page.$('.layer > *'))); }
  await page.close();
}
console.log(errors.length ? errors : 'no console errors'); await browser.close();
