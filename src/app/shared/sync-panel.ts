import { Component, computed, inject } from '@angular/core';
import { SyncStatus } from '../core/sync-status';
import { YearSync } from '../core/year-sync';
import { Icon } from './icon';

/** État de la synchronisation avec Google Drive, et ce qu'on peut y faire. */
@Component({
  selector: 'cap-sync-panel',
  imports: [Icon],
  templateUrl: './sync-panel.html',
})
export class SyncPanel {
  protected readonly sync = inject(YearSync);
  protected readonly status = inject(SyncStatus);
  protected readonly lastSync = computed(() => {
    const date = this.sync.syncedAt();
    return date ? new Date(date).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : '';
  });
}
