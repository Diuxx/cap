import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { menu } from '../app.menu';
import { SyncStatus } from '../core/sync-status';
import { YearStore } from '../core/year-store';
import { YearSync } from '../core/year-sync';
import { Icon } from '../shared/icon';
import { ThemeToggle } from '../shared/theme-toggle';
import { UpdateBanner } from '../shared/update-banner';
import { YearConflictBanner } from './year-conflict';

@Component({
  selector: 'cap-shell',
  imports: [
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
          @if (sync.linked() && year().frozenOn) {
            <a
              class="nz-button nz-button-ghost nz-icon-button sync-link"
              routerLink="/annee"
              fragment="sauvegarde"
              [class.attention]="status.needsAction()"
              [attr.aria-label]="'Sauvegarde : ' + status.label()"
              [title]="status.label()"
            >
              <svg [capIcon]="sync.state() === 'syncing' ? 'refresh-cw' : 'cloud'"></svg>
            </a>
          }
          <button capThemeToggle></button>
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
  protected readonly sync = inject(YearSync);
  protected readonly status = inject(SyncStatus);
  protected readonly menu = menu;
}
