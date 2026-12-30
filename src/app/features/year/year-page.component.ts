import { Component, computed, inject } from '@angular/core';
import { YearStore } from '../../core/year-store';
import { activeWeeks, daysOf } from '../../domain/calendar';
import { altitudeOf, landmarks } from '../../domain/climb';
import { toLocalDate } from '../../domain/local-date';
import { Icon } from '../../shared/icon';
import { DayGrid } from './day-grid';

@Component({
  selector: 'cap-year-page',
  imports: [DayGrid, Icon],
  templateUrl: './year-page.component.html',
})
export class YearPage {
  private readonly store = inject(YearStore);
  protected readonly year = this.store.year;
  protected readonly altitude = computed(() => altitudeOf(this.year().posts));
  protected readonly today = toLocalDate(new Date());
  protected readonly days = computed(() => daysOf(this.year()));
  protected readonly activeWeeks = computed(() => activeWeeks(this.days()));
  protected readonly efforts = computed(() =>
    this.store.plan().goals.map((goal) => ({
      goal,
      meters: altitudeOf(this.year().posts.filter((post) => post.goalId === goal.id)),
    })),
  );
  protected readonly most = computed(() => Math.max(1, ...this.efforts().map(({ meters }) => meters)));
  protected readonly landmarks = computed(() =>
    landmarks.map((landmark) => ({ ...landmark, reached: landmark.altitude <= this.altitude() })),
  );
}
