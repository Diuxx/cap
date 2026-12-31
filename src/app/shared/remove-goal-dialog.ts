import { Component, input, output } from '@angular/core';
import { Goal } from '../domain/year';
import { Dialog } from './dialog';

/** Demande avant d'effacer un objectif qui n'est pas encore figé. */
@Component({
  selector: 'cap-remove-goal-dialog',
  imports: [Dialog],
  template: `
    <cap-dialog title="Supprimer cet objectif ?" (closed)="closed.emit()">
      <p>
        @if (goal().title.trim()) {
          « {{ goal().title.trim() }} », son pourquoi et ses actions seront effacés.
        } @else {
          Cet objectif sans titre, son pourquoi et ses actions seront effacés.
        }
      </p>
      <div class="nz-dialog-actions">
        <button class="nz-button nz-button-secondary" type="button" (click)="closed.emit()">
          Annuler
        </button>
        <button class="nz-button nz-button-danger" type="button" (click)="confirmed.emit()">
          Supprimer
        </button>
      </div>
    </cap-dialog>
  `,
})
export class RemoveGoalDialog {
  readonly goal = input.required<Goal>();
  readonly confirmed = output();
  readonly closed = output();
}
