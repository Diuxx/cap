import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { dayIndex, lastOvertaken, risesOf } from '../../domain/energy';
import { addDays, formatLocalDate, formatRecentDate } from '../../domain/local-date';
import { Year } from '../../domain/year';
import { risingCurve } from './rising-curve';

const height = 280;
const plot = { left: 48, right: 12, top: 16, bottom: 28 };
/** L'axe s'allonge avec l'année : au début, douze mois écraseraient les courbes. */
const fewestMonths = 3;
const daysBetweenReadings = 14;
/** Écart, en pixels, sous lequel deux courbes se touchent du même doigt. */
const touchSpread = 8;
const altitudeSteps = [50, 100, 200, 500, 1000, 2000];
const mostSteps = 4;

/** Une courbe par objectif. En toucher une, ou son nom dans la liste, la met en avant. */
@Component({
  selector: 'cap-energy-curves',
  templateUrl: './energy-curves.html',
})
export class EnergyCurves {
  readonly year = input.required<Year>();
  readonly today = input.required<string>();

  protected readonly height = height;
  protected readonly plot = plot;
  protected readonly selectedId = signal<string | null>(null);
  /** Jour montré par le pointeur, ou null pour le jour présent. */
  private readonly pointedDay = signal<number | null>(null);
  protected readonly width = signal(320);
  private readonly chart = viewChild.required<ElementRef<SVGSVGElement>>('chart');

  protected readonly rises = computed(() => risesOf(this.year()));
  private readonly lastDay = computed(() => dayIndex(this.today(), this.year().year));
  private readonly readDay = computed(() => this.pointedDay() ?? this.lastDay());
  protected readonly highest = computed(() =>
    Math.max(0, ...this.rises().map(({ altitudes }) => altitudes[this.lastDay()])),
  );
  protected readonly selected = computed(() => this.rises().find(({ id }) => id === this.selectedId()));

  protected readonly readDate = computed(() => {
    const day = this.pointedDay();
    return formatLocalDate(day === null ? this.today() : this.dateOf(day), { withYear: false });
  });

  protected readonly story = computed(() => {
    if (!this.highest()) return 'Tout part d’ici. Chaque avancée fera monter la courbe de son objectif.';
    const rise = this.selected();
    if (!rise) return 'Touche une courbe pour voir son objectif.';
    if (!rise.altitudes[this.lastDay()]) return 'attend ta première avancée.';
    const overtaken = lastOvertaken(this.rises(), rise, this.today(), this.year().year);
    if (!overtaken) return 'avance à son rythme.';
    return `est passé devant « ${overtaken.title} » ${formatRecentDate(overtaken.date, this.today())}.`;
  });

  private readonly scale = computed(() => {
    const { year } = this.year();
    const month = Number(this.dateOf(this.lastDay()).slice(5, 7));
    const months = Math.max(fewestMonths, month);
    const starts = Array.from({ length: months + 1 }, (_, i) =>
      i === 12
        ? dayIndex(`${year}-12-31`, year)
        : dayIndex(`${year}-${String(i + 1).padStart(2, '0')}-01`, year),
    );
    const step =
      altitudeSteps.find((candidate) => this.highest() <= candidate * mostSteps) ??
      altitudeSteps.at(-1)!;
    const top = Math.max(2, Math.ceil(this.highest() / step)) * step;
    const innerWidth = this.width() - plot.left - plot.right;
    const innerHeight = height - plot.top - plot.bottom;
    return {
      starts,
      step,
      top,
      x: (day: number) => plot.left + (day / starts[months]) * innerWidth,
      y: (altitude: number) => height - plot.bottom - (altitude / top) * innerHeight,
      dayAt: (x: number) => Math.round(((x - plot.left) / innerWidth) * starts[months]),
    };
  });

  protected readonly levels = computed(() => {
    const { step, top, y } = this.scale();
    return Array.from({ length: top / step + 1 }, (_, i) => ({
      y: y(i * step),
      label: i ? (i * step).toLocaleString('fr-FR') : '0 m',
    }));
  });

  protected readonly months = computed(() => {
    const { starts, x } = this.scale();
    const isRoomy = x(starts[1]) - x(0) > 44;
    return starts.slice(1).map((end, i) => ({
      x: (x(starts[i]) + x(end)) / 2,
      name: new Date(2027, i, 1).toLocaleDateString('fr-FR', { month: isRoomy ? 'short' : 'narrow' }),
    }));
  });

  protected readonly curves = computed(() => {
    const { x, y } = this.scale();
    const last = this.lastDay();
    const days = Array.from(
      { length: Math.ceil(last / daysBetweenReadings) },
      (_, i) => i * daysBetweenReadings,
    );
    days.push(last);
    const curves = this.rises().map(({ id, altitudes }, tone) => ({
      id,
      tone,
      isSelected: id === this.selectedId(),
      path: risingCurve(days.map((day) => [x(day), y(altitudes[day])] as const)),
      end: { x: x(last), y: y(altitudes[last]) },
    }));
    // La courbe choisie se dessine par-dessus les autres.
    return curves.sort((a, b) => Number(a.isSelected) - Number(b.isSelected));
  });

  protected readonly pointer = computed(() =>
    this.pointedDay() === null ? null : this.scale().x(this.readDay()),
  );

  protected readonly value = computed(() => {
    const rise = this.selected();
    if (!rise || !this.highest()) return null;
    const altitude = rise.altitudes[this.readDay()];
    const { x, y } = this.scale();
    return {
      x: Math.max(plot.left + 48, x(this.readDay()) - 12),
      y: Math.max(plot.top + 4, y(altitude) - 12),
      text: toMeters(altitude),
    };
  });

  protected readonly rows = computed(() =>
    this.rises()
      .map(({ id, title, altitudes }, tone) => ({
        id,
        title,
        tone,
        altitude: altitudes[this.readDay()],
      }))
      .sort((a, b) => b.altitude - a.altitude)
      .map((row) => ({ ...row, meters: toMeters(row.altitude) })),
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.width.set(this.chart().nativeElement.clientWidth);
      const observer = new ResizeObserver(([entry]) => this.width.set(entry.contentRect.width));
      observer.observe(this.chart().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected toggle(id: string) {
    this.selectedId.update((selected) => (selected === id ? null : id));
  }

  protected point(event: PointerEvent) {
    this.pointedDay.set(this.dayUnder(event));
  }

  protected leave() {
    this.pointedDay.set(null);
  }

  /** Choisit la courbe touchée. Là où plusieurs se confondent, chaque appui passe à la suivante. */
  protected pick(event: MouseEvent) {
    if (!this.highest()) return;
    const day = this.dayUnder(event);
    const top = this.chart().nativeElement.getBoundingClientRect().top;
    const distances = this.rises().map(({ id, altitudes }) => ({
      id,
      distance: Math.abs(this.scale().y(altitudes[day]) - (event.clientY - top)),
    }));
    const nearest = Math.min(...distances.map(({ distance }) => distance));
    const touched = distances
      .filter(({ distance }) => distance <= nearest + touchSpread)
      .map(({ id }) => id);
    const next = touched.indexOf(this.selectedId() ?? '') + 1;
    this.selectedId.set(touched[next] ?? null);
  }

  private dayUnder({ clientX }: MouseEvent) {
    const { left } = this.chart().nativeElement.getBoundingClientRect();
    return Math.min(this.lastDay(), Math.max(0, this.scale().dayAt(clientX - left)));
  }

  private dateOf(day: number) {
    return addDays(`${this.year().year}-01-01`, day);
  }
}

function toMeters(altitude: number) {
  return `${altitude.toLocaleString('fr-FR')} m`;
}
