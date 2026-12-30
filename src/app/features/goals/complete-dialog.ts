import { Component, input, output } from '@angular/core';
import { Goal, limits } from '../../domain/year';
import { Dialog } from '../../shared/dialog';

/** Confirme qu'un objectif est accompli, avec un mot de fin facultatif. */
@Component({
  selector: 'cap-complete-dialog',
  imports: [Dialog],
  template: `
    <cap-dialog title="Objectif accompli ?" (closed)="closed.emit()">
      <p>
        « {{ goal().title }} » quittera les filtres du fil et l’écran Poster. Un dernier jalon de 150 m
        s’ajoute au fil, et tes posts restent.
      </p>
      <form (submit)="$event.preventDefault(); confirmed.emit(words.value)">
        <div class="nz-form-panel field">
          <label for="words">Un mot de la fin (facultatif)</label>
          <textarea #words id="words" rows="3" [attr.maxlength]="maxLength"></textarea>
        </div>
        <div class="nz-dialog-actions">
          <button class="nz-button nz-button-secondary" type="button" (click)="closed.emit()">
            Annuler
          </button>
          <button class="nz-button nz-button-primary" type="submit">C’est accompli</button>
        </div>
      </form>
    </cap-dialog>
  `,
})
export class CompleteDialog {
  readonly goal = input.required<Goal>();
  readonly confirmed = output<string>();
  readonly closed = output();
  protected readonly maxLength = limits.post;
}
