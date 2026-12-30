import { Component, input } from '@angular/core';
import { Goal } from '../domain/year';
import { GoalDetails } from './goal-details';

@Component({
  selector: 'article[capGoal]',
  imports: [GoalDetails],
  host: { class: 'nz-panel goal' },
  template: `
    <h2>{{ goal().title }}</h2>
    <cap-goal-details [goal]="goal()" />
    <ng-content />
  `,
})
export class GoalCard {
  readonly goal = input.required<Goal>({ alias: 'capGoal' });
}
