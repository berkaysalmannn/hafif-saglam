# MuscleDex: Gym Workout Plan

A muscle map, 355 exercises and a weekly training plan. Runs in the browser and on Android, works offline, no account and no server.

<p>
  <img src="docs/screens/map.png" width="24%" alt="Body map with the chest selected" />
  <img src="docs/screens/exercise.png" width="24%" alt="Exercise page with muscle scores" />
  <img src="docs/screens/program.png" width="24%" alt="Weekly program" />
  <img src="docs/screens/volume.png" width="24%" alt="Weekly muscle volume" />
</p>

- Tap a muscle, front or back, to see the exercises that train it.
- Form videos for the main lifts, more are added over time.
- Every exercise has steps, common mistakes, variations and a coloured muscle map.
- Log workouts: weight and reps per set, a rest timer, last time's numbers, your history and your best set per exercise.
- Start from a ready-made program (full body, home, upper/lower, push/pull/legs) or plan your own week, reorder by dragging, and see how many sets each muscle gets.
- Turkish, English, Spanish, German, French and Brazilian Portuguese.
- Weekly muscle load in effective sets: set share, reps in reserve (RIR) and training days all count.
- Light and dark themes. Programs and history export to PDF, and everything backs up to one JSON file.

Muscle scores (1-10) are editorial estimates, not measurements, and nothing here is medical advice. See [how they were checked](docs/SCORES.md).

## Development

Needs Node 22 or newer.

```sh
npm install
npm run dev      # local server
npm run check    # types, data validation, tests, production build
```

| Path | What it holds |
| --- | --- |
| `src/data/exercises.json` | Exercises and muscle scores |
| `src/data/text/<lang>.json` | Steps, mistakes and variation notes |
| `src/i18n/locales/<lang>.json` | Interface texts |
| `public/maps/` | Body plates and muscle id maps, built with `scripts/plates/` |
| `public/videos/` | Looping form videos, added with `scripts/make-video.mjs` |
| `scripts/make-icons.mjs` | Builds the web and Android icons from the plates |

**Web:** `.github/workflows/pages.yml` deploys every push to `main`. Set *Settings > Pages > Source* to *GitHub Actions* first.

**Android:** see [docs/ANDROID.md](docs/ANDROID.md).

## Licence

Code: [MIT](LICENSE). Body model, plates, icons and screenshots: CC BY-SA 4.0, adapted from Z-Anatomy and BodyParts3D; see [ATTRIBUTION](public/ATTRIBUTION.md). The body plates were repainted and the form videos made with Google Gemini.
