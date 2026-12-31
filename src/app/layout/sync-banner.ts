import { Component, inject } from '@angular/core';
import { SyncStatus } from '../core/sync-status';
import { YearSync } from '../core/year-sync';

/**
 * Dit sous l'en-tête, sur chaque page, où en est la synchronisation quand il y a
 * quelque chose à savoir, avec le geste utile.
 */
@Component({
  selector: 'cap-sync-banner',
  template: `
    <div role="status">
      @if (status.notice(); as notice) {
        <div
          class="nz-alert nz-alert-inline page-banner"
          [class.nz-alert-info]="notice.kind === 'draft'"
          [class.nz-alert-warning]="notice.kind !== 'failed' && notice.kind !== 'draft'"
          [class.nz-alert-error]="notice.kind === 'failed'"
        >
          <span>{{ notice.text }}</span>
          @if (notice.kind === 'failed') {
            <button
              class="nz-button nz-button-secondary"
              type="button"
              [disabled]="sync.state() === 'syncing'"
              (click)="sync.sync()"
            >
              Réessayer
            </button>
          } @else if (notice.kind !== 'draft') {
            <button class="nz-button nz-button-primary" type="button" (click)="sync.reconnect()">
              {{ notice.kind === 'drive-refused' ? 'Autoriser' : 'Se connecter' }}
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class SyncBanner {
  protected readonly status = inject(SyncStatus);
  protected readonly sync = inject(YearSync);
}
