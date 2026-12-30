import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Hills } from '../../shared/hills';
import { vow } from '../../shared/vow';

@Component({
  selector: 'cap-frozen-page',
  imports: [RouterLink, Hills],
  template: `
    <main class="frozen">
      <svg capHills></svg>
      <h1>C’est figé.</h1>
      <p>{{ vow }}</p>
      <a class="nz-button nz-control-lg" routerLink="/objectifs">Voir mes objectifs</a>
    </main>
  `,
})
export class FrozenPage {
  protected readonly vow = vow;
}
