import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { DeviceKey } from './device-key';
import { JournalStore } from './journal-store';

const idleDelay = 5 * 60_000;
const activityEvents = ['pointerdown', 'keydown', 'wheel'] as const;

/** Ferme le journal après 5 minutes sans activité, ou dès que la page n'est plus à l'écran. */
@Injectable()
export class JournalLock {
  private readonly store = inject(JournalStore);
  private readonly device = inject(DeviceKey);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private deadline = Infinity;

  /** Pourquoi le journal s'est fermé tout seul, ou une chaîne vide. */
  readonly reason = signal('');

  constructor() {
    const stop = new AbortController();
    const listening = { capture: true, passive: true, signal: stop.signal };
    for (const event of activityEvents) {
      window.addEventListener(event, () => this.handleActivity(), listening);
    }
    document.addEventListener('visibilitychange', () => this.handleVisibility(), listening);
    window.addEventListener('pagehide', () => this.close(leftPage), listening);
    this.restart();
    inject(DestroyRef).onDestroy(() => {
      stop.abort();
      clearTimeout(this.timer);
      void this.store.lock();
    });
  }

  close(reason = '') {
    if (!this.store.isOpen()) return;
    this.reason.set(reason);
    void this.store.lock();
  }

  /** À appeler quand le journal vient de s'ouvrir. */
  start() {
    this.reason.set('');
    this.restart();
    // La page a pu être quittée pendant le calcul de la clé.
    if (document.hidden) this.close(leftPage);
  }

  private restart() {
    clearTimeout(this.timer);
    this.deadline = Date.now() + idleDelay;
    this.timer = setTimeout(() => this.closeIfIdle(), idleDelay);
  }

  private handleActivity() {
    // Le premier geste après une longue veille doit fermer, pas prolonger.
    if (!this.closeIfIdle()) this.restart();
  }

  private handleVisibility() {
    // La fenêtre d'empreinte de l'appareil peut passer devant Path.
    if (document.hidden && !this.device.checking) this.close(leftPage);
    else this.closeIfIdle();
  }

  private closeIfIdle() {
    if (Date.now() < this.deadline || !this.store.isOpen()) return false;
    this.close('Fermé après 5 minutes sans activité. Rien n’est perdu.');
    return true;
  }
}

const leftPage = 'Fermé parce que tu as quitté la page. Rien n’est perdu.';
