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

  /** `findPhoto` va chercher une photo absente de l'appareil, et échoue si Drive ne répond pas. */
  async download(findPhoto: (id: string) => Promise<string | undefined>) {
    let reachable = true;
    try {
      const missing = await this.save(this.store.year(), async (id) => {
        const stored = await this.store.readPhoto(id);
        if (stored || !reachable) return stored;
        this.notifications.show('Path récupère les photos de ton Drive…', { duration: 0 });
        try {
          return await findPhoto(id);
        } catch (error) {
          console.warn('Drive ne répond pas :', error);
          reachable = false;
          return undefined;
        }
      });
      if (missing) this.notifications.show(describeMissing(missing, reachable), incomplete);
      else this.notifications.show('Ton année est exportée.', { variant: 'success' });
    } catch (error) {
      console.error('Export impossible :', error);
      this.notifications.show('L’export n’a pas pu lire ton année.', { variant: 'error' });
    }
  }

  /** Enregistre une année avant son remplacement, et dit si des photos étaient déjà perdues. */
  async saveReplaced(year: Year, readPhoto: (id: string) => Promise<string | undefined>) {
    const missing = await this.save(year, readPhoto);
    if (missing) this.notifications.show(describeMissing(missing, true), incomplete);
  }

  /**
   * Enregistre une année dans un fichier et renvoie le nombre de photos introuvables. Échoue si
   * `readPhoto` échoue : le fichier n'est alors pas créé.
   */
  private async save(year: Year, readPhoto: (id: string) => Promise<string | undefined>) {
    const photos: Record<string, string> = {};
    let missing = 0;
    for (const id of photoIdsOf(year)) {
      const data = await readPhoto(id);
      if (data) photos[id] = data;
      else missing++;
    }
    const content = serializeExport({ year, photos });
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `path-${year.year}.json`;
    link.click();
    // Le navigateur lit l'adresse après le clic.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return missing;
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

const incomplete = { variant: 'warning', duration: 0 } as const;

function describeMissing(missing: number, reachable: boolean) {
  const count = missing > 1 ? `${missing} photos` : '1 photo';
  return reachable
    ? `Export enregistré sans ${count}, introuvable${missing > 1 ? 's' : ''} ici et dans ton Drive.`
    : `Export incomplet : il manque ${count} de ton Drive. Vérifie ta connexion, puis recommence.`;
}

function describe(error: unknown) {
  const code = error instanceof YearError ? error.code : null;
  if (code === 'invalid') return 'Ce fichier n’est pas un export de Path.';
  if (code === 'other-year') return 'Cet export vient d’une autre année que celle ouverte ici.';
  return 'L’année n’a pas pu être enregistrée sur cet appareil.';
}
