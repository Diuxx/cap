import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { describeIdentityError } from '../../core/identity-api';
import { Notifications } from '../../core/notifications';
import { YearBackup } from '../../core/year-backup';
import { YearStore } from '../../core/year-store';
import { YearSync } from '../../core/year-sync';
import { isBlank, limits, setSlogan } from '../../domain/year';
import { FilePicker } from '../../shared/file-picker';
import { SyncPanel } from '../../shared/sync-panel';
import { exportTypes } from '../../domain/year-export';

@Component({
  selector: 'cap-slogan-page',
  imports: [FilePicker, SyncPanel],
  templateUrl: './slogan-page.component.html',
})
export class SloganPage {
  private readonly store = inject(YearStore);
  private readonly router = inject(Router);
  private readonly backup = inject(YearBackup);
  private readonly notifications = inject(Notifications);
  protected readonly sync = inject(YearSync);
  protected readonly linking = signal(false);
  protected readonly year = this.store.year;
  protected readonly missing = computed(() => !this.year().slogan.trim());
  /** Un import remplacerait le brouillon : il n'est proposé que s'il n'y a rien à perdre. */
  protected readonly blank = computed(() => isBlank(this.year()));
  protected readonly exportTypes = exportTypes;
  protected readonly maxLength = limits.slogan;
  protected readonly ideas = ['Oser commencer petit', 'Dire oui plus vite', 'Finir ce qui compte'];

  protected write(slogan: string) {
    this.store.change((year) => setSlogan(year, slogan));
  }

  protected async restore(file: File) {
    if (await this.backup.restore(file)) await this.router.navigateByUrl('/fil');
  }

  protected async link() {
    this.linking.set(true);
    try {
      await this.sync.link();
    } catch (error) {
      this.notifications.show(describeIdentityError(error), { variant: 'error', duration: 8000 });
    } finally {
      this.linking.set(false);
    }
  }

  protected next(event: Event) {
    event.preventDefault();
    if (!this.missing()) void this.router.navigateByUrl('/preparer/objectifs');
  }
}
