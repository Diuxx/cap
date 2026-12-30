import { Component, DestroyRef, inject, output, signal } from '@angular/core';

const holdDuration = 1400;

/** Bouton qui demande un appui long, pour un geste sans retour. */
@Component({
  selector: 'button[capHold]',
  host: {
    class: 'hold-button',
    type: 'button',
    '[class.holding]': 'holding()',
    '(pointerdown)': 'press($event)',
    '(pointerup)': 'release()',
    '(pointercancel)': 'release()',
    '(click)': 'activate($event)',
    '(contextmenu)': '$event.preventDefault()',
  },
  template: `<span class="hold-progress" aria-hidden="true"></span>
    <span class="hold-label" aria-live="polite">
      @if (holding()) {
        Encore un instant…
      } @else if (armed()) {
        Appuyer encore pour figer
      } @else {
        Garder appuyé pour figer
      }
    </span>`,
})
export class HoldButton {
  readonly held = output();
  protected readonly holding = signal(false);
  protected readonly armed = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected press(event: PointerEvent) {
    if (event.button !== 0) return;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    this.holding.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.release();
      this.held.emit();
    }, holdDuration);
  }

  protected release() {
    clearTimeout(this.timer);
    this.holding.set(false);
  }

  /** Clavier et lecteurs d'écran : deux activations remplacent l'appui long. */
  protected activate(event: MouseEvent) {
    // Un clic de souris ou de doigt compte au moins 1 ; il est déjà traité par l'appui.
    if (event.detail > 0) return;
    if (this.armed()) this.held.emit();
    this.armed.update((armed) => !armed);
  }
}
