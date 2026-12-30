import { Component, computed, input, model, output } from '@angular/core';
import { Goal, limits } from '../domain/year';
import { Icon } from './icon';

/** Objectif modifiable, en forme de fenêtre qui se replie sur son titre. */
@Component({
  selector: 'section[capGoalWindow]',
  imports: [Icon],
  host: { class: 'nz-panel goal-window' },
  templateUrl: './goal-window.html',
})
export class GoalWindow {
  readonly goal = input.required<Goal>({ alias: 'capGoalWindow' });
  readonly number = input.required<number>();
  readonly removable = input(false);
  /** Identifiant de l'objectif déplié, partagé par les fenêtres : ouvrir l'une replie l'autre. */
  readonly opened = model.required<string | null>();
  readonly changed = output<Partial<Goal>>();
  readonly removed = output();
  protected readonly limits = limits;
  protected readonly unfolded = computed(() => this.opened() === this.goal().id);
  protected readonly heading = computed(
    () => (!this.unfolded() && this.goal().title.trim()) || `Objectif ${this.number()}`,
  );

  protected toggle() {
    this.opened.set(this.unfolded() ? null : this.goal().id);
  }

  protected unfold() {
    this.opened.set(this.goal().id);
  }
}
