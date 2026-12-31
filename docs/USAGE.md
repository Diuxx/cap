# Usage

## Setup

Use Node.js 24.15 or later in the 24.x line, then run `npm ci`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm start` | Development server on [http://localhost:4200](http://localhost:4200) |
| `npm test` | Unit tests |
| `npm run build` | Production build in `dist/browser/`, with its service worker |
| `npm run preview` | Serve that build on [http://localhost:4180](http://localhost:4180) with the target Content Security Policy |
| `npm run e2e` | Browser tests on the production build; run `npm run build` first |
| `npm run check` | Formatting, unit tests and build |

The browser tests need Chromium: run `npx playwright install chromium` once, or set
`CHROMIUM_PATH` to an installed Chrome or Chromium.

## Data

A year is stored in this browser's IndexedDB, separately for each address and port. Without
synchronization there is no copy elsewhere: clearing the site data permanently deletes it.
**Exporter mon année**, in the account menu, downloads `path-<year>.json` with the posts and photos, in plain text.
When a year is frozen, Path asks the browser to keep its data; the browser may refuse.

**Importer un export**, in the same menu, adds missing posts back, including deleted ones, and keeps the device's version of the others. It refuses
a year whose slogan or goals differ. A blank device can also start from an export. The entry
is hidden while a draft is in progress, since an import would replace it.

Photos are reduced to 1280 px JPEG files on the device, which also removes their location. When a year ends, its
feed can no longer be opened: export it before December 31.

Until December 31, a frozen year can be corrected freely. From January 1, it accepts three
corrections, from the goals screen. One correction can change the slogan and the texts, and add goals. Frozen goals are
never removed. Leaving without confirming costs nothing. There is no way to unfreeze a year. To start again during development, clear the site data.

A slogan holds up to 140 characters. Behind it, the feed draws the year as a pixel art ridge with one peak per month.
The large dot is today and the small crosses are posts, limited to the selected goal. Peak heights measure nothing.
When the app opens, the dot walks the ridge up to today and the clouds drift, unless the device asks for reduced motion.
Selecting a goal also shows its details in a folded panel.

The year screen draws one curve per goal, in meters gained. Click a curve to bring it forward and see which goal it last
passed; where curves overlap, each click moves to the next one. The folded list below names every goal with its total.
The axis starts with three months and grows with the year. The first eight goals have their own color, later ones stay gray.

A goal can be marked as done from the goals screen, with a few last words. This posts a final 150 m milestone and uses no
correction. Goals that are done or resting leave the feed filters and the post screen; their posts and meters stay, and
their card still opens their history. Reopening a goal removes its final milestone.

## Sharing a post

**Partager** on a post opens a preview of a 1080 x 1920 PNG image: the feed landscape, with the dot on the day of the post,
the note and its photo. The photo, the goal title and the slogan can each be shown or hidden; the slogan is hidden at first.
Long notes use smaller text. The image is drawn on the device, and nothing leaves it before **Partager** (the share
window of the device, where the browser can share files) or **Télécharger**. Journal notes cannot be shared.

## Animated background

The pages show a scene behind their content: the season, or an event for a few days. Open **Fond animé** in the
account menu to choose **Désactivé**, **Saisons** or **Saisons et fêtes** (default). The choice stays in this browser and
is neither exported nor synchronized. **Voir l’aperçu** shows any scene until another screen opens.

Scenes are drawn at 30 images per second at most and stop while the tab is hidden. With reduced motion set on the
device, the scene is a still image.

The scenes and dates are copied from Pécule (`budget-nicolabz`, `src/scripts/ui/background/`) into
`src/app/core/background/`. Movable events, such as Lunar New Year or Diwali, are known until 2031; a test fails when
`MOVABLE_EVENTS` in `calendar.js` has no future year left.

## Synchronization

Nothing is sent until **Se connecter avec Google** is pressed, in the account menu. A frozen year then goes to the
hidden application folder of the user's Google Drive, through Nicolabz Identity, after each change. A draft stays on the
device until it is frozen. On another device, use **Retrouver mon année depuis Google Drive** on the first screen.
The year is not encrypted by Path, unlike the [journal](#journal): Identity sees it in transit and Google stores it.

Changes made on two devices are merged. A post deleted on one and edited on the other is kept. When both change the same
field of a post, the device that synchronizes last wins. If the device and Drive hold two different years, nothing is
sent until the user picks one; the other is first downloaded as an export, except a draft.

One year file is limited to 1 MiB. Photos are separate files. A device downloads a photo when its post comes near the
screen, and keeps the last 30 seen. It never deletes a photo that is not in Drive, nor anything when no account is
connected. Older photos then exist only in Drive: exporting the year gathers them all in one file. The header always shows the state in words, next to
the Google account picture. The picture opens a menu with
the useful action (sign in, authorize Drive again or synchronize), the export and the import. When synchronization
stops and needs the user, a banner under the header of every page says why and offers the action.

In local development, Path calls an Identity service on `http://localhost:3000`; open Path with `localhost`, since the
session cookie depends on it. Browser tests replace this service with `e2e/identity.ts`.

## Journal

**Note** keeps one private note per day. Any past day can be written or completed, never a future one. The journal is
independent of the year: it needs no goals, and the end of the year does not close it.

Notes are encrypted on the device before they are stored. Nobody can recover them without one of these:

- the journal password, at least 12 characters, needed once on each new device;
- the recovery key, shown at creation and in the journal settings, to keep on paper. It is used to choose a new password;
- a device activated in the settings, which opens the journal with a fingerprint, a face or its code. This needs a
  browser with the WebAuthn PRF extension. Anyone who knows the code of the device can also open the journal.

The device key is a passkey named *Journal Path*. Its password manager may synchronize it: on Android
and in Chrome, Google Password Manager copies it, end-to-end encrypted, to other devices of the same Google account. Path still asks for the journal
password once on each device, then creates a separate passkey for it. Someone who takes over both the Google account
and the screen lock code of one of its devices could open the journal without its password; do not activate a
device to rule this out.

The journal closes after 5 minutes without activity, when the page is hidden and when another Path screen opens. Closing
does not lose text. It cannot protect against malicious software or a browser extension that reads the page while it is
open.

With Google Drive connected, only encrypted files are sent: `note-cles.json`, which holds the locked journal key, and one
`note-<year>.json` per year. Google and Identity can see their size and when they change, not their content. They
synchronize while the journal is closed; if both devices changed the same year, Path waits until it is opened to merge
them. When the same day was changed on both, both texts are kept. When the password was changed on both, the one
already in Drive is kept. If two journals were created separately, **Note** asks for the password of the one in Drive,
then merges them. That password and its recovery key are then the only valid ones.

The journal settings export an encrypted backup, which **Importer un export** in the account menu reads back, or a plain
text file that anyone can read. An import only adds the days that are missing. A backup opens with the password it had
when it was made. Changing the password does not lock out someone who already copied the files and knows the old one.

The password calculation uses WebAssembly, so the site must send the current Content Security Policy: deploy with
`--nginx` when updating from a version without the journal.

## Install and update

Use the browser menu. After
the first visit the application opens offline. The development server has no service worker: use
`npm run build` and `npm run preview` to try it.

When a new version is ready, Path shows a banner and waits for **Recharger**.

Pages are served with the headers they had when cached: a change to the Content Security Policy alone
reaches installed devices only with the next version whose files differ.

## Deployment

These scripts come from Vault. They were tried with a real Nginx in a container, with a simulated Let's Encrypt, but not
on the target server yet.

The server needs Nginx, Certbot with its Nginx plugin, `sudo` and Node.js 24.15 or later in the 24.x line.
Path itself is static files: nothing runs after the deployment.

Before the first deployment, point the DNS record of `path.nicolabz.dev` to the server, with ports 80 and 443 open.
In Nicolabz Identity, at `/admin/applications`, declare the application `path` with the origin
`https://path.nicolabz.dev`, and enable both Drive at login and multiple files. Then, from a clone of the repository on the server:

```bash
bash ops/deploy.sh --ssl --email=you@example.org
bash ops/check.sh
```

| Command | Purpose |
| --- | --- |
| `bash ops/deploy.sh` | Test, build and publish a new release; no `sudo` after the first run |
| `bash ops/deploy.sh --nginx` | Also reinstall the security headers; needed after a change in `ops/nginx/`, which `check.sh` detects |
| `bash ops/deploy.sh --rollback` | Return to the previous release |
| `bash ops/check.sh` | Check pages, headers and HTTPS, without changing anything |
| `bash ops/clean.sh` | Remove Path from the server after a confirmation; `--dry-run` only shows the plan |

Pass `--domain=` to `deploy.sh`, or an address to `check.sh`, for another domain. Releases are in
`/var/www/path/releases`; the last five are kept. A failed build or test leaves the site unchanged, and an
Nginx configuration that fails its test is restored. Once Certbot has added HTTPS, the script keeps
`/etc/nginx/sites-available/path` and replaces only `/etc/nginx/snippets/path-headers.conf`.

A rollback changes only the application. Years stay on the devices and in Drive.

Each address has its own storage: a year written on `localhost` does not appear on the deployed site. Export it there
and import it from the account menu of the new address.

### Remove or change the domain

`ops/clean.sh` removes the Nginx site, its headers file, `/var/www/path` and the certificate named in the site
configuration. It keeps a certificate that covers other names or that another site uses. It refuses to touch a
configuration that does not serve `/var/www/path`, and restores the site if Nginx rejects the result. Other sites,
Nicolabz Identity, the clone and the years are left alone.

Running `deploy.sh` with another `--domain=` is not enough once HTTPS is set up, because it keeps the existing Nginx site.
To change the domain:

1. On every device, synchronize or export the year: the new address starts with empty storage.
2. Point the DNS record of the new domain to the server, and add its origin to `path` in Nicolabz Identity.
3. Replace the domain in the link preview tags (`og:url` and `og:image`) of `src/index.html`, which need full addresses.
4. On the server:

   ```bash
   bash ops/clean.sh
   bash ops/deploy.sh --ssl --domain=new.example.org --email=you@example.org
   bash ops/check.sh https://new.example.org
   ```

5. On every device, open the new address and get the year back from Google Drive or from the export.

The site is offline between the two commands. Later updates need no `--domain=`. Let's Encrypt limits how many
certificates one domain can get per week, so avoid repeating this for the same domain.

## Update the design system

With `nicolabz-design-system` cloned next to this repository:

```bash
npm run sync:design-system
```

Pass another path after `--` if needed. The script refuses uncommitted changes in the
design system's `src/` and writes the source commit at the top of each CSS and JavaScript file.
