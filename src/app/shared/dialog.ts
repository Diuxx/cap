import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Notifications } from '../core/notifications';
import { Icon } from './icon';

/** Fenêtre modale ouverte tant que le composant existe. Le parent la retire à l'événement `closed`. */
@Component({
  selector: 'cap-dialog',
  imports: [Icon],
  template: `
    <dialog #dialog class="nz-dialog" aria-labelledby="dialog-title" (close)="closed.emit()">
      <div class="nz-dialog-header">
        <h2 id="dialog-title">{{ title() }}</h2>
        <button
          class="nz-button nz-button-ghost nz-icon-button"
          type="button"
          aria-label="Fermer la fenêtre"
          (click)="dialog.close()"
        >
          <svg capIcon="x"></svg>
        </button>
      </div>
      <ng-content />
    </dialog>
  `,
})
export class Dialog {
  readonly title = input.required<string>();
  readonly closed = output();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    const notifications = inject(Notifications);
    afterNextRender(() => this.dialog().nativeElement.showModal());
    inject(DestroyRef).onDestroy(() => notifications.leaveDialog());
  }
}
