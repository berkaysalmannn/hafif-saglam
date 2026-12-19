# How the body plates get their look

Open `http://localhost:5174/render.html` while the dev server runs. It writes `public/maps/`.

- `src/render/renderMaps.ts`: loads the model, poses it (3/4 turn) and renders the buffers.
- `src/render/paint.ts`: paints the plate from those buffers. One smooth region per muscle, black ink
  borders, a lit belly that darkens toward the edges, fibre strokes, pale fascia (abs grid, straps),
  and lines for the heads the model merges (quads, calves, hamstrings).
- `src/render/head.ts`: the sculpted head and its drawn detail.

The `-id.png` maps come from the same regions, so taps match the drawn borders. Front and back
together must contain all 34 muscle ids.
