import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { YearBackup } from '../../core/year-backup';
import { YearStore } from '../../core/year-store';
import { limits, setSlogan } from '../../domain/year';
import { FilePicker } from '../../shared/file-picker';
import { exportTypes } from '../../domain/year-export';

@Component({
  selector: 'cap-slogan-page',
  imports: [FilePicker],
  templateUrl: './slogan-page.component.html',
})
export class SloganPage {
  private readonly store = inject(YearStore);
  private readonly router = inject(Router);
  private readonly backup = inject(YearBackup);
  protected readonly year = this.store.year;
  protected readonly missing = computed(() => !this.year().slogan.trim());
  /** Un import remplacerait le brouillon : il n'est proposé que s'il n'y a rien à perdre. */
  protected readonly blank = computed(() => {
    const { slogan, goals } = this.year();
    return (
      !slogan.trim() && goals.every((goal) => !(goal.title + goal.why + goal.lines.join('')).trim())
    );
  });
  protected readonly exportTypes = exportTypes;
  protected readonly maxLength = limits.slogan;
  protected readonly ideas = ['Oser commencer petit', 'Dire oui plus vite', 'Finir ce qui compte'];

  protected write(slogan: string) {
    this.store.change((year) => setSlogan(year, slogan));
  }

  protected async restore(file: File) {
    if (await this.backup.restore(file)) await this.router.navigateByUrl('/fil');
  }

  protected next(event: Event) {
    event.preventDefault();
    if (!this.missing()) void this.router.navigateByUrl('/preparer/objectifs');
  }
}
