import { computed, inject, Injectable, signal } from '@angular/core';
import { describeIdentityError } from './identity-api';
import { Notifications } from './notifications';
import { YearStore } from './year-store';
import { YearSync } from './year-sync';

/**
 * Met en mots l'état de la synchronisation et propose le geste utile, pour l'en-tête et les écrans.
 * Les libellés courts sont ceux de Pécule quand l'état existe dans les deux applications.
 */
@Injectable({ providedIn: 'root' })
export class SyncStatus {
  private readonly sync = inject(YearSync);
  private readonly year = inject(YearStore).year;
  private readonly notifications = inject(Notifications);
  /** Vrai pendant une connexion ou une déconnexion. */
  readonly busy = signal(false);

  readonly tone = computed(() => {
    switch (this.sync.state()) {
      case 'synced':
        return this.sync.pending() ? null : 'success';
      case 'signed-out':
      case 'drive-refused':
      case 'other-account':
      case 'other-year':
      case 'failed':
        return 'error';
      default:
        return null;
    }
  });

  readonly label = computed(() => {
    switch (this.sync.state()) {
      case 'off':
        return 'Mode local';
      case 'syncing':
        return 'Sauvegarde en cours…';
      case 'synced':
        if (this.sync.pending()) return 'En attente';
        return this.year().frozenOn ? 'Synchronisé' : 'Connecté';
      case 'unreachable':
        return navigator.onLine ? 'Service indisponible' : 'Hors connexion';
      case 'signed-out':
        return 'Compte à reconnecter';
      case 'drive-refused':
        return 'Drive à réautoriser';
      case 'other-account':
        return 'Autre compte Google';
      case 'other-year':
        return 'Année à choisir';
      case 'failed':
        return 'Synchronisation à reprendre';
    }
  });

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
