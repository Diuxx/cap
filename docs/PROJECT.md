# Project reference

## Purpose and technology

Path is a yearly goals application built with Angular 22 as a static PWA, on the model of Vault.
There is no Path backend. Synchronization is planned through Nicolabz Identity
(`https://auth.nicolabz.dev`) and Google Drive, and is not implemented yet.
The application was first named Cap; the repository and some internal names keep it. The address is not decided yet.

## Architecture and conventions

- `src/app/core/`: storage, opened year, route guards, installation and updates.
- `src/app/domain/`: typed year model and rules, independent of Angular and the browser.
- `src/app/features/<name>/<name>-page.component.{ts,html}`: one lazy route per screen.
- `src/app/layout/`: application shell. `src/app/shared/`: small reusable pieces.
- `public/nicolabz/`: copied design-system assets. Never edit them; run the sync script.

Create a folder only when it has content. Interface text is in French;
documentation is in English.

## Product rules

- Until December 31, the texts of a frozen year can be corrected freely. From January 1, three corrections remain,
  then the texts never change. Goals are neither added nor removed. The rule belongs to the domain, not only to
  the interface.
- A goal can be completed or left to rest, and both can be undone. It then leaves the feed filters and the post
  screen, but its posts and meters stay. Neither uses a correction.
- What matters is moving toward goals, not finishing them: no goal percentage, no streak, nothing is lost
  after a pause. Only the share of the year gone by is shown as a percentage.
- The feed is private; sharing one step is a deliberate choice.
- Never silently overwrite or delete data that cannot be read.
- The Content Security Policy in `ops/nginx/headers.conf` refuses inline styles and scripts, so keep
  styles in `src/styles.scss` instead of component `styles`, and do not use inline `style` attributes.

## Interface

Follow the documentation of the
[Nicolabz design system](https://github.com/Diuxx/nicolabz-design-system), with its `plum` palette.
Use its `nz-*` classes and components first. Do not invent public `nz-*` classes.
Record each verified gap in the root `new-element.md`, in English.

See [USAGE.md](USAGE.md) for commands.
