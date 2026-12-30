# Path

Path helps you choose a slogan and a few goals for the year, then move toward them.
It is an installable web app.

Sharing and phone widgets are not built yet.

## Features

- Write a slogan and one to five goals, why each one matters and how to move toward it; the draft is saved as you type.
- Review the year, then hold a button to freeze it. Corrections are free until December 31, then limited to three.
- Post what moved, with a photo if you like, in a private feed. Each post climbs a few meters; nothing goes down
  after a pause.
- Mark a goal as done or let it rest, reread old notes and look back at the whole year.
- Synchronize the year across devices through your own Google Drive, if you choose to connect it.
- Export the year with its photos, and import it on another device.
- Install it as an app and use it offline.
- Light and dark themes from the Nicolabz design system.

## Quick start

Requires Node.js 24.15 or later in the 24.x line.

```bash
npm ci
npm start
```

Open [http://localhost:4200](http://localhost:4200).

## Deployment

`ops/deploy.sh` builds and publishes the static site on a server with Nginx. See the
[deployment instructions](docs/USAGE.md#deployment).

## Documentation

See the [usage guide](docs/USAGE.md).
