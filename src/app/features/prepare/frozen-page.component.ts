import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { YearStore } from '../../core/year-store';
import { Hills } from '../../shared/hills';
import { vow } from '../../shared/vow';

@Component({
  selector: 'cap-frozen-page',
  imports: [RouterLink, Hills],
  template: `
    <main class="frozen">
      <svg capHills></svg>
      <div>
        <h1>C’est figé.</h1>
        <p>Le cap de cette année sera sous le slogan :</p>
        <p class="frozen-slogan" [class.long]="plan().slogan.length > 60">« {{ plan().slogan }} »</p>
        <p>{{ count() }}</p>
      </div>
      <div>
        <p>{{ vow }}</p>
        <a class="nz-button nz-control-lg" routerLink="/fil">Ouvrir mon fil</a>
      </div>
    </main>
  `,
})
export class FrozenPage {
  protected readonly plan = inject(YearStore).plan;
  protected readonly count = computed(() => {
    const { length } = this.plan().goals;
    return length === 1 ? '1 objectif' : `${length} objectifs`;
  });
  protected readonly vow = vow;
}
