# Task for Antigravity: body images and flip animation

Read `CLAUDE.md` first. Talk to the user in Turkish. Code and commits in English.
Do not touch `public/models/muscles.glb`, `src/assets/*.svg` or `src/data/*`.

## Where things are

- `render.html` + `src/render/renderMaps.ts`: a dev-only page. Open
  `http://localhost:5174/render.html` while `npm run dev -- --port 5174` runs. It renders
  the 3D model once (front, back) and saves into `public/maps/`:
  - `<view>-lg.webp` (1200x2400) and `<view>-sm.webp` (480x960): shaded body, transparent background.
  - `<view>-<size>-id.png`: R = visible muscle index (1-based order of `src/data/muscles.json`),
    G = deep muscle index. These must stay pixel-aligned with the images.
  - Saving goes through the dev middleware in `vite.config.ts` (`/__kas/save`).
- `src/render/muscleShader.ts`, `src/render/head.ts`: material look and the sculpted head.
- `src/components/BodyAtlas.tsx`: shows one view, recolours muscles by level and turns taps into muscle ids.
- `src/map/MapScreen.tsx`: front/back flip card (CSS rotateY), swipe to flip, flip button.

## What to do

1. **Images.** The look we want: an anatomy illustration on a near-black background
   (dark theme default `--bg: #08090a`). That means high-contrast greyscale, darker muscle
   bellies, light tendons and bones, clean dark ink lines between muscles, and visible
   fibre direction. Tune `stylize()`, the lights and the materials in `renderMaps.ts`, then
   regenerate. Known issues:
   - the ink lines are jagged around the obliques and serratus;
   - the head is a plain mannequin;
   - there is a gap between the head and the neck at the back.
   Use only our own model and code. Do not copy art from other apps.
2. **Animation.**
   - Polish the front/back flip in `MapScreen.tsx`: depth, a slight scale, and a shadow during the turn.
   - Add a soft pulse or glow when a muscle is selected (`BodyAtlas`).
   - Make the panel enter smoothly.
   - Respect `prefers-reduced-motion`.
   - Keep 60 fps on phones: animate transform and opacity only.
3. Keep the colour rule: red 7-10 (`--m-high`), orange 4-6 (`--m-mid`), yellow 1-3 (`--m-low`), grey for none.
   No hard-coded colours or text: use CSS variables and i18n keys.

## Done when

- `npm run check` passes.
- Tapping each of the 34 muscles on both views selects the right one.
- Screenshots of front and back go in `docs/screens/`.
- Commit on a new branch `antigravity/visuals`. Do not push.
