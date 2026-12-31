import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { YearStore } from '../../core/year-store';
import { altitudeOf, findMemory, newestFirst, nextLandmark, yearShare } from '../../domain/climb';
import { formatLocalDate, toLocalDate } from '../../domain/local-date';
import { GoalDetails } from '../../shared/goal-details';
import { activeGoals, Post } from '../../domain/year';
import { Icon } from '../../shared/icon';
import { ChipScroller } from './chip-scroller';
import { Climb } from './climb';
import { PostCard } from './post-card';
import { ShareDialog } from './share-dialog';

/** Le souvenir vient après trois posts récents, sauf si on le lit déjà juste en dessous. */
const memoryPosition = 2;
const memoryDistance = 5;

@Component({
  selector: 'cap-feed-page',
  imports: [RouterLink, ChipScroller, Climb, GoalDetails, Icon, PostCard, ShareDialog],
  templateUrl: './feed-page.component.html',
})
export class FeedPage {
  /** Objectif choisi, dans l'adresse. */
  readonly objectif = input<string>();
  private readonly router = inject(Router);
  private readonly store = inject(YearStore);
  protected readonly year = this.store.year;
  protected readonly plan = this.store.plan;
  protected readonly today = toLocalDate(new Date());
  /** L'objectif choisi, ou aucun quand tout est affiché. */
  protected readonly selected = computed(() =>
    this.plan().goals.filter((goal) => goal.id === this.objectif()),
  );
  /** Les objectifs en cours, et celui qu'on relit depuis sa carte même s'il ne l'est plus. */
  protected readonly filters = computed(() => {
    const active = activeGoals(this.year());
    return this.plan().goals.filter(
      (goal) => goal.id === this.objectif() || active.some(({ id }) => id === goal.id),
    );
  });
  protected readonly canPost = computed(() => {
    const active = activeGoals(this.year());
    return this.objectif() ? active.some(({ id }) => id === this.objectif()) : active.length > 0;
  });
  protected readonly posts = computed(() => {
    const goalId = this.objectif();
    return newestFirst(this.year().posts).filter((post) => !goalId || post.goalId === goalId);
  });
  protected readonly altitude = computed(() => altitudeOf(this.posts()));
  protected readonly progress = computed(() => {
    const { year } = this.year();
    if (this.today < `${year}-01-01`) return 'Départ le 1er janvier';
    const share = Math.round(yearShare(this.today, year) * 100);
    return `${formatLocalDate(this.today, { withYear: false })}, ${share}\u00a0% de l’année`;
  });
  protected readonly landmark = computed(() => {
    const altitude = altitudeOf(this.year().posts);
    const next = nextLandmark(altitude);
    if (!next) return 'Tu as dépassé tous les repères';
    return `${next.name} dans ${(next.altitude - altitude).toLocaleString('fr-FR')}\u00a0m`;
  });
  protected readonly memory = computed(() => {
    const post = this.objectif() ? undefined : findMemory(this.year().posts, this.today);
    if (!post || this.posts().indexOf(post) < memoryDistance) return null;
    return { text: post.text, date: formatLocalDate(post.date) };
  });
  /** Post dont l'image à partager est ouverte. */
  protected readonly shared = signal<Post | null>(null);
  protected readonly memoryPosition = memoryPosition;

  protected filter(goalId: string | null) {
    void this.router.navigate([], {
      queryParams: { objectif: goalId },
      replaceUrl: true,
      scroll: 'manual',
    });
  }
}
