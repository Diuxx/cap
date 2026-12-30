import { Injectable, signal } from '@angular/core';

/** Événement de Chrome et d'Edge, absent des types du DOM. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

/** Propose l'installation quand le navigateur le permet depuis la page. */
@Injectable({ providedIn: 'root' })
export class AppInstall {
  private readonly prompt = signal<InstallPromptEvent | null>(null);
  readonly available = this.prompt.asReadonly();
  readonly installed = signal(matchMedia('(display-mode: standalone)').matches);

  constructor() {
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.prompt.set(event as InstallPromptEvent);
    });
    window.addEventListener('appinstalled', () => {
      this.prompt.set(null);
      this.installed.set(true);
    });
  }

  async install() {
    const event = this.prompt();
    // Une proposition ne sert qu'une fois ; le navigateur en enverra une autre si besoin.
    this.prompt.set(null);
    await event?.prompt();
  }
}
