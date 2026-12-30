# Project reference

## Purpose and technology

Cap is a yearly goals application built with Angular 22 as a static PWA, on the model of Vault.
There is no Cap backend. Synchronization is planned through Nicolabz Identity
(`https://auth.nicolabz.dev`) and Google Drive, and is not implemented yet.
The name and the address `cap.nicolabz.dev` are provisional.

## Architecture and conventions

- `src/app/core/`: storage, opened year, route guards, installation and updates.
- `src/app/domain/`: typed year model and rules, independent of Angular and the browser.
- `src/app/features/<name>/<name>-page.component.{ts,html}`: one lazy route per screen.
- `src/app/layout/`: application shell. `src/app/shared/`: small reusable pieces.
- `public/nicolabz/`: copied design-system assets. Never edit them; run the sync script.

Create a folder only when it has content. Interface text is in French;
documentation is in English.

## Product rules

- A frozen year accepts three corrections of its texts, then never changes. Goals are neither added nor removed.
  The rule belongs to the domain, not only to the interface.
- What matters is moving toward goals, not finishing them: no percentage, no streak, nothing is lost.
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
