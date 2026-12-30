import {
  afterRenderEffect,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';

/**
 * Rangée de filtres qui défile au doigt : amène le filtre choisi en entier et signale par un fondu
 * ce qui dépasse. À la souris, la feuille de styles passe les filtres à la ligne et rien ne défile.
 */
@Directive({
  selector: '[capChipScroller]',
  host: {
    '[class.more-before]': 'before()',
    '[class.more-after]': 'after()',
    '(scroll)': 'measure()',
    '(focusin)': 'follow($event)',
  },
})
export class ChipScroller {
  /** Filtre choisi. */
  readonly selected = input.required<string | undefined>({ alias: 'capChipScroller' });
  protected readonly before = signal(false);
  protected readonly after = signal(false);
  private readonly list = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private shown = false;

  constructor() {
    const observer = new ResizeObserver(() => this.measure());
    observer.observe(this.list);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
    afterRenderEffect(() => {
      this.selected();
      this.reveal(this.list.querySelector('[aria-pressed="true"]'));
    });
  }

  protected measure() {
    const { scrollLeft, scrollWidth, clientWidth } = this.list;
    // Un pixel de marge : la position de défilement peut être arrondie.
    this.before.set(scrollLeft > 1);
    this.after.set(scrollLeft + clientWidth < scrollWidth - 1);
  }

  /** Le navigateur laisse parfois à moitié caché le bouton atteint au clavier. */
  protected follow(event: FocusEvent) {
    const chip = event.target as Element;
    // Au doigt, bouger avant la fin du toucher ferait manquer le bouton.
    if (chip.matches(':focus-visible')) this.reveal(chip);
  }

  private reveal(chip: Element | null) {
    if (!chip) return;
    const [outer, inner] = [this.list.getBoundingClientRect(), chip.getBoundingClientRect()];
    const still = !this.shown || matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.shown = true;
    this.list.scrollBy({
      left: inner.left + inner.width / 2 - (outer.left + outer.width / 2),
      behavior: still ? 'instant' : 'smooth',
    });
  }
}
