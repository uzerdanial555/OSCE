# Three Hearts

A 3D bedside game for practising OSCEs. Pick a system, pick who plays the patient, and examine them with your own hands: hold the wrist to count a pulse, swing the hammer, draw the H, drag the bed to 45 degrees and find the murmur.

It covers all 19 stations on the NUS Yong Loo Lin FCP checklists (AY25):
- **Medical**: cardiovascular, respiratory, abdomen, thyroid, postural BP
- **Neuro**: cranial nerves and cerebellar, upper limb, lower limb
- **Joints**: hand, spine
- **Surgical**: breast and axilla, arterial, venous, inguinal hernia, lumps
- **Talking**: history, basic ADL, instrumental ADL, abbreviated mental test

The patient can be a regular, Vivian, Marcus or Mochi the cat, and flirts back unless you switch it off. Breast and hernia use a plain skills-lab manikin. Three cartoon professors cheer you on.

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

## Voices
The patients and professors can speak. Recordings are made on a Mac with [Phosphene](https://github.com/mrbizarro/Phosphene) (Qwen3-TTS, free, offline) using its ready-made voices:
```
python3 tools/voices/make_voices.py --sample   # one line per voice
python3 tools/voices/make_voices.py            # all of them; carries on where it left off
```
Clips land in `public/voices`. Commit and push them and the game speaks. Without clips it stays text only. After changing any line, run `node tools/voices/list.mjs`.

## Where things are
- `src/content` the checklists, patients, phrases. Edit these to change steps or add a station.
- `src/engine` the rules: what counts, hearts, score, drills. No 3D in here, fully tested.
- `src/scene` the ward and patient (Three.js, all shapes made in code).
- `src/audio` heart, breath and percussion sounds (made in code).
- `src/ui` the screens.
- `docs` design notes and the agents' design debate.
- `tests/e2e/play.mjs` a bot that plays any station with real pointer input: `node tests/e2e/play.mjs hand 390 844`.

The gestures rehearse the routine, not real technique. The sounds are schematic. Not a substitute for practising on people.
