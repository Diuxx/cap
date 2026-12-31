import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { YearStore } from '../../core/year-store';
import { toLocalDate } from '../../domain/local-date';
import { isCorrectionFree, tidy } from '../../domain/year';
import { GoalCard } from '../../shared/goal-card';
import { HoldButton } from '../../shared/hold-button';
import { Icon } from '../../shared/icon';
import { vow } from '../../shared/vow';

@Component({
  selector: 'cap-review-page',
  imports: [RouterLink, GoalCard, HoldButton, Icon],
  templateUrl: './review-page.component.html',
})
export class ReviewPage {
  private readonly store = inject(YearStore);
  private readonly router = inject(Router);
  protected readonly year = computed(() => tidy(this.store.year()));
  protected readonly free = computed(() => isCorrectionFree(this.year(), toLocalDate(new Date())));
  protected readonly vow = vow;

  protected async freeze() {
    // Le retour du téléphone ne doit pas ramener à la relecture.
    if (await this.store.freeze()) await this.router.navigateByUrl('/fige', { replaceUrl: true });
  }
}
