import { Component, input } from '@angular/core';
import { Goal } from '../domain/year';

@Component({
  selector: 'article[capGoal]',
  host: { class: 'nz-panel goal' },
  template: `
    <h2>{{ goal().title }}</h2>
    @if (goal().why) {
      <p class="goal-why">{{ goal().why }}</p>
    }
    @if (goal().lines.length) {
      <ul>
        @for (line of goal().lines; track $index) {
          <li>{{ line }}</li>
        }
      </ul>
    }
    <ng-content />
  `,
})
export class GoalCard {
  readonly goal = input.required<Goal>({ alias: 'capGoal' });
}
