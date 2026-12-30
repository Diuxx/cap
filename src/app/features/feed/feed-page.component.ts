import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { YearStore } from '../../core/year-store';
import { altitudeOf, findMemory, newestFirst } from '../../domain/climb';
import { formatLocalDate, toLocalDate } from '../../domain/local-date';
import { Icon } from '../../shared/icon';
import { Climb } from './climb';
import { Marquee } from './marquee';
import { PostCard } from './post-card';

/** Le souvenir vient après trois posts récents, sauf si on le lit déjà juste en dessous. */
const memoryPosition = 2;
const memoryDistance = 5;

@Component({
  selector: 'cap-feed-page',
  imports: [RouterLink, Climb, Icon, Marquee, PostCard],
  templateUrl: './feed-page.component.html',
})
export class FeedPage {
  /** Objectif choisi, dans l'adresse. */
  readonly objectif = input<string>();
  private readonly router = inject(Router);
  private readonly store = inject(YearStore);
  protected readonly year = this.store.year;
  protected readonly plan = this.store.plan;
  protected readonly altitude = computed(() => altitudeOf(this.year().posts));
  protected readonly posts = computed(() => {
    const goalId = this.objectif();
    return newestFirst(this.year().posts).filter((post) => !goalId || post.goalId === goalId);
  });
  protected readonly memory = computed(() => {
    const post = this.objectif() ? undefined : findMemory(this.year().posts, toLocalDate(new Date()));
    if (!post || this.posts().indexOf(post) < memoryDistance) return null;
    return { text: post.text, date: formatLocalDate(post.date) };
  });
  protected readonly memoryPosition = memoryPosition;

  protected filter(goalId: string | null) {
    void this.router.navigate([], {
      queryParams: { objectif: goalId },
      replaceUrl: true,
      scroll: 'manual',
    });
  }
}
