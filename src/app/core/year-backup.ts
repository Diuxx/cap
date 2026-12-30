import { inject, Injectable } from '@angular/core';
import { photoIdsOf } from '../domain/merge';
import { Year, YearError } from '../domain/year';
import { parseExport, serializeExport } from '../domain/year-export';
import { Notifications } from './notifications';
import { YearStore } from './year-store';

/** Enregistre une année et ses photos dans un fichier, et la relit. */
@Injectable({ providedIn: 'root' })
export class YearBackup {
  private readonly store = inject(YearStore);
  private readonly notifications = inject(Notifications);

  async download() {
    try {
      await this.save(this.store.year(), (id) => this.store.readPhoto(id));
    } catch (error) {
      console.error('Export impossible :', error);
      this.notifications.show('L’export n’a pas pu lire ton année.', { variant: 'error' });
    }
  }

  /** Télécharge une année. Échoue si une photo ne peut pas être lue. */
  async save(year: Year, readPhoto: (id: string) => Promise<string | undefined>) {
    const photos: Record<string, string> = {};
    for (const id of photoIdsOf(year)) {
      const data = await readPhoto(id);
      if (data) photos[id] = data;
    }
    const content = serializeExport({ year, photos });
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `path-${year.year}.json`;
    link.click();
    // Le navigateur lit l'adresse après le clic.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  /** Renvoie false après avoir expliqué pourquoi le fichier est refusé. Rien n'est alors écrit. */
  async restore(file: File): Promise<boolean> {
    try {
      const { year, photos } = parseExport(await file.text());
      await this.store.restore(year, photos);
      this.notifications.show(`Ton année ${year.year} est là.`, { variant: 'success' });
      return true;
    } catch (error) {
      if (!(error instanceof YearError)) console.error('Import impossible :', error);
      this.notifications.show(describe(error), { variant: 'error', duration: 8000 });
      return false;
    }
  }
}

function describe(error: unknown) {
  const code = error instanceof YearError ? error.code : null;
  if (code === 'invalid') return 'Ce fichier n’est pas un export de Path.';
  if (code === 'other-year') return 'Cet export vient d’une autre année que celle ouverte ici.';
  return 'L’année n’a pas pu être enregistrée sur cet appareil.';
}
