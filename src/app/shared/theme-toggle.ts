import { afterNextRender, Component, DestroyRef, ElementRef, inject } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'button[capThemeToggle]',
  imports: [Icon],
  host: {
    class: 'nz-button nz-button-secondary nz-theme-toggle',
    type: 'button',
    'data-theme-light-label': 'Mode clair',
    'data-theme-dark-label': 'Mode sombre',
  },
  template: `
    <span data-theme-moon><svg capIcon="moon"></svg></span>
    <span data-theme-sun hidden><svg capIcon="sun"></svg></span>
    <span data-theme-label></span>
  `,
})
export class ThemeToggle {
  constructor() {
    const button = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => destroyRef.onDestroy(window.nicolabzTheme.initializeToggle(button)));
  }
}
