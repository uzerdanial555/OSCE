# Three Hearts

A 3D bedside game for practising physical-examination OSCEs. Pick a system, pick a difficulty, and examine the patient with your own hands: hold the wrist to count a pulse, drag the bed to 45 degrees, roll him over and find the murmur.

The routines follow the NUS Yong Loo Lin FCP checklists (AY25): Cardiovascular (31 steps), Respiratory (30) and Abdominal (30).

## Difficulty
- **Easy**: shows each next step and lights up where to go. No hearts lost, best grade B.
- **Normal**: shows the section and how many steps are left. Hints cost points. Three hearts.
- **Hard**: nothing. Eight minutes, three hearts, then the examiner stops you.

## Run it
```
npm install
npm run dev
npm test
npm run build
```

## Deploy
Import this repo in Vercel. `vercel.json` already sets the framework, build command and output folder. No environment variables, no backend; progress is kept in the browser.

## Where things are
- `src/content` the checklists, patients, phrases. Edit these to change steps or add a station.
- `src/engine` the rules: what counts, hearts, score, drills. No 3D in here, fully tested.
- `src/scene` the ward and patient (Three.js, all shapes made in code).
- `src/audio` heart, breath and percussion sounds (made in code).
- `src/ui` the screens.
- `docs` design notes and the agents' design debate.
- `tests/e2e/play.mjs` a bot that plays a whole station with real pointer input.

The gestures rehearse the routine, not real technique. The sounds are schematic. Not a substitute for practising on people.
