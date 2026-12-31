import { Component, computed, inject, signal } from '@angular/core';
import { DeviceKey } from '../../core/journal/device-key';
import { JournalKey } from '../../core/journal/journal-crypto';
import { JournalLock } from '../../core/journal/journal-lock';
import { JournalDraft, JournalStore } from '../../core/journal/journal-store';
import { JournalSync } from '../../core/journal/journal-sync';
import { YearSync } from '../../core/year-sync';
import { checkNewPassword, passwordLength } from '../../domain/journal';
import { describeJournalError } from '../../domain/journal-error';
import { JournalEditor } from './journal-editor';
import { Notebook } from './notebook';
import { RecoveryKey } from './recovery-key';

/** Étape demandée. Sans elle, l'écran suit l'état du journal. */
type Step = 'password' | 'recovery' | 'device' | 'enter' | 'forgot' | 'renew';

const creationSteps: readonly (Step | null)[] = ['password', 'recovery'];
const openingSteps: readonly (Step | null)[] = ['enter', 'forgot', 'renew'];

@Component({
  selector: 'cap-journal-page',
  imports: [JournalEditor, Notebook, RecoveryKey],
  providers: [JournalLock],
  templateUrl: './journal-page.component.html',
})
export class JournalPage {
  protected readonly store = inject(JournalStore);
  protected readonly lock = inject(JournalLock);
  protected readonly journalSync = inject(JournalSync);
  private readonly sync = inject(YearSync);
  private readonly device = inject(DeviceKey);
  protected readonly passwordLength = passwordLength;
  private readonly step = signal<Step | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly draft = signal<JournalDraft | null>(null);
  /** Journal rouvert par la clé de secours, en attente d'un nouveau mot de passe. */
  private recovered: JournalKey | null = null;

  protected readonly view = computed(() => {
    const step = this.step();
    if (this.store.unreadable()) return 'unreadable';
    if (this.store.isOpen()) return step === 'device' ? step : 'open';
    if (!this.store.exists()) return creationSteps.includes(step) ? step : 'welcome';
    return openingSteps.includes(step) ? step : 'closed';
  });
  protected readonly closedText = computed(() => {
    if (this.lock.reason()) return this.lock.reason();
    return this.sync.linked()
      ? 'Tes notes sont chiffrées sur cet appareil et dans ton Drive.'
      : 'Tes notes sont chiffrées, et seulement sur cet appareil.';
  });

  protected go(step: Step | null) {
    this.error.set('');
    this.step.set(step);
    window.scrollTo(0, 0);
  }

  /** Un journal peut déjà attendre dans Drive : en créer un deuxième obligerait à les réunir. */
  protected start() {
    return this.attempt(async () => {
      if (this.sync.linked()) {
        await this.sync.sync();
        if (this.store.exists()) return;
        if (this.sync.state() !== 'synced') {
          this.error.set(
            'Path doit d’abord vérifier que ton Drive n’a pas déjà un journal. Reconnecte-toi ou vérifie ta connexion, puis réessaie.',
          );
          return;
        }
      }
      this.go('password');
    });
  }

  protected choosePassword(event: Event, password: string, confirmation: string) {
    event.preventDefault();
    this.error.set(checkNewPassword(password, confirmation));
    if (this.error()) return;
    return this.attempt(async () => {
      const { recovered } = this;
      if (recovered) {
        await this.store.renewPassword(recovered, password);
        this.recovered = null;
        this.enter();
        return;
      }
      this.draft.set(await this.store.prepare(password));
      this.go('recovery');
    });
  }

  protected create(event: Event) {
    event.preventDefault();
    const draft = this.draft();
    if (!draft) return;
    return this.attempt(async () => {
      const canActivate = await this.device.isAvailable();
      await this.store.create(draft);
      this.draft.set(null);
      this.enter(canActivate ? 'device' : null);
    });
  }

  protected activate() {
    return this.attempt(async () => {
      await this.store.activateDevice();
      this.go(null);
    });
  }

  protected openWithDevice() {
    return this.attempt(async () => {
      await this.store.openWithDevice();
      this.enter();
    });
  }

  protected openWithPassword(event: Event, password: string) {
    event.preventDefault();
    return this.attempt(async () => {
      await this.store.openWithPassword(password);
      this.enter();
    });
  }

  protected useRecoveryKey(event: Event, text: string) {
    event.preventDefault();
    return this.attempt(async () => {
      this.recovered = await this.store.checkRecoveryKey(text);
      this.go('renew');
    });
  }

  private enter(step: Step | null = null) {
    this.lock.start();
    this.go(step);
  }

  private async attempt(action: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (error) {
      this.error.set(describeJournalError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
