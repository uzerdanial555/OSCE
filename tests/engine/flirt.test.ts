import { expect, it } from 'vitest';
import { ALL_LINES, flirt, resetFlirt } from '../../src/ui/flirt';
import { STATIONS } from '../../src/content';
it('keeps a gap between lines and never repeats one', () => {
  resetFlirt();
  const seen: string[] = [];
  for (let t = 10_000; t < 4_000_000; t += 1000) { const l = flirt('mochi', 'pulse', t, () => 0.1); if (l) seen.push(l); }
  expect(new Set(seen).size).toBe(seen.length);
  resetFlirt();
  expect(flirt('regular', 'greet', 10_000)).toBeTruthy();
  expect(flirt('regular', 'idle', 12_000)).toBeNull();
});
it('no line mentions a finding from the pools', () => {
  const pool = STATIONS.flatMap((s) => [...s.findingPool, ...s.diagnosisPool]).map((x) => x.toLowerCase());
  for (const l of ALL_LINES) for (const f of pool) expect(l.toLowerCase()).not.toContain(f);
});
