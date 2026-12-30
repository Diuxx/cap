import { Component, input } from '@angular/core';
import { Goal } from '../domain/year';

@Component({
  selector: 'cap-goal-details',
  template: `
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
  `,
})
export class GoalDetails {
  readonly goal = input.required<Goal>();
}
