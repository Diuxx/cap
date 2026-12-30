import { afterNextRender, Component, computed, ElementRef, inject, Injector } from '@angular/core';
import { RouterLink } from '@angular/router';
import { YearStore } from '../../core/year-store';
import { addGoal, changeGoal, isReady, limits, removeGoal } from '../../domain/year';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'cap-draft-goals-page',
  imports: [RouterLink, Icon],
  templateUrl: './draft-goals-page.component.html',
})
export class DraftGoalsPage {
  private readonly store = inject(YearStore);
  private readonly injector = inject(Injector);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly year = this.store.year;
  protected readonly ready = computed(() => isReady(this.year()));
  protected readonly limits = limits;

  constructor() {
    if (!this.year().goals.length) this.create();
  }

  protected add() {
    this.create();
    afterNextRender(
      () => [...this.element.querySelectorAll<HTMLInputElement>('input')].at(-1)?.focus(),
      { injector: this.injector },
    );
  }

  protected rename(id: string, title: string) {
    this.store.change((year) => changeGoal(year, id, { title }));
  }

  protected writeLines(id: string, text: string) {
    this.store.change((year) => changeGoal(year, id, { lines: text.split('\n') }));
  }

  protected remove(id: string) {
    this.store.change((year) => removeGoal(year, id));
  }

  private create() {
    const id = crypto.randomUUID();
    this.store.change((year) => addGoal(year, id));
  }
}
