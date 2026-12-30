import { Component, computed, inject } from '@angular/core';
import { YearStore } from '../../core/year-store';
import { formatLocalDate } from '../../domain/local-date';
import { GoalCard } from '../../shared/goal-card';
import { Icon } from '../../shared/icon';
import { vow } from '../../shared/vow';

@Component({
  selector: 'cap-goals-page',
  imports: [GoalCard, Icon],
  templateUrl: './goals-page.component.html',
})
export class GoalsPage {
  protected readonly year = inject(YearStore).year;
  protected readonly frozenOn = computed(() => formatLocalDate(this.year().frozenOn!));
  protected readonly vow = vow;
}
