import { computed, inject, Injectable } from '@angular/core';
import { YearSync } from './year-sync';

/** Met en mots l'état de la synchronisation, pour l'en-tête et les écrans. */
@Injectable({ providedIn: 'root' })
export class SyncStatus {
  private readonly sync = inject(YearSync);

  /** Vrai si la synchronisation attend un geste. */
  readonly needsAction = computed(() =>
    ['signed-out', 'drive-refused', 'other-account', 'other-year', 'failed'].includes(this.sync.state()),
  );

  readonly label = computed(() => {
    switch (this.sync.state()) {
      case 'off':
        return 'Sur cet appareil seulement';
      case 'syncing':
        return 'Synchronisation…';
      case 'synced':
        return 'Synchronisé';
      case 'unreachable':
        return this.sync.pending() ? 'Hors ligne, à envoyer' : 'Hors ligne';
      default:
        return this.sync.pending() ? 'Non synchronisé, à envoyer' : 'Non synchronisé';
    }
  });
}
