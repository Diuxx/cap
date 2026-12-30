import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { YearStore } from '../../core/year-store';
import { limits, setSlogan } from '../../domain/year';

@Component({ selector: 'cap-slogan-page', templateUrl: './slogan-page.component.html' })
export class SloganPage {
  private readonly store = inject(YearStore);
  private readonly router = inject(Router);
  protected readonly year = this.store.year;
  protected readonly missing = computed(() => !this.year().slogan.trim());
  protected readonly maxLength = limits.slogan;
  protected readonly ideas = ['Oser commencer petit', 'Dire oui plus vite', 'Finir ce qui compte'];

  protected write(slogan: string) {
    this.store.change((year) => setSlogan(year, slogan));
  }

  protected next(event: Event) {
    event.preventDefault();
    if (!this.missing()) void this.router.navigateByUrl('/preparer/objectifs');
  }
}
