import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toLocalDate } from '../../domain/local-date';
import { Notifications } from '../../core/notifications';
import { YearStore } from '../../core/year-store';
import {
  correct,
  correctionsLeft,
  Goal,
  isBeforeYear,
  isSamePlan,
  limits,
  Plan,
  toSingleLine,
} from '../../domain/year';
import { Dialog } from '../../shared/dialog';
import { GoalWindow } from '../../shared/goal-window';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'cap-correction-page',
  imports: [RouterLink, Dialog, GoalWindow, Icon],
  templateUrl: './correction-page.component.html',
})
export class CorrectionPage {
  private readonly store = inject(YearStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(Notifications);
  /** Rien n'est enregistré avant la confirmation : quitter l'écran ne coûte aucune correction. */
  protected readonly plan = linkedSignal<Plan>(() => this.store.plan());
  protected readonly left = computed(() => correctionsLeft(this.store.year()));
  protected readonly free = signal(this.isFree());
  protected readonly maxLength = limits.slogan;
  protected readonly opened = signal<string | null>(null);
  protected readonly confirming = signal(false);
  protected readonly ready = computed(() => {
    const { slogan, goals } = this.plan();
    const complete = slogan.trim() !== '' && goals.every((goal) => goal.title.trim() !== '');
    return complete && !isSamePlan(this.plan(), this.store.plan());
  });

  protected writeSlogan(slogan: string) {
    this.plan.update((plan) => ({ ...plan, slogan: toSingleLine(slogan) }));
  }

  protected change(id: string, changes: Partial<Goal>) {
    this.plan.update((plan) => ({
      ...plan,
      goals: plan.goals.map((goal) => (goal.id === id ? { ...goal, ...changes } : goal)),
    }));
  }

  protected askConfirmation(event: Event) {
    event.preventDefault();
    if (!this.ready()) return;
    // L'écran a pu rester ouvert pendant le passage à la nouvelle année.
    this.free.set(this.isFree());
    if (this.free()) void this.confirm();
    else this.confirming.set(true);
  }

  private isFree() {
    return isBeforeYear(this.store.year(), toLocalDate(new Date()));
  }

  protected async confirm() {
    this.confirming.set(false);
    const previous = this.store.plan();
    const correction = { ...this.plan(), id: crypto.randomUUID(), at: new Date().toISOString() };
    if (!(await this.store.commit((year) => correct(year, previous, correction)))) return;
    await this.router.navigateByUrl('/objectifs', { replaceUrl: true });
    this.notifications.show('Correction enregistrée.', { variant: 'success' });
  }
}
