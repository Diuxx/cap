import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Notifications } from '../../core/notifications';
import { YearStore } from '../../core/year-store';
import { YearSync } from '../../core/year-sync';
import { formatRecentDate, toLocalDate } from '../../domain/local-date';
import { addPost, changePost, kinds, Post, removePost } from '../../domain/year';
import { GoalBadge } from '../../shared/goal-badge';
import { Icon } from '../../shared/icon';
import { PostPhoto } from './post-photo';

@Component({
  selector: 'article[capPost]',
  imports: [RouterLink, GoalBadge, Icon, PostPhoto],
  host: { class: 'nz-panel post', '[class.milestone]': "post().kind === 'milestone'" },
  templateUrl: './post-card.html',
})
export class PostCard {
  readonly post = input.required<Post>({ alias: 'capPost' });
  readonly share = output();
  private readonly store = inject(YearStore);
  private readonly sync = inject(YearSync);
  private readonly notifications = inject(Notifications);
  protected readonly kind = computed(() => kinds[this.post().kind]);
  /** Jalon posté en accomplissant l'objectif. */
  protected readonly final = computed(() =>
    this.store.year().done.some(({ postId }) => postId === this.post().id),
  );
  protected readonly date = computed(() => formatRecentDate(this.post().date, toLocalDate(new Date())));
  protected readonly goal = computed(
    () => this.store.plan().goals.find((goal) => goal.id === this.post().goalId)?.title,
  );

  protected toggleKept() {
    const { id, kept } = this.post();
    void this.store.commit((year) => changePost(year, id, { kept: !kept }));
  }

  protected async remove() {
    const post = this.post();
    const index = this.store.year().posts.indexOf(post);
    const { photoId } = post;
    // Lue avant l'effacement, ici ou dans Drive, pour pouvoir annuler.
    const photo = photoId ? await this.sync.findPhoto(photoId).catch(() => undefined) : undefined;
    const remove = photoId ? [photoId] : [];
    if (!(await this.store.commit((year) => removePost(year, post.id), { remove }))) return;
    const put = photoId && photo ? { [photoId]: photo } : {};
    this.notifications.show('Post supprimé.', {
      duration: 8000,
      action: {
        label: 'Annuler',
        onClick: () => void this.store.commit((year) => addPost(year, post, index), { put }),
      },
    });
  }
}
