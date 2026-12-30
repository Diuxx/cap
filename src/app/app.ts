import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppInstall } from './core/app-install';
import { AppUpdate } from './core/app-update';
import { YearStore } from './core/year-store';

@Component({
  selector: 'cap-root',
  imports: [RouterOutlet],
  template: `
    @if (store.unreadable()) {
      <div class="nz-alert nz-alert-error" role="alert">
        Path ne peut pas lire ton année sur cet appareil. Rien n’a été effacé. Recharge la page, et
        quitte la navigation privée si tu l’utilises.
      </div>
    }
    <router-outlet />
  `,
})
export class App {
  protected readonly store = inject(YearStore);

  constructor() {
    // Le navigateur propose l'installation une seule fois, dès le chargement.
    inject(AppInstall);
    inject(AppUpdate);
  }
}
