import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { ThemeToggle } from '../shared/theme-toggle';
import { UpdateBanner } from '../shared/update-banner';

@Component({
  selector: 'cap-shell',
  imports: [RouterLink, RouterOutlet, ThemeToggle, UpdateBanner],
  template: `
    <div class="nz-app-shell cap-shell">
      <header class="nz-header">
        <a class="nz-brand" routerLink="/" aria-label="Cap, accueil">
          <img class="nz-brand-mark" src="/brand/cap.svg" width="34" height="34" alt="" />
          Cap
        </a>
        <div class="nz-header-actions"><button capThemeToggle></button></div>
      </header>
      <main class="nz-main">
        <cap-update-banner />
        <router-outlet />
      </main>
    </div>
  `,
})
export class Shell {}
