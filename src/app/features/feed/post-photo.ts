import {
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { YearSync } from '../../core/year-sync';

/**
 * Photo d'un post, chargée quand elle est à moins d'un écran d'être visible et déchargée au-delà. Un
 * cadre de même hauteur la remplace, pour que le fil ne bouge pas.
 */
@Component({
  selector: 'cap-post-photo',
  template: `
    @if (photo.hasValue()) {
      <img [src]="photo.value()" alt="Photo de cette avancée" />
    } @else if (!near() || photo.isLoading()) {
      <div class="nz-skeleton photo-wait" [style.height.px]="height()"></div>
    } @else if (photo.error()) {
      <p class="hint">
        Cette photo est dans ton Drive. Elle s’affichera une fois la connexion rétablie.
      </p>
    } @else {
      <p class="hint">Cette photo n’est pas sur cet appareil.</p>
    }
  `,
})
export class PostPhoto {
  readonly photoId = input.required<string>();
  private readonly sync = inject(YearSync);
  protected readonly near = signal(false);
  /** Hauteur de la photo avant son déchargement. */
  protected readonly height = signal<number | null>(null);
  protected readonly photo = resource({
    params: () => (this.near() ? this.photoId() : undefined),
    loader: ({ params }) => this.sync.photo(params),
  });

  constructor() {
    this.watchDistance();
    effect(() => {
      // Chaque synchronisation réussie est une nouvelle chance de trouver une photo qui manquait.
      if (this.sync.state() !== 'synced') return;
      untracked(() => {
        if (!this.photo.isLoading() && !this.photo.hasValue()) this.photo.reload();
      });
    });
  }

  private watchDistance() {
    const { nativeElement } = inject<ElementRef<HTMLElement>>(ElementRef);
    const observer = new IntersectionObserver(
      (entries) => {
        const { isIntersecting, boundingClientRect } = entries.at(-1)!;
        if (!isIntersecting && this.photo.hasValue()) this.height.set(boundingClientRect.height);
        this.near.set(isIntersecting);
      },
      { rootMargin: '100% 0px' },
    );
    observer.observe(nativeElement);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }
}
