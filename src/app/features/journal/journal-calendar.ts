import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { Notes } from '../../domain/journal';
import { formatDay, toLocalDate, weekdayOf } from '../../domain/local-date';
import { Dialog } from '../../shared/dialog';
import { Icon } from '../../shared/icon';

/** Choix d'un jour passé, avec les jours déjà écrits. */
@Component({
  selector: 'cap-journal-calendar',
  imports: [Dialog, Icon],
  template: `
    <cap-dialog title="Choisir un jour" (closed)="closed.emit()">
      <div class="calendar-head">
        <button
          class="nz-button nz-button-ghost nz-icon-button"
          type="button"
          aria-label="Mois précédent"
          (click)="move(-1)"
        >
          <svg capIcon="chevron-left"></svg>
        </button>
        <strong aria-live="polite">{{ title() }}</strong>
        <button
          class="nz-button nz-button-ghost nz-icon-button"
          type="button"
          aria-label="Mois suivant"
          [disabled]="month() >= today().slice(0, 7)"
          (click)="move(1)"
        >
          <svg capIcon="chevron-right"></svg>
        </button>
      </div>
      <div class="calendar">
        @for (weekday of weekdays; track $index) {
          <small aria-hidden="true">{{ weekday }}</small>
        }
        @for (blank of blanks(); track $index) {
          <span></span>
        }
        @for (day of days(); track day.date) {
          <button
            type="button"
            [class.written]="day.written"
            [disabled]="day.date > today()"
            [attr.aria-label]="day.label"
            [attr.aria-current]="day.date === selected() ? 'date' : null"
            (click)="picked.emit(day.date)"
          >
            {{ day.number }}
          </button>
        }
      </div>
    </cap-dialog>
  `,
})
export class JournalCalendar {
  readonly notes = input.required<Notes>();
  readonly selected = input.required<string>();
  readonly today = input.required<string>();
  readonly picked = output<string>();
  readonly closed = output();
  protected readonly weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  /** Au format AAAA-MM. */
  protected readonly month = linkedSignal(() => this.selected().slice(0, 7));
  private readonly first = computed(() => {
    const [year, month] = this.month().split('-').map(Number);
    return new Date(year, month - 1, 1);
  });

  protected readonly title = computed(() =>
    this.first().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
  );
  protected readonly blanks = computed(() => Array.from({ length: weekdayOf(`${this.month()}-01`) }));
  protected readonly days = computed(() => {
    const first = this.first();
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return Array.from({ length: count }, (_, index) => {
      const date = `${this.month()}-${String(index + 1).padStart(2, '0')}`;
      const written = date in this.notes();
      return { date, number: index + 1, written, label: formatDay(date) + (written ? ', écrit' : '') };
    });
  });

  protected move(months: number) {
    const first = this.first();
    const next = new Date(first.getFullYear(), first.getMonth() + months, 1);
    this.month.set(toLocalDate(next).slice(0, 7));
  }
}
