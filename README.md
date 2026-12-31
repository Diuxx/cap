# Path

Path helps you choose a slogan and a few goals for the year, then move toward them.
It is an installable web app.

Sharing and phone widgets are not built yet.

## Features

- Write a slogan and one or more goals, why each one matters and how to move toward it; the draft is saved as you type.
- Review the year, then hold a button to freeze it. Corrections are free until December 31, then limited to three.
- Post what moved, with a photo if you like, in a private feed. Each post climbs a few meters; nothing goes down
  after a pause.
- Mark a goal as done or let it rest, reread old notes and look back at the whole year.
- Share a post as an image, with its note and photo over the pixel art landscape.
- Write one private note per day in an encrypted journal, opened with a password, a fingerprint or a face.
- Synchronize the year and the journal across devices through your own Google Drive, if you choose to connect it.
- Export the year with its photos, and import it on another device.
- Install it as an app and use it offline.
- See an animated background that follows the seasons and holidays, or turn it off.
- Light and dark themes from the Nicolabz design system.

## Quick start

Requires Node.js 24.15 or later in the 24.x line.

```bash
npm ci
npm start
```

Open [http://localhost:4200](http://localhost:4200).

## Deployment

Path is a static site served by Nginx. Three scripts, run from a clone on the server, manage it:

| Script | Role |
| --- | --- |
| `ops/deploy.sh` | Test, build and publish a release, and set up Nginx and HTTPS |
| `ops/check.sh` | Check the online site, without changing anything |
| `ops/clean.sh` | Remove Path from the server, and nothing else |

```bash
# First deployment
bash ops/deploy.sh --ssl --email=you@example.org
bash ops/check.sh

# Update, after a git pull
bash ops/deploy.sh

# Return to the previous release
bash ops/deploy.sh --rollback

# See what cleaning would remove, then remove it
bash ops/clean.sh --dry-run
bash ops/clean.sh
```

Each deployment creates a new release, then switches to it at once: a failed build leaves the site unchanged. To move to
another domain, clean, then deploy again with `--domain=`.

Read the [deployment instructions](docs/USAGE.md#deployment) for prerequisites and
[domain changes](docs/USAGE.md#remove-or-change-the-domain) before you start.

## Documentation

See the [usage guide](docs/USAGE.md).
