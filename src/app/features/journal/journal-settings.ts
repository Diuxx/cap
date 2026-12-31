import { Component, inject, output, resource, signal } from '@angular/core';
import { DeviceKey } from '../../core/journal/device-key';
import { JournalBackup } from '../../core/journal/journal-backup';
import { JournalStore } from '../../core/journal/journal-store';
import { Notifications } from '../../core/notifications';
import { checkNewPassword, passwordLength } from '../../domain/journal';
import { describeJournalError } from '../../domain/journal-error';
import { Dialog } from '../../shared/dialog';
import { RecoveryKey } from './recovery-key';

@Component({
  selector: 'cap-journal-settings',
  imports: [Dialog, RecoveryKey],
  templateUrl: './journal-settings.html',
})
export class JournalSettings {
  readonly closed = output();
  protected readonly store = inject(JournalStore);
  protected readonly backup = inject(JournalBackup);
  private readonly device = inject(DeviceKey);
  private readonly notifications = inject(Notifications);
  protected readonly passwordLength = passwordLength;
  protected readonly view = signal<'list' | 'password' | 'recovery'>('list');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly available = resource({ loader: () => this.device.isAvailable() });
  protected readonly recoveryKey = resource({
    params: () => (this.view() === 'recovery' ? true : undefined),
    loader: () => this.store.readRecoveryKey(),
  });

  protected deviceText() {
    if (this.store.opensWithDevice()) return 'Empreinte, visage ou code de l’appareil';
    if (this.available.value() === false) return 'Cet appareil ou ce navigateur ne le permet pas';
    return 'Mot de passe demandé à chaque ouverture';
  }

  protected toggleDevice() {
    return this.attempt(() =>
      this.store.opensWithDevice() ? this.store.deactivateDevice() : this.store.activateDevice(),
    );
  }

  protected async changePassword(event: Event, current: string, next: string, confirmation: string) {
    event.preventDefault();
    this.error.set(checkNewPassword(next, confirmation));
    if (this.error()) return;
    if (!(await this.attempt(() => this.store.changePassword(current, next)))) return;
    this.closed.emit();
    this.notifications.show('Ton mot de passe est changé.', { variant: 'success' });
  }

  private async attempt(action: () => Promise<unknown>) {
    if (this.busy()) return false;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
      return true;
    } catch (error) {
      this.error.set(describeJournalError(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
