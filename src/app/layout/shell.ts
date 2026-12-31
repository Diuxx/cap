import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { draftMenu, menu } from '../app.menu';
import { JournalStore } from '../core/journal/journal-store';
import { SyncStatus } from '../core/sync-status';
import { YearStore } from '../core/year-store';
import { Icon } from '../shared/icon';
import { ThemeToggle } from '../shared/theme-toggle';
import { UpdateBanner } from '../shared/update-banner';
import { AccountMenu } from './account-menu';
import { BackgroundCanvas } from './background-canvas';
import { BackgroundDialog } from './background-dialog';
import { SyncBanner } from './sync-banner';
import { YearConflictBanner } from './year-conflict';

@Component({
  selector: 'cap-shell',
  imports: [
    AccountMenu,
    BackgroundCanvas,
    BackgroundDialog,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Icon,
    SyncBanner,
    ThemeToggle,
    UpdateBanner,
    YearConflictBanner,
  ],
  template: `
    <div class="nz-app-shell cap-shell">
      <div class="nz-app-decoration"><canvas capBackground></canvas></div>
      <header class="nz-header">
        <a class="nz-brand" routerLink="/" aria-label="Path, accueil">
          <img class="nz-brand-mark" src="/brand/path.svg" width="48" height="34" alt="" />
          Path
        </a>
        @if (menu(); as items) {
          <nav class="nz-top-nav nz-top-nav-icons" aria-label="Navigation principale">
            @for (item of items; track item.path) {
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
          <span
            class="nz-status-indicator nz-status-persistent"
            role="status"
            [attr.data-state]="status.tone()"
          >
            <span class="nz-status-dot" aria-hidden="true"></span>
            <span class="nz-status-label">{{ status.label() }}</span>
          </span>
          <button capThemeToggle></button>
          <details capAccountMenu (backgroundOpened)="choosingBackground.set(true)"></details>
        </div>
      </header>
      <main class="nz-main">
        <cap-update-banner />
        <cap-sync-banner />
        <cap-year-conflict />
        <router-outlet />
      </main>
      @if (choosingBackground()) {
        <cap-background-dialog (closed)="choosingBackground.set(false)" />
      }
    </div>
  `,
})
export class Shell {
  private readonly year = inject(YearStore).year;
  protected readonly status = inject(SyncStatus);
  private readonly journal = inject(JournalStore);
  protected readonly menu = computed(() => {
    if (this.year().frozenOn) return menu;
    return this.journal.exists() ? draftMenu : null;
  });
  protected readonly choosingBackground = signal(false);
}
