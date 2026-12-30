import { Component, computed, inject, signal } from '@angular/core';
import { describeIdentityError } from '../core/identity-api';
import { Notifications } from '../core/notifications';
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
  private readonly notifications = inject(Notifications);
  protected readonly busy = signal(false);

  protected readonly action = computed(() => {
    switch (this.sync.state()) {
      case 'off':
        return 'link';
      case 'signed-out':
      case 'drive-refused':
      case 'other-account':
        return 'reconnect';
      case 'synced':
      case 'unreachable':
      case 'failed':
        return 'sync';
      default:
        return null;
    }
  });

  protected readonly lastSync = computed(() => {
    const date = this.sync.syncedAt();
    return date ? new Date(date).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : '';
  });

  protected link() {
    return this.attempt(() => this.sync.link());
  }

  protected logout() {
    return this.attempt(async () => {
      await this.sync.logout();
      this.notifications.show('Déconnecté de Google, aussi dans tes autres applications Nicolabz.');
    });
  }

  private async attempt(action: () => Promise<unknown>) {
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      this.notifications.show(describeIdentityError(error), { variant: 'error', duration: 8000 });
    } finally {
      this.busy.set(false);
    }
  }
}
