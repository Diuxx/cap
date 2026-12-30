import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { YearStore } from '../../core/year-store';
import { addGoal, changeGoal, Goal, isReady, limits, removeGoal } from '../../domain/year';
import { Dialog } from '../../shared/dialog';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'cap-draft-goals-page',
  imports: [RouterLink, Dialog, Icon],
  templateUrl: './draft-goals-page.component.html',
})
export class DraftGoalsPage {
  private readonly store = inject(YearStore);
  private readonly injector = inject(Injector);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly addButton = viewChild<ElementRef<HTMLButtonElement>>('addButton');
  protected readonly year = this.store.year;
  protected readonly ready = computed(() => isReady(this.year()));
  protected readonly limits = limits;
  /** Un seul objectif déplié à la fois : passer au suivant replie le précédent. */
  protected readonly opened = signal<string | null>(null);
  protected readonly removing = signal<Goal | null>(null);

  constructor() {
    if (!this.year().goals.length) this.create();
    const { goals } = this.year();
    const unnamed = goals.find((goal) => !goal.title.trim());
    this.opened.set(goals.length === 1 ? goals[0].id : (unnamed?.id ?? null));
  }

  protected add() {
    this.opened.set(this.create());
    this.afterRender(() => this.element.querySelector('input')?.focus());
  }

  protected toggle(id: string) {
    this.opened.update((opened) => (opened === id ? null : id));
  }

  protected rename(id: string, title: string) {
    this.store.change((year) => changeGoal(year, id, { title }));
  }

  protected writeLines(id: string, text: string) {
    this.store.change((year) => changeGoal(year, id, { lines: text.split('\n') }));
  }

  protected remove(id: string) {
    this.store.change((year) => removeGoal(year, id));
    this.removing.set(null);
    // Le bouton utilisé a disparu avec l'objectif : le clavier repart du suivant.
    this.afterRender(() => this.addButton()?.nativeElement.focus());
  }

  private create() {
    const id = crypto.randomUUID();
    this.store.change((year) => addGoal(year, id));
    return id;
  }

  private afterRender(action: () => void) {
    afterNextRender(action, { injector: this.injector });
  }
}
