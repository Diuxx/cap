import { afterRenderEffect, Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { nextLandmark, progressToNext } from '../../domain/climb';
import { Hills } from '../../shared/hills';

/** Sentier vers le prochain repère, avec la position du marcheur. */
@Component({
  selector: 'cap-climb',
  imports: [Hills],
  template: `
    <svg capHills></svg>
    <svg class="trail" viewBox="0 0 372 210" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path #trail class="trail-ahead" [attr.d]="path" />
      <path
        class="trail-walked"
        pathLength="100"
        [attr.d]="path"
        [attr.stroke-dasharray]="progress() * 100 + ' 200'"
      />
      <path class="trail-flag" d="M336 78V50l20 7-20 8" />
      <circle #walker class="trail-walker" r="8" />
    </svg>
    @if (next(); as landmark) {
      <p>
        {{ landmark.name }} dans {{ (landmark.altitude - altitude()).toLocaleString('fr-FR') }}&nbsp;m
      </p>
    } @else {
      <p>Tu as dépassé tous les repères.</p>
    }
  `,
})
export class Climb {
  readonly altitude = input.required<number>();
  protected readonly path = 'M24 190C90 196 118 160 176 168S262 150 268 122S318 92 336 78';
  protected readonly next = computed(() => nextLandmark(this.altitude()));
  protected readonly progress = computed(() => progressToNext(this.altitude()));
  private readonly trail = viewChild.required<ElementRef<SVGPathElement>>('trail');
  private readonly walker = viewChild.required<ElementRef<SVGCircleElement>>('walker');

  constructor() {
    afterRenderEffect(() => {
      const trail = this.trail().nativeElement;
      const { x, y } = trail.getPointAtLength(trail.getTotalLength() * this.progress());
      this.walker().nativeElement.setAttribute('cx', String(x));
      this.walker().nativeElement.setAttribute('cy', String(y));
    });
  }
}
