import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toLocalDate } from '../../domain/local-date';
import { Notifications } from '../../core/notifications';
import { YearStore } from '../../core/year-store';
import {
  correct,
  correctionsLeft,
  emptyGoal,
  Goal,
  isCorrectionFree,
  isSamePlan,
  limits,
  Plan,
  toSingleLine,
} from '../../domain/year';
import { Dialog } from '../../shared/dialog';
import { GoalWindow } from '../../shared/goal-window';
import { Icon } from '../../shared/icon';
import { RemoveGoalDialog } from '../../shared/remove-goal-dialog';

@Component({
  selector: 'cap-correction-page',
  imports: [RouterLink, Dialog, GoalWindow, Icon, RemoveGoalDialog],
  templateUrl: './correction-page.component.html',
})
export class CorrectionPage {
  private readonly store = inject(YearStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(Notifications);
  private readonly injector = inject(Injector);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly addButton = viewChild<ElementRef<HTMLButtonElement>>('addButton');
  /** Rien n'est enregistré avant la confirmation : quitter l'écran ne coûte aucune correction. */
  protected readonly plan = linkedSignal<Plan>(() => this.store.plan());
  protected readonly left = computed(() => correctionsLeft(this.store.year()));
  protected readonly free = signal(this.isFree());
  protected readonly maxLength = limits.slogan;
  protected readonly opened = signal<string | null>(null);
  protected readonly confirming = signal(false);
  protected readonly removing = signal<Goal | null>(null);
  /** Les objectifs déjà figés ne se retirent pas. */
  protected readonly frozenGoals = computed(() => this.store.plan().goals.length);
  protected readonly untitled = computed(() => this.plan().goals.some((goal) => !goal.title.trim()));
  protected readonly ready = computed(() => {
    const complete = this.plan().slogan.trim() !== '' && !this.untitled();
    return complete && !isSamePlan(this.plan(), this.store.plan());
  });

  constructor() {
    if (inject(ActivatedRoute).snapshot.queryParamMap.has('ajout')) this.add();
  }

  protected writeSlogan(slogan: string) {
    this.plan.update((plan) => ({ ...plan, slogan: toSingleLine(slogan) }));
  }

  protected change(id: string, changes: Partial<Goal>) {
    this.plan.update((plan) => ({
      ...plan,
      goals: plan.goals.map((goal) => (goal.id === id ? { ...goal, ...changes } : goal)),
    }));
  }

  protected add() {
    const goal = emptyGoal(crypto.randomUUID());
    this.plan.update((plan) => ({ ...plan, goals: [...plan.goals, goal] }));
    this.opened.set(goal.id);
    this.afterRender(() => this.element.querySelector('input')?.focus());
  }

  protected remove(id: string) {
    this.plan.update((plan) => ({ ...plan, goals: plan.goals.filter((goal) => goal.id !== id) }));
    this.removing.set(null);
    // Le bouton utilisé a disparu avec l'objectif.
    this.afterRender(() => this.addButton()?.nativeElement.focus());
  }

  private afterRender(action: () => void) {
    afterNextRender(action, { injector: this.injector });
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
    return isCorrectionFree(this.store.year(), toLocalDate(new Date()));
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
