# Architecture summary

- Angular 22 standalone, zoneless application. `/preparer`, `/preparer/objectifs` and
  `/preparer/relecture` prepare a draft, `/fige` confirms the freeze and `/objectifs` shows a frozen year.
  Guards in `core/year.guards.ts` load the year and choose between draft and frozen screens.
- `domain/year.ts` holds the model and its rules. Every edit refuses a frozen year. `freeze` compares the
  stored year with the one reviewed on screen, so another tab cannot slip in a change.
- From November the application prepares the next year. A frozen current year keeps priority until
  December 31, so preparing the following year early is not possible yet.
- `core/year-storage.ts` keeps `annee-<year>` records in the IndexedDB database `cap`. An update applies a pure
  change to the latest record in one transaction. Unknown data is refused and left untouched.
- `core/year-store.ts` holds the opened year in a signal, shows edits at once and queues their writes.
- `shared/hold-button.ts` asks for a 1.4 s press; keyboards and screen readers activate it twice.
- `src/pwa/sw.js` serves the build files from one versioned cache. `scripts/build-offline.js` lists and
  hashes them after each build. `core/app-update.ts` reloads only when the user asks.
- `ops/deploy.sh` publishes each build as a separate release behind a `current` link; `ops/check.sh`
  verifies a deployed site. `ops/nginx/headers.conf` holds the only copy of the security headers.
- `scripts/preview.js` serves the production build with that Content Security Policy. Vitest covers the
  routes and domain rules; Playwright covers the screens, the freeze, several tabs, offline use and updates.
