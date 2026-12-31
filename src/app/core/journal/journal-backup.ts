import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { toPlainText } from '../../domain/journal';
import { JournalError } from '../../domain/journal-error';
import { parseJournal, serializeJournal } from '../../domain/journal-export';
import { formatDay } from '../../domain/local-date';
import { downloadFile } from '../download';
import { Notifications } from '../notifications';
import { JournalStore } from './journal-store';

/** Enregistre le journal dans un fichier, et reprend une sauvegarde chiffrée. */
@Injectable({ providedIn: 'root' })
export class JournalBackup {
  private readonly store = inject(JournalStore);
  private readonly notifications = inject(Notifications);
  private readonly router = inject(Router);

  async downloadEncrypted() {
    try {
      const content = serializeJournal(await this.store.export());
      downloadFile('path-journal.json', content, 'application/json');
      this.notifications.show('Ta sauvegarde chiffrée est enregistrée.', { variant: 'success' });
    } catch (error) {
      console.error('Export du journal impossible :', error);
      this.notifications.show('L’export n’a pas pu lire ton journal.', { variant: 'error' });
    }
  }

  downloadText() {
    const content = toPlainText(this.store.notes(), (date) => formatDay(date, { withYear: true }));
    downloadFile('path-journal.txt', content, 'text/plain;charset=utf-8');
    this.notifications.show('Ton journal est enregistré en clair : range bien ce fichier.');
  }

  /** Renvoie faux si le fichier n'est pas un journal. Sinon, le reprend ou explique le refus. */
  async restore(file: File): Promise<boolean> {
    try {
      const backup = parseJournal(await file.text());
      if (!backup) return false;
      const restored = await this.store.restore(backup);
      await this.router.navigateByUrl('/note');
      if (!restored || !this.store.isOpen()) {
        this.notifications.show(
          restored
            ? 'Ton journal est là. Ouvre-le avec son mot de passe.'
            : 'Ouvre ton journal pour y ajouter les jours de la sauvegarde.',
          { duration: 8000 },
        );
      }
    } catch (error) {
      if (!(error instanceof JournalError)) console.error('Import du journal impossible :', error);
      const message =
        error instanceof JournalError ? error.message : 'Le journal n’a pas pu être repris.';
      this.notifications.show(message, { variant: 'error', duration: 8000 });
    }
    return true;
  }
}
