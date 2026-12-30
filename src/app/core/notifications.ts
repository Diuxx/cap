import { Injectable } from '@angular/core';

export interface NotificationOptions {
  readonly variant?: 'info' | 'success' | 'warning' | 'error';
  /** En millisecondes. 0 garde le message jusqu'à sa fermeture. */
  readonly duration?: number;
  readonly action?: { readonly label: string; readonly onClick: () => void };
}

/** Affiche un message à la fois. */
@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly region = createRegion();

  show(message: string, options: NotificationOptions = {}) {
    // Une fenêtre modale passe devant la page et la rend inerte : le message doit être dedans.
    const host = document.querySelector('dialog[open]') ?? document.body;
    if (this.region.parentElement !== host) host.append(this.region);
    window.nicolabzComponents.showToast(this.region, message, {
      duration: 5000,
      dismissLabel: 'Fermer',
      replace: true,
      ...options,
    });
  }

  /** À appeler quand une fenêtre se ferme, pour garder visible le message qu'elle contient. */
  leaveDialog() {
    document.body.append(this.region);
  }

  clear() {
    this.region.replaceChildren();
  }
}

function createRegion() {
  const region = document.createElement('div');
  region.className = 'nz-toast-region';
  region.tabIndex = -1;
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  document.body.append(region);
  return region;
}
