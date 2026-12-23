// Usage: node src/scene/check/portraits.mjs   Writes the picker faces to public/patients/*.png (256 px, transparent).
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('public/patients', { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } }); page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/scene/demo.html?bare&hold`); await page.waitForFunction('window.ready');
for (const who of ['regular', 'vivian', 'marcus', 'mochi']) {
  const url = await page.evaluate(async (w) => {
    const { Patient } = await import('/src/scene/patient.ts'), T = await import('/src/scene/check/three.ts');
    const p = new Patient(cases.find((c) => c.id === 'cvs-normal'), w); p.goalBack = 78; p.back = 78; p.setArm('rest'); p.snap();
    const s = new T.Scene(); s.add(p.group); const h = p.headWorld, cam = new T.PerspectiveCamera(24, 1, 0.1, 10);
    for (let i = 0; i < 40; i++) p.update(0.05, 0, h.clone().add(new T.Vector3(0.05, 0.02, 1.5)), 0);
    cam.position.copy(p.headWorld).add(new T.Vector3(-0.22, 0.06, 1)); cam.lookAt(p.headWorld.add(new T.Vector3(0, w === 'mochi' ? 0.012 : -0.012, 0)));
    const key = new T.DirectionalLight('#FFF0DC', 2.5); key.position.set(-1.2, 2, 2.4); const rim = new T.DirectionalLight('#8FC6E8', 2.2); rim.position.set(2, 1.5, -1); s.add(key, rim, new T.HemisphereLight('#DCEFF2', '#6A5A50', 1.5));
    const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(512, 512, false); r.toneMapping = T.NeutralToneMapping; r.render(s, cam);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, 256, 256); r.dispose(); return c.toDataURL('image/png');
  }, who);
  writeFileSync(`public/patients/${who}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
for (const who of ['checks', 'stripes', 'redtie']) {
  const url = await page.evaluate(async (w) => {
    const { Prof } = await import('/src/scene/profs.ts'), T = await import('/src/scene/check/three.ts');
    const p = new Prof(w, 0.7), s = new T.Scene(); s.add(p.group); for (let i = 0; i < 60; i++) p.update(0.05, -0.12); if (w === 'redtie') { p.cheer(1); for (let i = 0; i < 27; i++) p.update(0.05, -0.12); } p.blink = 1; p.update(0.001, -0.12); p.head.rotation.set(0.03, 0.02, -0.03); s.updateMatrixWorld(true);
    const c0 = p.head.getWorldPosition(new T.Vector3()), cam = new T.PerspectiveCamera(24, 1, 0.1, 10); cam.position.copy(c0).add(new T.Vector3(-0.12, 0.05, 1.12)); cam.lookAt(c0.add(new T.Vector3(0, -0.03, 0)));
    const key = new T.DirectionalLight('#FFF0DC', 2.5); key.position.set(-1.2, 2, 2.4); const rim = new T.DirectionalLight('#FFB469', 2); rim.position.set(2, 1.5, -1); s.add(key, rim, new T.HemisphereLight('#FFF1E0', '#6A5A50', 1.6));
    const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(512, 512, false); r.toneMapping = T.NeutralToneMapping; r.render(s, cam);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, 256, 256); r.dispose(); return c.toDataURL('image/png');
  }, who);
  writeFileSync(`public/patients/prof-${who}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close(); await server.close();
