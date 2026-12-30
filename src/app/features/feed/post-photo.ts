import { Component, effect, inject, input, resource, untracked } from '@angular/core';
import { YearSync } from '../../core/year-sync';
import { YearStore } from '../../core/year-store';

@Component({
  selector: 'cap-post-photo',
  template: `
    @if (photo.hasValue()) {
      <img [src]="photo.value()" alt="Photo de cette avancée" />
    } @else if (!photo.isLoading()) {
      <p class="hint">Cette photo n’est pas sur cet appareil.</p>
    }
  `,
})
export class PostPhoto {
  readonly photoId = input.required<string>();
  private readonly store = inject(YearStore);
  protected readonly photo = resource({
    params: () => this.photoId(),
    loader: ({ params }) => this.store.readPhoto(params),
  });

  constructor() {
    const sync = inject(YearSync);
    effect(() => {
      // Une photo prise sur un autre appareil arrive de Drive après son post.
      sync.receivedPhotos();
      untracked(() => {
        if (!this.photo.isLoading() && !this.photo.hasValue()) this.photo.reload();
      });
    });
  }
}
