import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Notifications } from '../../core/notifications';
import { YearStore } from '../../core/year-store';
import { altitudeOf, newestFirst } from '../../domain/climb';
import { formatLocalDate, formatRecentDate, toLocalDate } from '../../domain/local-date';
import {
  complete,
  correctionsLeft,
  Goal,
  isCorrectionFree,
  kinds,
  Post,
  postDates,
  reopen,
  setResting,
} from '../../domain/year';
import { Dialog } from '../../shared/dialog';
import { GoalCard } from '../../shared/goal-card';
import { Icon } from '../../shared/icon';
import { CompleteDialog } from './complete-dialog';

@Component({
  selector: 'cap-goals-page',
  imports: [RouterLink, CompleteDialog, Dialog, GoalCard, Icon],
  templateUrl: './goals-page.component.html',
})
export class GoalsPage {
  private readonly store = inject(YearStore);
  private readonly notifications = inject(Notifications);
  protected readonly year = this.store.year;
  protected readonly plan = this.store.plan;
  protected readonly frozenOn = computed(() => formatLocalDate(this.year().frozenOn!));
  protected readonly left = computed(() => correctionsLeft(this.year()));
  /** Jusqu'au 31 janvier : corrections libres. */
  protected readonly free = computed(() => isCorrectionFree(this.year(), toLocalDate(new Date())));
  protected readonly completing = signal<Goal | null>(null);
  protected readonly reopening = signal<Goal | null>(null);
  /** Les objectifs accomplis passent en dernier. */
  protected readonly goals = computed(() => {
    const { posts, resting, done } = this.year();
    const items = this.plan().goals.map((goal) => {
      const completion = done.find(({ goalId }) => goalId === goal.id);
      return {
        goal,
        resting: resting.includes(goal.id),
        doneOn: completion ? formatLocalDate(completion.date) : null,
        summary: summarize(posts.filter((post) => post.goalId === goal.id)),
      };
    });
    return [...items.filter(({ doneOn }) => !doneOn), ...items.filter(({ doneOn }) => doneOn)];
  });

  protected setResting(goalId: string, resting: boolean) {
    void this.store.commit((year) => setResting(year, goalId, resting));
  }

  protected async complete(goal: Goal, words: string) {
    this.completing.set(null);
    const post: Post = {
      id: crypto.randomUUID(),
      goalId: goal.id,
      kind: 'milestone',
      date: postDates(this.year(), toLocalDate(new Date())).max,
      text: words.trim() || 'C’est fait !',
      photoId: null,
      kept: false,
    };
    if (!(await this.store.commit((year) => complete(year, post)))) return;
    this.notifications.show(`Objectif accompli ! +${kinds.milestone.meters} m`, { variant: 'success' });
  }

  protected async reopen(goal: Goal) {
    this.reopening.set(null);
    const { done, posts } = this.year();
    const postId = done.find(({ goalId }) => goalId === goal.id)?.postId;
    // Une photo a pu être ajoutée au jalon final : elle part avec lui.
    const photoId = posts.find(({ id }) => id === postId)?.photoId;
    await this.store.commit((year) => reopen(year, goal.id), { remove: photoId ? [photoId] : [] });
  }
}

function summarize(posts: readonly Post[]) {
  if (!posts.length) return 'Pas encore commencé.';
  const last = formatRecentDate(newestFirst(posts)[0].date, toLocalDate(new Date()));
  const count = posts.length === 1 ? '1 post' : `${posts.length} posts`;
  return `${altitudeOf(posts).toLocaleString('fr-FR')} m en ${count}. Dernier : ${last}.`;
}
