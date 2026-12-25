# How the body plates get their look

Open `http://localhost:5174/render.html` while the dev server runs. It writes `public/maps/`.

- `src/render/renderMaps.ts`: loads the model, poses it (3/4 turn) and renders the buffers.
- `src/render/paint.ts`: paints the plate from those buffers. One smooth region per muscle, black ink
  borders, a lit belly that darkens toward the edges, fibre strokes, pale fascia (abs grid, straps),
  and lines for the heads the model merges (quads, calves, hamstrings).
- `src/render/head.ts`: the sculpted head and its drawn detail.

The `-id.png` maps come from the same regions, so taps match the drawn borders. Front and back
together must contain all 34 muscle ids.

## Painted plates

The plates in `public/maps/` are no longer the raw render. Our render is the template, an image model
repaints it one muscle group at a time, and the parts are blended back. Work files live in `.art/` (ignored by git).
Saving from `render.html` overwrites the painted plates; copy its `*-xl*` output to `.art/src/` and rerun the steps.

1. `node scripts/plates/warp.mjs`: athletic proportions, applied to the plate and the muscle ids together.
2. `node scripts/plates/crops.mjs`: one template per muscle group in `.art/in/`.
3. Repaint each crop into `.art/out/` with the same file name. A missing part falls back to our render.
4. `node scripts/plates/compose.mjs`, then `node scripts/plates/export.mjs`.
5. Optional second round for parts that need another pass (hands, abs): `crops2.mjs` cuts them into `.art/in2/`, the repainted
   files go to `.art/out2/`, `palm.mjs` builds the front-left palm from the mirrored right one, `layer2.mjs` lays them over the
   blend (hands bring their own outline), then run `export.mjs` again.
6. Legs (`.art/out3`, `.art/out4`): both legs are redrawn as one picture per view, so joints and proportions stay right.
   `legs-in.mjs` cuts the input, `legs-detail.mjs` scales the chosen drawing and lays the detail repaints over it,
   `legs-marks.mjs` holds hand-placed lines per muscle, `legs.mjs` grows them to the contour lines (muscle map) and blends
   the legs under the trunk. `export.mjs` uses the latest stage it finds.
7. `balance.mjs` sets the proportions (narrower trunk, bigger legs) and `hands-turn.mjs` turns the hands to a relaxed stance.
   Both move art, outline and muscle ids together.
8. `physique.mjs` gives the V shape (shoulders, lats, waist) and mirrors the six-pack. `export.mjs` softens the contour lines
   and evens out the light.
9. `repaint.mjs` puts the final figure in: both views repainted in one calm style by Gemini's image tool over our own plate
   (`.art/out8/{front,back}.jpeg`). Outline and ids still fit, hands are plain skin, and `export.mjs` leaves its light alone.

## Exercise videos

New clips are rendered by our own mannequin in `scripts/mannequin`: MakeHuman's body (CC0), posed by code, so the form is exact
and the glowing muscles follow the scores. One entry per exercise in `moves.js`, `more.js` and `variants.js` (families: one press, squat, hinge, curl or pulldown builder makes many variations) (muscles, camera, equipment, pose from start to end);
`kit.js` has the helpers (trunk, leg, hand, barbell, dumbbell, bench).

1. `node scripts/mannequin/render.mjs --sheet out.png <move>:0,<move>:0.25,<move>:0.47` shows a few moments side by side. Check form, grip and floor contact.
2. `node scripts/mannequin/render.mjs <move> .art/clips/<move>.mp4` renders the clip.
3. `node scripts/make-video.mjs .art/clips/<move>.mp4 <exercise_id> 0+4` adds it to the app.

MakeHuman's six files live in `.art/mh` (not in git): base.obj, default.mhskel, default_weights.mhw and three .target files, from
https://github.com/makehumancommunity/makehuman under makehuman/data.

The first 13 clips came from Gemini's video tool, checked frame by frame: barbell_curl, barbell_row, bench_press, crunch, dumbbell_curl,
lat_pulldown, lateral_raise, leg_extension, lying_leg_curl, push_up, seated_cable_row, seated_dumbbell_press, triceps_pushdown.
