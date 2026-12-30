import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { menu } from '../app.menu';
import { SyncStatus } from '../core/sync-status';
import { YearStore } from '../core/year-store';
import { Icon } from '../shared/icon';
import { ThemeToggle } from '../shared/theme-toggle';
import { UpdateBanner } from '../shared/update-banner';
import { AccountMenu } from './account-menu';
import { YearConflictBanner } from './year-conflict';

@Component({
  selector: 'cap-shell',
  imports: [
    AccountMenu,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Icon,
    ThemeToggle,
    UpdateBanner,
    YearConflictBanner,
  ],
  template: `
    <div class="nz-app-shell cap-shell">
      <header class="nz-header">
        <a class="nz-brand" routerLink="/" aria-label="Path, accueil">
          <img class="nz-brand-mark" src="/brand/path.svg" width="48" height="34" alt="" />
          Path
        </a>
        @if (year().frozenOn) {
          <nav class="nz-top-nav nz-top-nav-icons" aria-label="Navigation principale">
            @for (item of menu; track item.path) {
              <a
                class="nz-nav-link"
                [routerLink]="item.path"
                routerLinkActive
                ariaCurrentWhenActive="page"
              >
                <svg [capIcon]="item.icon"></svg>{{ item.label }}
              </a>
            }
          </nav>
        }
        <div class="nz-header-actions">
          <button
            class="nz-status-indicator sync-status"
            type="button"
            title="Voir le compte et la sauvegarde"
            [attr.data-state]="status.tone()"
            (click)="account.open($event)"
          >
            <span class="nz-status-dot" aria-hidden="true"></span>{{ status.label() }}
          </button>
          <button capThemeToggle></button>
          <details #account="capAccountMenu" capAccountMenu></details>
        </div>
      </header>
      <main class="nz-main">
        <cap-update-banner />
        <cap-year-conflict />
        <router-outlet />
      </main>
    </div>
  `,
})
export class Shell {
  protected readonly year = inject(YearStore).year;
  protected readonly status = inject(SyncStatus);
  protected readonly menu = menu;
}
