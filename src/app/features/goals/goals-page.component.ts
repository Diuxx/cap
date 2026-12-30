import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { YearStore } from '../../core/year-store';
import { altitudeOf, newestFirst } from '../../domain/climb';
import { formatLocalDate, formatRecentDate, toLocalDate } from '../../domain/local-date';
import { correctionsLeft, setResting } from '../../domain/year';
import { GoalCard } from '../../shared/goal-card';
import { Icon } from '../../shared/icon';
import { vow } from '../../shared/vow';

@Component({
  selector: 'cap-goals-page',
  imports: [RouterLink, GoalCard, Icon],
  templateUrl: './goals-page.component.html',
})
export class GoalsPage {
  private readonly store = inject(YearStore);
  protected readonly year = this.store.year;
  protected readonly frozenOn = computed(() => formatLocalDate(this.year().frozenOn!));
  protected readonly vow = vow;
  protected readonly left = computed(() => correctionsLeft(this.year()));
  protected readonly goals = computed(() =>
    this.store.plan().goals.map((goal) => {
      const posts = this.year().posts.filter((post) => post.goalId === goal.id);
      return { goal, resting: this.year().resting.includes(goal.id), summary: summarize(posts) };
    }),
  );

  protected setResting(goalId: string, resting: boolean) {
    void this.store.commit((year) => setResting(year, goalId, resting));
  }
}

function summarize(posts: Parameters<typeof altitudeOf>[0]) {
  if (!posts.length) return 'Pas encore commencé.';
  const last = formatRecentDate(newestFirst(posts)[0].date, toLocalDate(new Date()));
  const count = posts.length === 1 ? '1 post' : `${posts.length} posts`;
  return `${altitudeOf(posts).toLocaleString('fr-FR')} m en ${count}. Dernier : ${last}.`;
}
