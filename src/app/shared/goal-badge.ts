import { Component, computed, inject, input } from '@angular/core';
import { YearStore } from '../core/year-store';

const toneCount = 5;

/** Pastille d'un objectif : son initiale et sa couleur, la même sur tous les écrans. */
@Component({
  selector: 'span[capGoalBadge]',
  host: { class: 'goal-badge', 'aria-hidden': 'true', '[attr.data-tone]': 'tone()' },
  template: `{{ initial() }}`,
})
export class GoalBadge {
  readonly goalId = input.required<string>({ alias: 'capGoalBadge' });
  private readonly goals = inject(YearStore).year().goals;
  private readonly index = computed(() => this.goals.findIndex((goal) => goal.id === this.goalId()));
  protected readonly tone = computed(() => Math.max(0, this.index()) % toneCount);
  protected readonly initial = computed(() =>
    [...(this.goals[this.index()]?.title ?? '?')][0].toUpperCase(),
  );
}
