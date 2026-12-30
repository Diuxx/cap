import { Injectable, isDevMode, signal } from '@angular/core';

/** Installe le service worker et signale une nouvelle version, sans jamais recharger tout seul. */
@Injectable({ providedIn: 'root' })
export class AppUpdate {
  readonly available = signal(false);
  private registration: ServiceWorkerRegistration | undefined;
  private reloading = false;

  constructor() {
    // Le serveur de développement n'a pas de service worker.
    if (!isDevMode() && 'serviceWorker' in navigator) void this.register();
  }

  apply() {
    const waiting = this.registration?.waiting;
    if (!waiting) return location.reload();
    this.reloading = true;
    waiting.postMessage('activate-release');
  }

  private async register() {
    const workers = navigator.serviceWorker;
    let controlled = workers.controller !== null;
    workers.addEventListener('controllerchange', () => {
      if (this.reloading) location.reload();
      // Un autre onglet a activé la nouvelle version : celui-ci exécute encore l'ancienne.
      else if (controlled) this.available.set(true);
      controlled = true;
    });
    try {
      const registration = await workers.register('/sw.js', { updateViaCache: 'none' });
      this.registration = registration;
      if (registration.waiting) this.available.set(true);
      this.watch(registration, registration.installing);
      registration.addEventListener('updatefound', () => {
        this.watch(registration, registration.installing);
      });
      // Une application installée peut rester ouverte des jours sans vérifier.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || !navigator.onLine) return;
        registration.update().catch((error) => console.warn('Mise à jour non vérifiée :', error));
      });
    } catch (error) {
      console.warn('Mode hors ligne indisponible :', error);
    }
  }

  private watch(registration: ServiceWorkerRegistration, worker: ServiceWorker | null) {
    worker?.addEventListener('statechange', () => {
      // Sans version active, c'est la première installation.
      if (worker.state === 'installed' && registration.active) this.available.set(true);
    });
  }
}
