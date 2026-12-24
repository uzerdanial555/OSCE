# Handoff (24 December 2026)

Built in a Claude chat, continued in Claude Code. `main` is complete and live. The old `stations` branch was merged and is not needed.

## What exists
- All 19 stations. Medical: cvs, resp, abdo, thyroid, posturalbp. Neuro: cranial, ulneuro, llneuro. Joints: hand, spine. Surgical: breast, arterial, venous, hernia, lumps. Talking: history, badl, iadl, amt.
- Easy (guided, no hearts lost, best grade B), Normal (section name, paid hints, 3 hearts, resuscitate), Hard (nothing, 8 minutes). In code these are `practice`, `ward`, `exam`; `drill` replays weak steps.
- Order of a run: pick a system, difficulty, who plays the patient, examine, swipe the offers, present findings, mark sheet.
- Patients: regular, Vivian, Marcus, Mochi. Golden-evening ward. Three cartoon professors.

## Decisions and why
- **Hands-on, not multiple choice.** Tool + body part + gesture. A phrase drawer that never changes with the station keeps "ask him to…" from being a giveaway.
- **Order is a dependency graph**, because the sheet allows variation.
- **Cartoon death stays** on Normal; Hard ends with "The examiner stops you".
- **Offers are a swipe round** after the exam, mixed with decoys. `src/engine/offers.ts` and `fairOffers` keep sensible offers from being called wrong.
- **Pronouns** switch for Vivian in `cast.ts`. "he/she" on the sheet means the student and is left alone.
- **AMT**: the points on the sheet add up to 11. The memory phrase scores only at recall, which gives 10.

## Checked
- 315 unit tests. In them, a bot follows the guide through every hands-on station and every patient to 100%.
- Each station was played once on Easy in a real browser. Normal and Hard: start, hints, death and resuscitate only.
- A separate review agent compared all content with the sheet and its fixes are in. No clinician has checked it.

## Not checked
- A real phone: speed, touch feel and sound.
- Heart, breath, bowel and Korotkoff sounds. They are synthesised and nobody has listened critically.

## Open work
1. **Voices.** Playback works, but no clips are recorded (`public/voices/manifest.json` is empty). On the Mac with Phosphene open and Speech installed: `python3 tools/voices/make_voices.py --sample`, listen, adjust `VOICES` in that script, run it without `--sample`, commit `public/voices`. 892 lines, about 40 minutes of speech. Use ready-made voices only.
2. Patients' answers in the talking stations have no voice yet (`src/ui/talk.ts` does not call `sayAloud`).
3. Big toe, dorsalis pedis, S1 and T1 are 32-39 px on a phone.
4. Talking stations have no drills: `createTalk` cannot start partway.
5. Power testing gives one grade per joint, not one per direction.
6. For a clinician: the femoral hernia is shown as reducible; the papilloma case does not mark a skipped discharge question.

The NUS checklist PDF is not in this repo because the repo is public. Ask for it before editing steps.
