import { Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { monthsInto } from '../../domain/climb';
import { Post } from '../../domain/year';
import * as landscape from './landscape';

/** Durée du parcours pour un mois, et pour l'année entière au plus. */
const monthDuration = 500;
const longestWalk = 4000;
/** Le parcours accompagne l'ouverture de l'application, pas chaque retour sur le fil. */
let walkedOnce = false;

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
      <svg:g class="climb-light-clouds">
        <svg:path [attr.d]="scene.lightClouds" />
        <svg:path [attr.d]="scene.lightClouds" [attr.transform]="before" />
      </svg:g>
      <svg:g class="climb-dark-clouds">
        <svg:path [attr.d]="scene.darkClouds" />
        <svg:path [attr.d]="scene.darkClouds" [attr.transform]="before" />
      </svg:g>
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
export class Climb implements OnInit {
  readonly posts = input.required<readonly Post[]>({ alias: 'capClimb' });
  readonly year = input.required<number>();
  readonly date = input.required<string>();
  protected readonly scene = landscape;
  /** Seconde copie des nuages, à gauche du cadre : elle entre quand la première sort. */
  protected readonly before = `translate(${-landscape.width} 0)`;
  protected readonly flag = `M${landscape.ridgeAt(12).x} ${landscape.ridgeAt(12).y}v-10h-1v1h-2v1h-2v1h2v1h2v6h1z`;
  /** Part du parcours déjà montrée : 1 une fois le point arrivé au jour présent. */
  private readonly shown = signal(1);
  private readonly destroyRef = inject(DestroyRef);
  private readonly target = computed(() => monthsInto(this.date(), this.year()));
  protected readonly position = computed(() => this.target() * this.shown());
  protected readonly walked = computed(() => landscape.trailTo(this.position()));
  protected readonly today = computed(() => landscape.ridgeAt(this.position()));
  protected readonly steps = computed(() =>
    this.posts().map(({ id, date }) => ({
      id,
      ...landscape.ridgeAt(monthsInto(date, this.year())),
    })),
  );

  ngOnInit() {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (walkedOnce || still || !this.target()) return;
    walkedOnce = true;
    this.walk(Math.min(longestWalk, this.target() * monthDuration));
  }

  private walk(duration: number) {
    let start: number | undefined;
    let frame = 0;
    const advance = (now: number) => {
      start ??= now;
      const share = Math.min(1, (now - start) / duration);
      // Ralentit en arrivant.
      this.shown.set(1 - (1 - share) ** 2);
      if (share < 1) frame = requestAnimationFrame(advance);
    };
    this.shown.set(0);
    frame = requestAnimationFrame(advance);
    this.destroyRef.onDestroy(() => cancelAnimationFrame(frame));
  }
}
