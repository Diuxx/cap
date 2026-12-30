import { Component, computed, input } from '@angular/core';
import { Day } from '../../domain/calendar';
import { formatLocalDate } from '../../domain/local-date';

/** Un carré et son écart, en unités du dessin. */
const pitch = 12;
const header = 18;

/** Un carré par jour, une colonne par semaine, en deux moitiés qui se placent selon la largeur. */
@Component({
  selector: 'cap-day-grid',
  template: `
    @for (half of halves(); track $index) {
      <svg [attr.viewBox]="half.viewBox" aria-hidden="true">
        @for (month of half.months; track month.name) {
          <text y="11" [attr.x]="month.x">{{ month.name }}</text>
        }
        @for (day of half.days; track day.date) {
          <rect
            width="10"
            height="10"
            rx="2"
            [attr.x]="day.x"
            [attr.y]="day.y"
            [attr.data-level]="day.level"
            [class.today]="day.date === today()"
          >
            @if (day.meters) {
              <svg:title>{{ day.title }}</svg:title>
            }
          </rect>
        }
      </svg>
    }
    <ul class="spoken">
      @for (month of spoken(); track month.name) {
        <li>{{ month.name }} : {{ month.count }}</li>
      }
    </ul>
  `,
})
export class DayGrid {
  readonly days = input.required<readonly Day[]>();
  readonly today = input.required<string>();

  protected readonly halves = computed(() => {
    const days = this.days();
    const july = days.findIndex(({ date }) => date.slice(5) === '07-01');
    return [draw(days.slice(0, july)), draw(days.slice(july))];
  });

  /** Lu à la place du dessin : seulement les mois où quelque chose a été posté. */
  protected readonly spoken = computed(() => {
    const counts = new Map<string, number>();
    for (const { date, meters } of this.days()) {
      const month = monthName(date, 'long');
      if (meters) counts.set(month, (counts.get(month) ?? 0) + 1);
    }
    return [...counts].map(([name, count]) => ({
      name,
      count: count > 1 ? `${count} jours avec un post` : '1 jour avec un post',
    }));
  });
}

function draw(days: readonly Day[]) {
  const firstWeek = days[0].week;
  const cells = days.map((day) => ({
    ...day,
    x: (day.week - firstWeek) * pitch + 1,
    y: header + day.weekday * pitch + 1,
    level: levelOf(day.meters),
    title: `${formatLocalDate(day.date)} : ${day.meters} m`,
  }));
  const width = (days[days.length - 1].week - firstWeek + 1) * pitch;
  return {
    viewBox: `0 0 ${width} ${header + 7 * pitch}`,
    days: cells,
    months: cells
      .filter(({ date }) => date.endsWith('-01'))
      .map(({ date, x }) => ({ name: monthName(date, 'short'), x })),
  };
}

function monthName(date: string, month: 'long' | 'short') {
  const [year, index] = date.split('-').map(Number);
  return new Date(year, index - 1, 1).toLocaleDateString('fr-FR', { month });
}

function levelOf(meters: number) {
  if (meters === 0) return 0;
  if (meters < 20) return 1;
  return meters < 60 ? 2 : 3;
}
