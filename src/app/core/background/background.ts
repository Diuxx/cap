import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { SCENE_NAMES } from './calendar.js';

export type BackgroundMode = 'off' | 'seasons' | 'events';
export type SceneName = keyof typeof SCENE_NAMES;

export const backgroundModes: readonly { readonly value: BackgroundMode; readonly label: string }[] = [
  { value: 'off', label: 'Désactivé' },
  { value: 'seasons', label: 'Saisons' },
  { value: 'events', label: 'Saisons et fêtes' },
];
const defaultMode: BackgroundMode = 'events';
const storageKey = 'path:background';

/** Réglage du fond animé, propre à cet appareil : il n'est ni exporté ni synchronisé. */
@Injectable({ providedIn: 'root' })
export class Background {
  private readonly chosen = signal(savedMode());
  private readonly shown = signal<SceneName | null>(null);
  readonly mode = this.chosen.asReadonly();
  /** Scène montrée quelle que soit la date, jusqu'à l'écran suivant. */
  readonly preview = this.shown.asReadonly();

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.shown.set(null));
  }

  choose(mode: BackgroundMode) {
    this.chosen.set(mode);
    this.shown.set(null);
    try {
      localStorage.setItem(storageKey, mode);
    } catch (error) {
      console.warn('Impossible d’enregistrer le réglage du fond :', error);
    }
  }

  show(scene: SceneName) {
    this.shown.set(scene);
  }
}

function savedMode(): BackgroundMode {
  try {
    const saved = localStorage.getItem(storageKey);
    return backgroundModes.find(({ value }) => value === saved)?.value ?? defaultMode;
  } catch (error) {
    console.warn('Impossible de lire le réglage du fond :', error);
    return defaultMode;
  }
}
