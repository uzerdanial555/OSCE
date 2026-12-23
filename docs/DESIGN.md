# Three Hearts: design

A 3D bedside game that tests NUS physical-exam OSCE routines. The student examines the patient from memory. Nothing on screen names or highlights the next step.

## Loop
Ward (pick a patient) -> examiner's card (stem) -> examine -> "Finish" -> present findings + diagnosis (bonus) -> debrief (mark sheet) -> weak steps come back as "patients paging you" drills.

## Hands-on controls (one finger or mouse)
- look: hold on a region to inspect it. hand: hold to palpate or time a pulse, drag up on the wrist for a collapsing pulse, drag one wrist to the other to compare. percuss: tap. diaphragm / bell: hold to listen.
- move: drag anywhere on patient or bed. Up/down raises or lowers the backrest (0-60 degrees shown live; release within 38-52 snaps to 45 = semi; 0-15 = supine; past 60 = sitForward with a pillow). Left/right rolls him to a lateral position (from flat or 45). Arrows show the four directions, always all four.
- The hand-rub dispenser stands by the bed in every view that can show it, and is always reachable in 'side'.
- Gown: drag it with the hand (any direction) to expose the chest and abdomen. Shorts always stay on. No nipples or genital detail: he is a stylised vinyl-toy mannequin, dignified and adult.
- Camera: preset views only, no orbit. Dense areas get a close view so targets are at least 44 px on a 390 px wide phone.
- Landmarks are never marked. While touching, a small tag shows only the body part's plain name.
- Timed holds: the clock runs x10 for wrist and chest-watching (3 s = 30 s) and real time elsewhere. It only counts up; it never shows the required time.

## Look
A quiet night ward. One warm pool of light on the bed, deep green curtains falling into shadow, city windows far behind. Rounded vinyl-toy patient with an expressive face (brows, lids, mouth, eyes that follow the touch). Everything he feels shows: winces, giggles when tickled, shivers if left exposed, sighs when the student dithers.
UI borrows from the examiner's clipboard: off-white mark sheet, ruled rows, pen ticks and red-pen notes, rubber-stamp grade. HUD is small and sits on the dark scene.
Colours: curtain #17453F, night #0B1F24, linen #F1F3EC, gown #8DB9D8, heart #E8464E, rub-yellow #F4C542, ink #1C2B3A.
Type: Bricolage Grotesque (display), Atkinson Hyperlegible (text), bundled with @fontsource. No emoji as icons; draw simple SVG.
Writing: plain, dry, a bit funny. Sentence case.

## Rules
- Hearts are lost only for UnsafeCode acts. Forgotten steps cost completion, shown in the debrief only.
- ward: 0 hearts -> cartoon flatline -> why each heart went -> "Resuscitate" refills to 1 heart and continues; that run is capped at grade C. exam: 0 hearts or 8 minutes -> "The examiner stops you".
- step = 100 x combo (max x5). outOfFlow = 50, combo resets to 1. notYet and stray reset combo to 1, no points. unsafe: -1 heart, combo 1.
- Hint (practice and ward): first press nudge (-25), second press tip (-50); any tip caps the grade at A.
- Missing a critical step caps the grade at B.
- "Finish" is always available. The student must decide he is done.
- Say in the About panel: gestures rehearse the routine, not real technique; sounds are schematic; the checklist is NUS FCP AY25.

## Difficulty (added on request; overrides anything above that conflicts)
Picked before each patient, remembered per device.
- Easy (mode 'practice'): a guide strip always shows the next step's label and tip, plus what to do in game terms ("Pick the hand. Hold the wrist until the clock reads 30 s"). The target glows, the tool to pick and the view to use pulse. No hearts are lost; an unsafe act explains itself. Grade capped at B.
- Normal (mode 'ward'): shows the current section name and steps left in it, nothing else. Hint button: first press nudge (-25), second press label + tip + glow (-50, caps at A). Three hearts, death, resuscitate.
- Hard (mode 'exam'): no hints, sections, or feedback. 8 minutes. Three hearts, then the examiner stops you.
Best grades are kept per station and per difficulty.

## Flow change (added on request; overrides anything above that conflicts)
1. The first screen asks "Which system today?": Cardio, Resp, Abdo. One run = one system = one patient. Then difficulty, then the examiner's card.
2. "Offer" phrases leave the phrase drawer. They are played after Finish, as the swipe round: examiner says "To complete my examination, I would like to..." and one card at a time flies in. Swipe right / press Right = Offer. Swipe left / press Left = Skip. Two 44 px+ buttons do the same. Deck = this station's offers plus decoys from the other Offer phrases, shuffled, 10-12 cards.
   - A right offer dispatches the normal SpeechAction, so its step completes and scores with combo. A wrong offer is a stray. Skipping a real one leaves the step missed; correctly skipping a decoy gives +25 and keeps the combo.
   - Easy: untimed, each miss explained in one line. Normal: 5 s a card, instant right/wrong stamp. Hard: 3 s a card, no feedback until the debrief. No hearts at stake.
   - It should feel fast and tactile: cards tilt with the drag, stamp OFFER / SKIP, examiner nods or raises an eyebrow.
3. Order at the end: Finish -> swipe round -> findings and diagnosis -> debrief.
4. While examining, the guide, section count and Finish prompt ignore offers.

## Characters (added on request)
The student picks who plays the patient. The case (history, signs, diagnosis) is unchanged; the character is a simulated patient acting it.
- regular: the case's own look, a notch cuter.
- vivian: 44, glamorous and self-assured. Styled long wavy hair, defined brows, lashes, lipstick, small earrings, elegant womanly figure. Under the gown she wears a plain full-coverage sports top and shorts, which always stay on.
- marcus: 32, handsome, strong jaw, good hair, light stubble, broad shoulders, clearly defined chest and abs, shorts.
- mochi: an original fluffy cat person: big ears that twitch, tail, whiskers, muzzle, cream-and-ginger fur, pink toe beans, shorts. Purrs instead of giggling.
Tone: attractive or adorable, never sexualised. No suggestive poses, expressions, camera angles or reactions; being examined gets the same reactions as everyone else. All are adults.
Signs (icterus, clubbing, red palms, distension and so on) must still read on every character.

# Version 2: all 19 stations on the NUS sheet
Contract: src/types.ts. Groups on the ward board: Medical (cvs, resp, abdo, thyroid, posturalbp), Neuro (cranial, ulneuro, llneuro), Joints (hand, spine), Surgical (breast, arterial, venous, hernia, lumps), Talking (history, badl, iadl, amt).
- One pattern covers most new steps: ask him to do something (phrase with an `act`), then look at or handle the right place while he does it (Match.act).
- Tone = phrase 'goFloppy' (act relax) then wiggle the joint on each side. Power = phrase 'resistMe' (act resist) then wiggle the joint on each side: back and forth covers both directions.
- Reflexes = hammer tap on the tendon, both sides, back to back. He jerks. If absent, phrase 'clenchTeeth' (act clench) and repeat.
- Sensation = cotton or pin taps on matching left and right dermatomes, back to back.
- Eye movements = phrase 'followFinger' then one hand drag through all four field points. His eyes follow the finger.
- Pupils = torch hold on each eye; swinging = torch link from eye to eye.
- Time passing = hold the wall clock.
- 'both sides' always means pairs.
- Breast and hernia use a plain grey-green skills-lab manikin with moulded, featureless training surfaces and shorts. No character, no flirting, clinical tone. The character picker is hidden there.
- Talking stations: topic cards fan out face up, mixed with decoys. Drag a card onto the patient to ask it; he answers aloud in a speech bubble; then drop his answer in the right tray (Independent / Assistance / Dependent and so on). Order is soft. Same hearts, hints and grades. Rude or irrelevant cards cost combo.
- The first screen stays "Which system today?", grouped, short and scannable on a phone.

## Ward and professors (added on request)
Warm golden-evening ward. Three cartoon professors at the back (checks, stripes, redtie) encourage the student through scene.cheer and slips in src/ui/profs.ts. They never flirt, hint or scold. They stay in every station, manikin ones included.
Phrases may carry `pose` (he moves there) and `plain` (manikin wording); cases may carry `replies`.
