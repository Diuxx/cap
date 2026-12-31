import { afterNextRender, Component, computed, ElementRef, inject, output } from '@angular/core';
import { Router } from '@angular/router';
import { JournalBackup } from '../core/journal/journal-backup';
import { SyncStatus } from '../core/sync-status';
import { YearBackup } from '../core/year-backup';
import { YearStore } from '../core/year-store';
import { YearSync } from '../core/year-sync';
import { isBlank } from '../domain/year';
import { exportTypes } from '../domain/year-export';
import { FilePicker } from '../shared/file-picker';
import { Icon } from '../shared/icon';

/** Compte Google, synchronisation, fichier d'export et fond animé, au bout de l'en-tête. */
@Component({
  selector: 'details[capAccountMenu]',
  imports: [FilePicker, Icon],
  host: { class: 'nz-dropdown nz-profile-menu' },
  template: `
    <summary class="nz-profile-trigger" aria-label="Compte et sauvegarde">
      @if (sync.user()) {
        <span class="nz-avatar" aria-hidden="true">
          {{ initial() }}
          @if (picture(); as source) {
            <img [src]="source" alt="" referrerpolicy="no-referrer" />
          }
        </span>
      } @else {
        <svg capIcon="user"></svg>
      }
    </summary>
    <div class="nz-dropdown-panel">
      <div class="nz-profile-heading">
        @if (sync.user(); as user) {
          <strong>{{ user.name ?? 'Compte Google' }}</strong>
          <small>{{ user.email }}</small>
        } @else {
          <strong>Aucun compte connecté</strong>
        }
        <small>{{ status.label() }}. {{ status.detail() }}</small>
      </div>
      <hr />
      @switch (status.action()) {
        @case ('link') {
          <button type="button" [disabled]="status.busy()" (click)="status.link()">
            <svg capIcon="user"></svg>Se connecter avec Google
          </button>
        }
        @case ('reconnect') {
          <button type="button" (click)="sync.reconnect()">
            <svg capIcon="user"></svg>Se reconnecter à Google
          </button>
        }
        @case ('sync') {
          <button type="button" (click)="sync.sync()">
            <svg capIcon="refresh-cw"></svg>Synchroniser
          </button>
        }
      }
      @if (year().frozenOn) {
        <button type="button" (click)="download()">
          <svg capIcon="download"></svg>Exporter mon année
        </button>
      }
      @if (importable()) {
        <button [capFilePicker]="exportTypes" (picked)="restore($event)">
          <svg capIcon="upload"></svg>Importer un export
        </button>
      }
      <button type="button" (click)="backgroundOpened.emit()">
        <svg capIcon="sun"></svg>Fond animé
      </button>
      @if (sync.user()) {
        <button type="button" [disabled]="status.busy()" (click)="status.logout()">
          <svg capIcon="log-out"></svg>Se déconnecter de Google
        </button>
      }
    </div>
  `,
})
export class AccountMenu {
  /** Le réglage s'ouvre hors du menu, qui se referme au clic. */
  readonly backgroundOpened = output();
  protected readonly year = inject(YearStore).year;
  protected readonly sync = inject(YearSync);
  protected readonly status = inject(SyncStatus);
  protected readonly backup = inject(YearBackup);
  private readonly journalBackup = inject(JournalBackup);
  private readonly router = inject(Router);
  protected readonly exportTypes = exportTypes;
  /** Un import remplacerait un brouillon commencé : il n'est proposé que s'il n'y a rien à perdre. */
  protected readonly importable = computed(() => !!this.year().frozenOn || isBlank(this.year()));

  protected readonly initial = computed(() => {
    const user = this.sync.user();
    return Array.from(user?.name || user?.email || '')[0]?.toUpperCase();
  });
  protected readonly picture = computed(() => {
    const url = this.sync.user()?.picture;
    return url?.startsWith('https://') ? url : null;
  });

  constructor() {
    const menu = inject<ElementRef<HTMLDetailsElement>>(ElementRef).nativeElement;
    afterNextRender(() => window.nicolabzComponents.initializeDropdown(menu));
  }

  protected download() {
    return this.backup.download((id) => this.sync.findPhoto(id));
  }

  protected async restore(file: File) {
    if (await this.journalBackup.restore(file)) return;
    const preparing = !this.year().frozenOn;
    if ((await this.backup.restore(file)) && preparing) await this.router.navigateByUrl('/fil');
  }
}
