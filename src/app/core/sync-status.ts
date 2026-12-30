import { computed, inject, Injectable, signal } from '@angular/core';
import { describeIdentityError } from './identity-api';
import { Notifications } from './notifications';
import { YearStore } from './year-store';
import { YearSync } from './year-sync';

/**
 * Met en mots l'état de la synchronisation et propose le geste utile, pour l'en-tête et les écrans.
 * Les libellés courts viennent du design system, commun à toutes les applications.
 */
@Injectable({ providedIn: 'root' })
export class SyncStatus {
  private readonly sync = inject(YearSync);
  private readonly year = inject(YearStore).year;
  private readonly notifications = inject(Notifications);
  /** Vrai pendant une connexion ou une déconnexion. */
  readonly busy = signal(false);

  private readonly display = computed(() => {
    const states = window.nicolabzComponents.syncStates;
    switch (this.sync.state()) {
      case 'off':
        return states.local;
      case 'syncing':
        return states.syncing;
      case 'synced':
        if (this.sync.pending()) return states.pending;
        return this.year().frozenOn ? states.synced : states.connected;
      case 'unreachable':
        return navigator.onLine ? states.unavailable : states.offline;
      case 'signed-out':
        return states.signedOut;
      case 'drive-refused':
        return states.driveExpired;
      case 'failed':
        return states.failed;
      // Propres à Path.
      case 'other-account':
        return { label: 'Autre compte Google', tone: 'error' };
      case 'other-year':
        return { label: 'Année à choisir', tone: 'error' };
    }
  });
  readonly label = computed(() => this.display().label);
  readonly tone = computed(() => this.display().tone);

  readonly detail = computed(() => {
    if (!this.year().frozenOn) return 'Ton brouillon reste sur cet appareil jusqu’au gel.';
    if (this.sync.state() === 'off') return 'Ton année n’existe que sur cet appareil.';
    if (this.sync.pending()) return 'Des changements ne sont pas encore dans Drive.';
    return 'Ton année est aussi dans ton Drive.';
  });

  readonly action = computed(() => {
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

  link() {
    return this.attempt(() => this.sync.link());
  }

  logout() {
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
