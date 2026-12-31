import { Component, computed, inject, linkedSignal, output, signal } from '@angular/core';
import { JournalStore } from '../../core/journal/journal-store';
import { JournalSync } from '../../core/journal/journal-sync';
import { YearSync } from '../../core/year-sync';
import { noteLength, writtenDays } from '../../domain/journal';
import { describeJournalError } from '../../domain/journal-error';
import { formatDay, toLocalDate } from '../../domain/local-date';
import { Dialog } from '../../shared/dialog';
import { Icon } from '../../shared/icon';
import { JournalCalendar } from './journal-calendar';
import { JournalSettings } from './journal-settings';

/** Jours montrés à la fois : plusieurs années d'un coup alourdiraient la page. */
const daysShown = 30;

/** Journal ouvert : la note du jour, puis les autres jours. */
@Component({
  selector: 'cap-journal-editor',
  imports: [Dialog, Icon, JournalCalendar, JournalSettings],
  templateUrl: './journal-editor.html',
  host: { class: 'page' },
})
export class JournalEditor {
  readonly closed = output();
  protected readonly store = inject(JournalStore);
  protected readonly journalSync = inject(JournalSync);
  private readonly sync = inject(YearSync);
  protected readonly maxLength = noteLength;
  protected readonly today = toLocalDate(new Date());
  protected readonly date = signal(this.today);
  protected readonly dialog = signal<'calendar' | 'settings' | 'delete' | null>(null);
  protected readonly uniting = signal(false);
  protected readonly error = signal('');

  protected readonly title = computed(() => this.describe(this.date()));
  protected readonly text = computed(() => this.store.notes()[this.date()] ?? '');
  protected readonly others = computed(() =>
    writtenDays(this.store.notes()).filter((date) => date !== this.date()),
  );
  private readonly shownCount = linkedSignal<string, number>({
    source: this.date,
    computation: () => daysShown,
  });
  protected readonly days = computed(() =>
    this.others()
      .slice(0, this.shownCount())
      .map((date) => ({
        date,
        title: this.describe(date),
        // Une ligne vide prendrait la place du texte dans l'extrait.
        excerpt: this.store.notes()[date].trim().replace(/\n+/g, '\n'),
      })),
  );

  protected showMore() {
    this.shownCount.update((count) => count + daysShown);
  }

  protected open(date: string) {
    this.dialog.set(null);
    this.date.set(date);
    window.scrollTo(0, 0);
  }

  protected delete() {
    this.store.write(this.date(), '');
    this.dialog.set(null);
  }

  protected async unite(event: Event, password: string) {
    event.preventDefault();
    this.uniting.set(true);
    this.error.set('');
    try {
      await this.sync.uniteJournals(password);
    } catch (error) {
      this.error.set(describeJournalError(error));
    } finally {
      this.uniting.set(false);
    }
  }

  private describe(date: string) {
    return formatDay(date, { withYear: date.slice(0, 4) !== this.today.slice(0, 4) });
  }
}
