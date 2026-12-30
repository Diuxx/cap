import { Component, inject, input, resource } from '@angular/core';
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
}
