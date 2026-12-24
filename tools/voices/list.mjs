// Lists every spoken line in the game into tools/voices/lines.json. Run: node tools/voices/list.mjs
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { allSpoken } = await vite.ssrLoadModule('/src/ui/script.ts');
const lines = allSpoken();
writeFileSync('tools/voices/lines.json', JSON.stringify(lines, null, 1) + '\n');
const by = {}; for (const l of lines) by[l.who] = (by[l.who] ?? 0) + 1;
console.log(lines.length, 'lines', by, lines.reduce((n, l) => n + l.text.length, 0), 'characters');
await vite.close();
