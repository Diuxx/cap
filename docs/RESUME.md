# Architecture summary

- Angular 22 standalone, zoneless application. `/preparer`, `/preparer/objectifs` and
  `/preparer/relecture` prepare a draft, `/fige` confirms the freeze. A frozen year
  opens on `/fil`, with `/poster`, `/poster/:id`, `/objectifs` and `/annee`.
  Guards in `core/year.guards.ts` load the year and choose between draft and frozen screens.
- `domain/year.ts` holds the model and its rules. Every edit refuses a frozen year. `freeze` compares the
  stored year with the one reviewed on screen, so another tab cannot slip in a change.
- Posts, resting goals and completed goals (`done`, each linked to its final post) sit beside the frozen goals in the year. `domain/climb.ts` turns posts into altitude,
  landmarks and positions in the year, which `features/feed/landscape.ts` places on the feed drawing. `domain/calendar.ts` lists the days of the year view, and `domain/energy.ts` the altitude of each goal day by day for its curves. `domain/year-export.ts` checks an export before anything is written.
- A correction stores a full new plan beside the original one; `planOf` returns the latest, plus any
  goal added on another device that it lacks. Keeping each one lets two devices merge theirs. Read the current texts from `YearStore.plan`, not from `year`.
- From November the application prepares the next year. A frozen current year keeps priority until
  December 31, so preparing the following year early is not possible yet.
- `core/year-storage.ts` keeps `annee-<year>` and `photo-<id>` records in the IndexedDB database `cap`. An update applies a pure
  change to the latest record in one transaction. Photos change in the same transaction. Unknown data is refused and left untouched.
- `core/year-store.ts` holds the opened year in a signal, shows draft edits at once and queues their writes.
  `commit` saves first and displays afterwards; every change to a frozen year uses it.
- `core/year-sync.ts` keeps frozen years identical in IndexedDB and Drive, through `core/identity-api.ts`
  (Nicolabz Identity, application `path`, files `annee-<year>.json` and `photo-<id>.json`). It keeps the last common
  version in `sync-annee-<year>`; `domain/merge.ts` does a three-way merge with it, so posts need no dates or deletion marks.
  A web lock runs one synchronization at a time across tabs. Two different frozen years are never merged:
  `layout/year-conflict.ts` asks which one to keep.
- Photos taken on a device are sent at once. Others are downloaded by `YearSync.photo` when their post comes within one
  screen; `features/feed/post-photo.ts` unloads them beyond that and keeps their height. After a synchronization,
  `YearStorage.trimPhotos` keeps the last 30 seen and only deletes local copies that Drive has just listed. Read a photo
  through `YearSync.findPhoto`, since the device may not hold it.
- `features/feed/share-dialog.ts` previews a post as an image. `share-image.ts` draws it on a canvas from `landscape.ts` and
  the scene colors, and `text-fit.ts` picks the text size. The file is ready before the click, since Safari refuses a share
  that starts after a wait. The preview is the canvas itself, because the Content Security Policy refuses `blob:` images.
- `/note` is the encrypted journal; it does not depend on the year. `domain/journal.ts` holds the notes and their
  merge, `domain/journal-keys.ts` the stored formats. `core/journal/journal-crypto.ts` creates one random journal key, which
  encrypts one block per year with AES-256-GCM. That key is itself encrypted by the password (Argon2id, in a worker), the
  recovery key and each activated device (`device-key.ts`, WebAuthn PRF).
- `JournalStore` holds the key and the decrypted notes in memory only; `JournalLock` lives with the page and closes the
  journal. IndexedDB records start with `note-`; each IV identifies a version of its block, so tabs and
  `JournalSync` compare IVs without decrypting. `note-base-*` records are the last versions shared with Drive.
- `core/sync-status.ts` turns the state into short labels, taken from the design system, and one useful action. The header
  indicator, `layout/account-menu.ts` and `layout/sync-banner.ts` all read it.
- `layout/background-canvas.ts` draws the season or event behind the pages. `core/background/` holds its setting and
  three JavaScript files copied from Pécule (`calendar.js`, `scenes.js`, `shapes.js`): keep them identical to the source.
- `shared/hold-button.ts` asks for a 1.4 s press; keyboards and screen readers activate it twice.
- `src/pwa/sw.js` serves the build files from one versioned cache. `scripts/build-offline.js` lists and
  hashes them after each build. `core/app-update.ts` reloads only when the user asks.
- `ops/deploy.sh` publishes each build as a separate release behind a `current` link; `ops/check.sh`
  verifies a deployed site. `ops/clean.sh` removes only what the deployment installed. `ops/nginx/headers.conf` holds the only copy of the security headers.
- `scripts/preview.js` serves the production build with that Content Security Policy. Vitest covers the
  routes and domain rules; Playwright covers the screens, the freeze, several tabs, offline use and updates.
- Path was first named Cap. The repository, component prefix, `cap` database, export type and offline cache
  keep that name: changing the database or the export type would lose existing data.
