# Three Hearts

3D OSCE practice game for NUS Year 2 medical students. Three.js + Vite + vanilla TypeScript, no backend. Live at https://three-hearts-osce.vercel.app; every push to `main` deploys there.

Read `docs/HANDOFF.md` first: history, decisions and open work. Then `docs/DESIGN.md` (where sections conflict, later ones win) and, for 3D work, `docs/SCENE.md`.

## Commands
- `npm install`, `npm run dev`, `npm test`, `npm run build` (type-check + build). Run test and build before every push.
- Bot that plays a station with real pointer input: start `npx vite --port 5199 --strictPort`, then `node tests/e2e/play.mjs hand 390 844 mochi` (station, width, height, patient). It needs Chrome: set `CHROME` to its path. Saving a file during a run reloads the page and breaks the run.
- After changing any spoken line: `node tools/voices/list.mjs` (a test fails otherwise).

## Map
- `src/types.ts` the contract between all parts. Change it on purpose, then fix every user of it.
- `src/content` stations, patients, phrases (data only). `src/content/talk` history, BADL, IADL, AMT.
- `src/engine` rules, score, hearts, guide, drills. No DOM, no 3D.
- `src/scene` ward, patients, poses, tools, hit areas. `src/audio` sounds made in code.
- `src/ui` screens; `cast.ts` patients and pronouns, `flirt.ts` lines, `profs.ts` professors, `voices.ts` clips.

## Rules that must hold
- Station steps come from the NUS FCP checklist (AY25). Never invent, drop or reword a step without the sheet.
- Normal and Hard never reveal the next step. The phrase drawer is the same for every station in a group.
- Hearts are lost only for unsafe acts. Forgotten steps cost points and show in the mark sheet.
- A sensible order is never punished. `after` is only for real prerequisites.
- Every listed finding must be discoverable; every true finding in the pool must be listed.
- Flirting is PG-13, never explicit, never a hint and never a false clinical sign. It has an off switch.
- Breast and hernia use the plain manikin: no characters, no flirting, no jokes, no professors.
- Shorts, and Vivian's sports top, stay on. Professors only encourage: no flirting, no real names, no cloned voices.
- Touch targets aim for 44 px on a 390 px wide phone.
- Plain, dry, slightly funny wording in sentence case.
