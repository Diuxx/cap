import { Component, inject } from '@angular/core';
import { SyncStatus } from '../core/sync-status';
import { YearSync } from '../core/year-sync';

/** Dit sous l'en-tête, sur chaque page, ce qui arrête la synchronisation, avec le geste qui la relance. */
@Component({
  selector: 'cap-sync-banner',
  template: `
    <div role="status">
      @if (status.problem(); as problem) {
        <div
          class="nz-alert nz-alert-inline page-banner"
          [class.nz-alert-warning]="problem.kind !== 'failed'"
          [class.nz-alert-error]="problem.kind === 'failed'"
        >
          <span>{{ problem.text }}</span>
          @if (problem.kind === 'failed') {
            <button
              class="nz-button nz-button-secondary"
              type="button"
              [disabled]="sync.state() === 'syncing'"
              (click)="sync.sync()"
            >
              Réessayer
            </button>
          } @else {
            <button class="nz-button nz-button-primary" type="button" (click)="sync.reconnect()">
              {{ problem.kind === 'drive-refused' ? 'Autoriser' : 'Se connecter' }}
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
