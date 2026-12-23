# Scene

Code: `src/scene/index.ts` (API, input, camera loop), `patient.ts` (body, rig, hit proxies, target anchors), `head.ts` (face), `look.ts` (how each patient looks), `ward.ts`, `props.ts` (tools, guide rings, arrows, soul), `views.ts` (cameras, `bestView`), `sdf.ts` (meshing). All geometry is procedural.

## What a press reports
- Look reports regions: face, eyes, mouth, parotids, neck, hands, chest, abdomen, back, sacrum, shins.
- Hand, percuss, diaphragm and bell report the small target nearest the finger. In the gaps between them they report the region.
- Gown on: with the hand, his trunk and sleeves report `gown`. Only a drag counts, and it exposes him. A tap or hold just ruffles it and emits nothing. Other tools report the place underneath, with `ctx.exposed` false.
- Gown off: it lies folded at the foot of the bed. The hand on it puts it back on and emits `gown` again.
- `ctx` on a body action is the state when the finger went down. On a pose action it is the new state.
- `link` only joins targets of the same family (trunk, arms, head, legs). A wrist dragged up over the belly is still a `drag` with `dir: 'up'`.
- The dispenser always reports tool `hand`, gesture `tap`. It sends no `pressStart`; nor does the gown.
- Move: 0-18 degrees settles flat, 35-58 settles at 45, past 58 he sits forward. In between (19-34) the bed stays there and emits nothing until it settles.
- Left and right follow the screen: he rolls the way you push, from any view.
- `armsOut` lasts 20 s, breath effects 12 s. Neither runs out during a press.
- `setGuide` draws rings only on targets that are on show in the current view.

## Characters and professors
- `load(case, who)` picks the cast in `look.ts`. All share one rig, one set of anchors and proxies cut from their own body shape. Signs come from the case.
- Idle habits play only after 3.5 s without a touch, and never with reduced motion.
- `cheer(level, who?)` and `profPos(who)` drive the three professors (`profs.ts`). They show in side, foot and footLow, cast no shadow and never take a press. In portrait footLow the bed hides them, so `profPos().visible` is what to trust before drawing a bubble.

## Version 2: the limb, neck, spine and manikin stations
- More code: `acts.ts` (what he does when asked), `anatomy.ts` (new anchors, and which target a press means), `hands.ts` (finger poses), `dress.ts` (pyjamas, cuff, tourniquet, lumps, veins, ulcers).
- Call order: `setStation`, `load`, then `setPose(startPose)`. `load` shows the case's own lump.
- Meaning depends on tool, view, act and exposure, so neighbours never crowd each other: the hammer finds tendons, pin, cotton and fork find dermatomes, the hand finds joints. Femoral, popliteal and foot pulses answer only in cases that have them; mcp, pip and dip only in the hand station (sleeves, sitting). Thyroid lobes are felt from 'behind' while he sits.
- He presents himself for the tool: arms across the belly for the hammer, palms up for sensation, knees falling outward for the hammer and pulses. In 'feet' the soles face you, except with pin or fork.
- `field*` points exist only in 'head' and 'front', with the hand, during followFinger, fixate or fingerNose. Those acts last 60 s; the others 20 s. None runs out during a press.
- walk, tandem and romberg play once (about 7 s). `ctx.act` stays set for its 20 s, and any press puts him back on his spot first.
- `setAct` also moves him if he cannot do the act where he is (standing, flat or sitting). It does not emit a pose action; the UI sends that. A second fixate covers the other eye.
- `wiggle`: the finger turns back at least once and ends well short of the distance travelled. Only joints, lumps and field points wiggle. `path` lists every target passed, in order.
- `link` on the legs joins right with left only (ankleR to kneeL also folds the leg for FABER). On a lump, a slide to the rim is a link; an upward pull well past it is a drag.
- Dragging with Move while he sits on the edge or stands lays him back on the bed at that angle. sitEdge and standing are reached by asking.
- On the manikin the professors are hidden, and `cheer` and `react` do nothing.
- Exposure: 'gown' takes it off, 'sleeves' rolls them up, 'legs' takes the pyjama trousers off, 'none' does nothing. Shorts and Vivian's top always stay on.
- Vivian's hair is pinned up when out of bed or seen from behind.

## Checks
Run from the project root. All need `/usr/bin/google-chrome`.
- `node src/scene/check/targets.mjs [case[:character] ...] [--write]` presses every target with a real pointer, plus links, bed drags and touch, at 390x844 and 1440x900.
- `node src/scene/check/stations.mjs [station[:character[:case number]] ...] [--sizes] [--notes]` reads every step in `src/content` and does each hands-on part with a real pointer at both sizes.
- `node src/scene/check/sheet.mjs <out.png> <WxH> <columns> <shot> ...` makes one contact sheet of any pose, view, act and tool.
- `node src/scene/check/shoot.mjs <dir> [case] [filter]`, `lineup.mjs <dir>`, `characters.mjs <dir>`, `faces.mjs <dir>`, `ward.mjs <dir>` and `extras.mjs <dir>` take screenshots. `portraits.mjs` rewrites `public/patients/*.png`.
- `src/scene/demo.html` under `npm run dev` is a playground with `window.scene`.

<!-- table -->
## Which view reaches which target
Generated by `node src/scene/check/targets.mjs --write`. A view is listed when the target is on show, unobstructed and in the free part of the screen at both 390x844 and 1440x900 (gown off). "Best" is what `bestView()` suggests.

| Target | Best | supine | semi | sitForward | leftLateral | rightLateral |
|---|---|---|---|---|---|---|
| handrub | side | side, foot | side, foot | side, foot | side, foot | side, foot |
| gown | side | - | - | - | - | - |
| face | head | side, foot, footLow, kneel, head, back | side, foot, footLow, kneel, head, back | side, foot, footLow, kneel, head | footLow, kneel, head, chest, back | side, kneel, head, chest, back |
| eyes | head | side, foot, footLow, kneel, head, hands, back | side, foot, footLow, kneel, head, back | side, foot, footLow, kneel, head | footLow, kneel, head, chest | footLow, kneel, head, hands, chest |
| mouth | head | side, foot, footLow, kneel, head, hands | side, foot, footLow, kneel, head | foot, footLow, head | foot, footLow, kneel, hands, chest | foot, footLow, head, hands, chest |
| parotidR | head | side, foot, footLow, kneel, head, back | side, foot, footLow, kneel, head, back | side, foot, footLow, kneel, head | chest, back | hands, chest |
| parotidL | head | foot, footLow, head, hands | foot, footLow, head | foot, footLow, head | hands, chest | chest, back |
| neck | head | kneel, head, hands, back | side, foot, footLow, kneel, head, back | side, foot, footLow, kneel, head | kneel, head, chest, back | side, kneel, head, chest, back |
| trachea | head | side, foot, kneel, head, hands, back | side, foot, footLow, kneel, head, back | side, foot, footLow, kneel, head, chest | kneel, head, hands, chest | side, kneel, head, hands, chest |
| carotidR | head | side, kneel, head, back | side, foot, footLow, kneel, head, back | side, foot, footLow, kneel, head | head | kneel, head |
| carotidL | head | kneel, head, hands | side, foot, footLow, kneel, head | foot, footLow, kneel, head | kneel, head | side, foot, kneel, head |
| hands | hands | side, foot, kneel, hands, legs | side, foot, hands, legs | side, foot, footLow, kneel, hands, abdomen | foot, footLow, kneel, head, hands, chest, back | side, foot, kneel, hands, chest, back |
| wristR | hands | side, foot, hands, back | side, foot, footLow, hands | side, foot, footLow, kneel, hands, abdomen | foot, footLow, kneel, head, hands, chest | side, foot, kneel, hands, chest |
| wristL | hands | foot, kneel, hands | foot, footLow, kneel, hands | foot, footLow, hands, abdomen | foot, kneel, hands, chest | side, foot, footLow, kneel, head, hands, chest |
| chest | chest | side, foot, footLow, kneel, hands, chest, back | side, foot, footLow, kneel, hands, chest, back | side, foot, footLow, kneel, chest | side, foot, kneel, chest, abdomen | side, foot, kneel, chest, abdomen |
| aortic | chest | side, foot, footLow, kneel, chest, back | side, foot, footLow, kneel, chest, back | side, foot, footLow, kneel, chest | kneel, chest, abdomen | side, foot, kneel, chest, abdomen |
| pulmonary | chest | side, foot, footLow, kneel, hands, chest, back | side, foot, footLow, kneel, chest, back | side, foot, footLow, kneel, chest | kneel, chest, abdomen | side, foot, kneel, chest, abdomen |
| tricuspid | chest | side, foot, footLow, kneel, hands, chest, back | side, foot, footLow, kneel, hands, chest | side, foot, footLow, kneel, chest | foot, kneel, chest, abdomen | side, foot, kneel, chest, abdomen |
| mitral | chest | foot, footLow, kneel, hands, chest, abdomen | foot, footLow, kneel, hands, chest, abdomen | foot, footLow, chest, abdomen | kneel, chest, abdomen | side, foot, footLow, kneel, chest, abdomen |
| parasternal | chest | side, foot, footLow, kneel, hands, chest, back | side, foot, footLow, kneel, hands, chest | side, foot, footLow, kneel, chest | foot, kneel, chest, abdomen | side, foot, kneel, chest, abdomen |
| antUpperR | chest | side, foot, kneel, chest, back | side, foot, footLow, kneel, chest, back | side, foot, footLow, kneel, chest | kneel, chest, abdomen | side, kneel, chest, abdomen |
| antUpperL | chest | foot, kneel, chest, back | side, foot, footLow, kneel, chest | side, foot, footLow, kneel, chest | kneel, chest, abdomen | side, foot, kneel, chest, abdomen |
| antLowerR | chest | side, foot, footLow, kneel, chest, back | side, foot, footLow, kneel, hands, chest, back | foot, footLow, kneel, chest | foot, footLow, kneel, chest, abdomen | kneel, chest, abdomen |
| antLowerL | chest | side, foot, footLow, kneel, hands, chest | side, foot, footLow, kneel, hands, chest | side, foot, footLow, chest | foot, kneel, chest, abdomen | side, foot, footLow, kneel, chest, abdomen |
| axillaR | chest | side, foot, footLow, kneel, chest, back | side, foot, footLow, kneel, hands, chest, back | foot, footLow, chest | side, foot, footLow, kneel, chest, abdomen | kneel, chest, abdomen |
| axillaL | chest | foot, footLow, kneel, chest | foot, footLow, hands, chest | - | kneel, chest, abdomen | side, foot, footLow, kneel, chest, abdomen |
| back | back | - | back | back | side, foot, back | back |
| postUpperR | back | - | back | back | side, back | back |
| postUpperL | back | - | - | back | back | back |
| postMidR | back | - | back | back | side, foot, back | back |
| postMidL | back | - | - | back | back | back |
| postBaseR | back | - | - | back | side, foot, footLow, back | back |
| postBaseL | back | - | - | back | back | back |
| sacrum | back | - | - | back | foot, footLow, back | back |
| abdomen | abdomen | side, foot, footLow, kneel, abdomen, back | side, foot, footLow, kneel, hands, abdomen, back | kneel | kneel, abdomen, back | kneel, abdomen, back |
| rhc | abdomen | side, foot, footLow, kneel, abdomen, back | side, foot, footLow, kneel, abdomen, back | foot, footLow, hands, abdomen | foot, footLow, kneel, abdomen | kneel, chest, abdomen |
| epigastric | abdomen | side, foot, footLow, kneel, abdomen, back | side, foot, footLow, kneel, hands, abdomen | side, foot, footLow, kneel, hands, abdomen | foot, kneel, chest, abdomen | kneel, chest, abdomen |
| lhc | abdomen | side, foot, footLow, kneel, chest, abdomen | foot, footLow, kneel, hands, abdomen | foot, footLow, hands, abdomen | kneel, chest, abdomen | side, foot, kneel, abdomen |
| lumbarR | abdomen | side, foot, footLow, kneel, abdomen, back | side, foot, footLow, kneel, abdomen, back | - | foot, kneel, abdomen | kneel, abdomen |
| umbilical | abdomen | side, foot, footLow, kneel, abdomen | side, foot, footLow, kneel, hands, abdomen | kneel | kneel, abdomen | kneel, abdomen |
| lumbarL | abdomen | side, foot, footLow, kneel, abdomen | foot, footLow, kneel, hands, abdomen | - | kneel, abdomen | side, foot, kneel, abdomen |
| rif | abdomen | side, foot, footLow, kneel, abdomen, back | side, foot, footLow, kneel, hands, abdomen, back | - | kneel, abdomen | kneel, abdomen |
| suprapubic | abdomen | side, foot, footLow, kneel, abdomen, back | side, foot, footLow, kneel, hands, abdomen | - | kneel, abdomen | kneel, abdomen |
| lif | abdomen | foot, footLow, kneel, abdomen | foot, footLow, kneel, hands, abdomen | - | kneel, abdomen | kneel, abdomen |
| flankR | abdomen | side, foot, footLow, kneel, abdomen, back | side, foot, footLow, kneel, abdomen, back | - | side, foot, footLow, kneel, abdomen, back | - |
| flankL | abdomen | foot, footLow, abdomen | foot, footLow, abdomen | hands | kneel | side, foot, footLow, kneel, abdomen, back |
| renalR | abdomen | side, foot, footLow, kneel, abdomen, back | side, foot, footLow, kneel, abdomen, back | kneel, hands | foot, kneel, abdomen | kneel, abdomen |
| renalL | abdomen | side, foot, footLow, kneel, abdomen, back | side, foot, footLow, kneel, hands, abdomen | kneel | kneel, abdomen | side, foot, kneel, abdomen |
| shinR | legs | side, foot, legs | side, foot, legs | side, foot, legs | side, foot, legs | side, foot, legs |
| shinL | legs | side, foot, legs | side, foot, legs | side, foot, legs | side, foot, legs | side, foot, legs |
