import { Component, computed, input } from '@angular/core';
import { monthsInto } from '../../domain/climb';
import { Post } from '../../domain/year';
import { months, mountains, pathTo, pointAt } from './board';

/** L'année sur un plateau : une montagne par mois, le jour présent et les avancées sur le chemin. */
@Component({
  selector: 'svg[capClimb]',
  host: { class: 'climb', viewBox: '0 12 372 114', 'aria-hidden': 'true' },
  template: `
    <svg:path class="climb-edge" d="M10 112V119Q10 124 16 124H356Q362 124 362 119V112Z" />
    <svg:path
      class="climb-board"
      d="M48 40H324Q329 40 331 44L361 109Q364 116 356 116H16Q8 116 11 109L41 44Q43 40 48 40Z"
    />
    @for (mountain of mountains; track mountain.month) {
      <svg:g class="climb-mountain" [class.passed]="mountain.month < position()">
        <svg:path [attr.d]="mountain.cone" />
        <svg:path class="climb-snow" [attr.d]="mountain.snow" />
        <svg:path class="climb-shade" [attr.d]="mountain.shade" />
      </svg:g>
    }
    <svg:path class="climb-ahead" [attr.d]="path" />
    <svg:path class="climb-flag" d="M52.5 54V34L40 39L52.5 44" />
    <svg:path class="climb-walked" [attr.d]="walked()" />
    @for (step of steps(); track step.id) {
      <svg:circle class="climb-step" r="3" [attr.cx]="step.x" [attr.cy]="step.y" />
    }
    <svg:circle class="climb-today" r="6.5" [attr.cx]="today().x" [attr.cy]="today().y" />
  `,
})
export class Climb {
  readonly posts = input.required<readonly Post[]>({ alias: 'capClimb' });
  readonly year = input.required<number>();
  readonly date = input.required<string>();
  protected readonly mountains = mountains;
  protected readonly path = pathTo(months);
  protected readonly position = computed(() => monthsInto(this.date(), this.year()));
  protected readonly walked = computed(() => pathTo(this.position()));
  protected readonly today = computed(() => pointAt(this.position()));
  protected readonly steps = computed(() =>
    this.posts().map(({ id, date }) => ({ id, ...pointAt(monthsInto(date, this.year())) })),
  );
}
