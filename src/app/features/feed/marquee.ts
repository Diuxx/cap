import {
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

/** En pixels par seconde : assez lent pour être lu. */
const speed = 45;
const startDelay = 1500;

/**
 * Texte sur une seule ligne, qui défile en boucle s'il ne tient pas. Le survol l'arrête, le toucher
 * l'arrête ou le relance. Si l'appareil réduit les animations, le texte passe à la ligne.
 */
@Component({
  selector: 'h1[capMarquee]',
  host: {
    class: 'marquee',
    '(pointerenter)': "$event.pointerType === 'mouse' && animation?.pause()",
    '(pointerleave)': "$event.pointerType === 'mouse' && animation?.play()",
    '(click)': 'toggle($event)',
  },
  template: `
    <span #track class="marquee-track">
      <span #copy>{{ text() }}</span>
      @if (scrolling()) {
        <span aria-hidden="true">{{ text() }}</span>
      }
    </span>
  `,
})
export class Marquee {
  readonly text = input.required<string>({ alias: 'capMarquee' });
  protected readonly scrolling = signal(false);
  protected animation: Animation | undefined;
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly copy = viewChild.required<ElementRef<HTMLElement>>('copy');
  private readonly available = signal(0);
  private readonly width = signal(0);
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly reduced = signal(this.still.matches);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // La taille change avec l'écran, mais aussi avec le texte et l'arrivée de la police.
    const observer = new ResizeObserver(() => {
      const style = getComputedStyle(host);
      this.available.set(
        host.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      );
      this.width.set(this.copy().nativeElement.offsetWidth);
    });
    const updateReduced = () => this.reduced.set(this.still.matches);
    this.still.addEventListener('change', updateReduced);
    inject(DestroyRef).onDestroy(() => {
      observer.disconnect();
      this.still.removeEventListener('change', updateReduced);
      this.animation?.cancel();
    });
    effect(() => {
      observer.observe(host);
      observer.observe(this.copy().nativeElement);
    });
    effect(() => {
      const width = this.width();
      const scrolling = !this.reduced() && width > this.available();
      this.scrolling.set(scrolling);
      this.animation?.cancel();
      this.animation = scrolling ? this.animate(width) : undefined;
    });
  }

  protected toggle(event: MouseEvent) {
    if ((event as PointerEvent).pointerType === 'mouse') return;
    if (this.animation?.playState === 'paused') this.animation.play();
    else this.animation?.pause();
  }

  private animate(width: number) {
    const track = this.track().nativeElement;
    // La boucle se referme quand la copie arrive à la place du texte.
    const distance = width + parseFloat(getComputedStyle(track).columnGap);
    return track.animate([{ transform: 'none' }, { transform: `translateX(${-distance}px)` }], {
      delay: startDelay,
      duration: (distance / speed) * 1000,
      iterations: Infinity,
    });
  }
}
