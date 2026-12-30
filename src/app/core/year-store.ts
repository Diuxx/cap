import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { toLocalDate } from '../domain/local-date';
import { isSameYear } from '../domain/merge';
import { emptyYear, freeze, planningYear, planOf, restore, Year, YearError } from '../domain/year';
import { Notifications } from './notifications';
import { PhotoChanges, YearStorage } from './year-storage';

/** Année ouverte : un brouillon à préparer, ou l'année figée en cours. */
@Injectable({ providedIn: 'root' })
export class YearStore {
  private readonly storage = inject(YearStorage);
  private readonly notifications = inject(Notifications);
  private readonly router = inject(Router);
  private readonly state = signal(emptyYear(planningYear(new Date())));
  readonly year = this.state.asReadonly();
  /** Slogan et objectifs en vigueur, corrections comprises. */
  readonly plan = computed(() => planOf(this.state()), {
    // Une synchronisation sans effet sur le plan ne doit pas remettre à zéro une correction en cours.
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  });
  readonly unreadable = signal(false);
  private loading: Promise<void> | undefined;
  private writes = Promise.resolve();

  /** Lit l'année une seule fois. Les écrans attendent la fin par les gardes de route. */
  load() {
    return (this.loading ??= this.open());
  }

  /** Affiche le changement tout de suite, puis l'enregistre après les précédents. */
  change(edit: (year: Year) => Year) {
    const { year } = this.state();
    this.state.update(edit);
    this.writes = this.writes.then(async () => {
      try {
        await this.storage.update(year, edit);
      } catch (error) {
        await this.explain(error);
      }
    });
  }

  /** Enregistre d'abord, affiche ensuite. Renvoie false après avoir expliqué un échec. */
  async commit(edit: (year: Year) => Year, photos?: PhotoChanges): Promise<boolean> {
    await this.writes;
    try {
      this.state.set(await this.storage.update(this.state().year, edit, photos));
      return true;
    } catch (error) {
      await this.explain(error);
      return false;
    }
  }

  readPhoto(id: string) {
    return this.storage.readPhoto(id);
  }

  /** Relit l'année après une synchronisation, sans gêner une saisie en cours. */
  async refresh() {
    await this.writes;
    await this.open();
    if (this.state().frozenOn && this.router.url.startsWith('/preparer')) {
      await this.router.navigateByUrl('/fil');
    }
  }

  /** Remet une année exportée, puis ouvre celle du moment. Laisse passer l'erreur, propre à l'import. */
  async restore(exported: Year, photos: Readonly<Record<string, string>>) {
    const today = new Date();
    if (exported.year !== today.getFullYear() && exported.year !== planningYear(today)) {
      throw new YearError('other-year');
    }
    await this.writes;
    await this.storage.update(exported.year, (stored) => restore(stored, exported), { put: photos });
    await this.open();
  }

  /** Renvoie false si l'année n'a pas été figée ; la raison est alors affichée. */
  async freeze(): Promise<boolean> {
    const reviewed = this.state();
    const today = toLocalDate(new Date());
    if (!(await this.commit((stored) => freeze(stored, reviewed, today)))) return false;
    // Sans cette demande, le navigateur peut effacer les données d'un site peu visité.
    navigator.storage?.persist?.().catch((error) => console.warn('Stockage durable refusé :', error));
    return true;
  }

  private async open() {
    const today = new Date();
    const before = this.state();
    try {
      let next = await this.storage.read(today.getFullYear());
      if (!next?.frozenOn) {
        const year = planningYear(today);
        next = (await this.storage.read(year)) ?? emptyYear(year);
      }
      // Un changement fait pendant la lecture est plus récent qu'elle.
      if (this.state() === before && !isSameYear(before, next)) this.state.set(next);
    } catch (error) {
      console.error('Année illisible :', error);
      this.unreadable.set(true);
    }
  }

  private async explain(error: unknown) {
    const code = error instanceof YearError ? error.code : null;
    if (code === 'missing') {
      await this.open();
      return this.notifications.show(
        'Ce post a été supprimé dans un autre onglet ou sur un autre appareil.',
      );
    }
    if (code === 'no-corrections') {
      await this.open();
      return this.notifications.show('Tes 3 corrections de l’année sont déjà utilisées.');
    }
    if (code !== 'frozen' && code !== 'changed-elsewhere') {
      console.error('Année non enregistrée :', error);
      const message = 'Ce changement n’est pas enregistré sur cet appareil.';
      return this.notifications.show(message, { variant: 'error', duration: 0 });
    }
    // Un autre onglet est allé plus loin : on repart de ce qu'il a enregistré.
    await this.open();
    if (code === 'frozen') {
      await this.router.navigateByUrl('/fil');
      this.notifications.show(
        'Cette année a déjà été figée dans un autre onglet ou sur un autre appareil.',
      );
    } else {
      this.notifications.show('Ton année a changé ailleurs. Relis-la avant de valider.');
    }
  }
}
