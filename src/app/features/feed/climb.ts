import { Component, computed, input } from '@angular/core';
import { monthsInto } from '../../domain/climb';
import { Post } from '../../domain/year';
import * as landscape from './landscape';

/**
 * L'année en paysage : un sommet par mois sur la crête, le jour présent et les avancées.
 * Un groupe par plan, du plus lointain au plus proche. Le ciel déborde du cadre vers le haut.
 */
@Component({
  selector: 'svg[capClimb]',
  host: { class: 'climb', viewBox: '0 0 192 48', 'aria-hidden': 'true' },
  template: `
    <svg:g class="climb-sky">
      @for (band of scene.skyBands; track band.level) {
        <svg:g [attr.data-level]="band.level">
          <svg:rect x="0" [attr.y]="band.y" [attr.width]="scene.width" [attr.height]="band.height" />
          <svg:path stroke-dasharray="1 3" [attr.d]="band.sparse" />
          <svg:path stroke-dasharray="1 1" [attr.d]="band.dense" />
        </svg:g>
      }
      <svg:path class="climb-stars" [attr.d]="scene.stars" />
    </svg:g>
    <svg:g class="climb-moon">
      <svg:path [attr.d]="scene.moonDisc" />
      <svg:path class="climb-spots" [attr.d]="scene.moonSpots" />
    </svg:g>
    <svg:g class="climb-clouds">
      <svg:path class="climb-light-clouds" [attr.d]="scene.lightClouds" />
      <svg:path [attr.d]="scene.darkClouds" />
    </svg:g>
    <svg:g class="climb-range">
      <svg:path [attr.d]="scene.range" />
      <svg:path class="climb-range-light" [attr.d]="scene.rangeLight" />
      <svg:path class="climb-range-glow" [attr.d]="scene.rangeGlow" />
    </svg:g>
    <svg:g class="climb-ridge">
      <svg:path [attr.d]="scene.ridge" />
      <svg:path class="climb-ridge-light" [attr.d]="scene.ridgeLight" />
      <svg:path class="climb-walked" [attr.d]="walked()" />
      <svg:path class="climb-flag" [attr.d]="flag" />
    </svg:g>
    @for (step of steps(); track step.id) {
      <svg:path
        class="climb-step"
        [attr.d]="'M' + step.x + ' ' + (step.y - 3) + 'h1v1h1v1h-1v1h-1v-1h-1v-1h1z'"
      />
    }
    <svg:g class="climb-today" [attr.transform]="'translate(' + today().x + ' ' + today().y + ')'">
      <svg:path class="climb-today-edge" d="M-1-7h3v1h1v1h1v3h-1v1h-1v1h-3v-1h-1v-1h-1v-3h1v-1h1z" />
      <svg:path d="M-1-6h3v1h1v3h-1v1h-3v-1h-1v-3h1z" />
    </svg:g>
  `,
})
export class Climb {
  readonly posts = input.required<readonly Post[]>({ alias: 'capClimb' });
  readonly year = input.required<number>();
  readonly date = input.required<string>();
  protected readonly scene = landscape;
  protected readonly flag = `M${landscape.ridgeAt(12).x} ${landscape.ridgeAt(12).y}v-10h-1v1h-2v1h-2v1h2v1h2v6h1z`;
  protected readonly position = computed(() => monthsInto(this.date(), this.year()));
  protected readonly walked = computed(() => landscape.trailTo(this.position()));
  protected readonly today = computed(() => landscape.ridgeAt(this.position()));
  protected readonly steps = computed(() =>
    this.posts().map(({ id, date }) => ({
      id,
      ...landscape.ridgeAt(monthsInto(date, this.year())),
    })),
  );
}
