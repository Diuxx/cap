import { Component, computed, inject } from '@angular/core';
import { YearBackup } from '../../core/year-backup';
import { YearStore } from '../../core/year-store';
import { altitudeByWeek, altitudeOf, landmarks, weekOf } from '../../domain/climb';
import { toLocalDate } from '../../domain/local-date';
import { exportTypes } from '../../domain/year-export';
import { FilePicker } from '../../shared/file-picker';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'cap-year-page',
  imports: [FilePicker, Icon],
  templateUrl: './year-page.component.html',
})
export class YearPage {
  private readonly store = inject(YearStore);
  protected readonly year = this.store.year;
  protected readonly backup = inject(YearBackup);
  protected readonly exportTypes = exportTypes;
  protected readonly altitude = computed(() => altitudeOf(this.year().posts));
  protected readonly weeks = computed(() => {
    const { posts, year } = this.year();
    const current = weekOf(toLocalDate(new Date()), year);
    return altitudeByWeek(posts, year).map((meters, index) => ({
      level: levelOf(meters),
      current: index === current,
    }));
  });
  protected readonly activeWeeks = computed(() => this.weeks().filter((week) => week.level > 0).length);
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

function levelOf(meters: number) {
  if (meters === 0) return 0;
  if (meters < 40) return 1;
  return meters < 100 ? 2 : 3;
}
