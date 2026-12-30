import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { toLocalDate } from '../domain/local-date';
import { emptyYear, freeze, planningYear, Year, YearError } from '../domain/year';
import { Notifications } from './notifications';
import { YearStorage } from './year-storage';

/** Année ouverte : un brouillon à préparer, ou l'année figée en cours. */
@Injectable({ providedIn: 'root' })
export class YearStore {
  private readonly storage = inject(YearStorage);
  private readonly notifications = inject(Notifications);
  private readonly router = inject(Router);
  private readonly state = signal(emptyYear(planningYear(new Date())));
  readonly year = this.state.asReadonly();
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

  /** Renvoie false si l'année n'a pas été figée ; la raison est alors affichée. */
  async freeze(): Promise<boolean> {
    const reviewed = this.state();
    await this.writes;
    try {
      const today = toLocalDate(new Date());
      const frozen = await this.storage.update(reviewed.year, (stored) =>
        freeze(stored, reviewed, today),
      );
      this.state.set(frozen);
    } catch (error) {
      await this.explain(error);
      return false;
    }
    // Sans cette demande, le navigateur peut effacer les données d'un site peu visité.
    navigator.storage?.persist?.().catch((error) => console.warn('Stockage durable refusé :', error));
    return true;
  }

  private async open() {
    const today = new Date();
    try {
      const current = await this.storage.read(today.getFullYear());
      if (current?.frozenOn) return this.state.set(current);
      const year = planningYear(today);
      this.state.set((await this.storage.read(year)) ?? emptyYear(year));
    } catch (error) {
      console.error('Année illisible :', error);
      this.unreadable.set(true);
    }
  }

  private async explain(error: unknown) {
    const code = error instanceof YearError ? error.code : null;
    if (code !== 'frozen' && code !== 'changed-elsewhere') {
      console.error('Année non enregistrée :', error);
      const message = 'Ce changement n’est pas enregistré sur cet appareil.';
      return this.notifications.show(message, { variant: 'error', duration: 0 });
    }
    // Un autre onglet est allé plus loin : on repart de ce qu'il a enregistré.
    await this.open();
    if (code === 'frozen') {
      await this.router.navigateByUrl('/objectifs');
      this.notifications.show('Cette année a déjà été figée dans un autre onglet.');
    } else {
      this.notifications.show('Ton année a changé dans un autre onglet. Relis-la avant de la figer.');
    }
  }
}
