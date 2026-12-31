import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';
import { describeIdentityError } from './identity-api';
import { Notifications } from './notifications';
import { YearStore } from './year-store';
import { SyncState, YearSync } from './year-sync';

/** Ce qui arrête la synchronisation et demande un geste, ou une information sur un brouillon. */
export interface SyncNotice {
  readonly kind: 'signed-out' | 'drive-refused' | 'other-account' | 'failed' | 'draft';
  readonly text: string;
}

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
    if (this.sync.pending()) {
      return this.sync.state() === 'unreachable'
        ? 'Tes derniers changements partiront tout seuls au retour de la connexion.'
        : 'Des changements ne sont pas encore dans Drive.';
    }
    const date = this.sync.syncedAt();
    if (!date) return '';
    const day = new Date(date).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
    return `Ton année est aussi dans ton Drive, à jour le ${day}.`;
  });

  /** Garde le dernier message pendant une nouvelle tentative, pour que le bandeau ne clignote pas. */
  readonly notice = linkedSignal<{ state: SyncState; found: SyncNotice | null }, SyncNotice | null>({
    source: () => ({ state: this.sync.state(), found: this.findNotice() }),
    computation: ({ state, found }, previous) =>
      state === 'syncing' ? (previous?.value ?? null) : found,
  }).asReadonly();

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

  private findNotice(): SyncNotice | null {
    const kind = this.sync.state();
    switch (kind) {
      case 'signed-out':
        // Une déconnexion voulue ne gêne personne tant que rien n'attend l'envoi.
        return this.sync.pending()
          ? { kind, text: 'Tu n’es plus connecté à Google. Tes derniers changements restent ici.' }
          : null;
      case 'drive-refused':
        return { kind, text: 'Path n’a plus accès à ton Drive. Rien n’est envoyé pour l’instant.' };
      case 'other-account':
        return {
          kind,
          text: `Cette année est reliée à un autre compte Google que ${this.sync.user()?.email}. Rien n’a été envoyé.`,
        };
      case 'failed':
        return { kind, text: this.sync.failure() };
      case 'synced': {
        const { year, frozenOn } = this.year();
        const text = `Ton Drive n’a pas encore d’année ${year}. La tienne s’y ajoutera une fois figée.`;
        return frozenOn ? null : { kind: 'draft', text };
      }
      default:
        return null;
    }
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
