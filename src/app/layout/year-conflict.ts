import { Component, inject, signal } from '@angular/core';
import { describeIdentityError } from '../core/identity-api';
import { Notifications } from '../core/notifications';
import { YearSync } from '../core/year-sync';
import { Dialog } from '../shared/dialog';

/** Demande quelle année garder quand l'appareil et Drive en ont chacun une différente. */
@Component({
  selector: 'cap-year-conflict',
  imports: [Dialog],
  template: `
    @if (sync.conflict(); as conflict) {
      <div class="nz-alert nz-alert-warning year-conflict" role="alert">
        <p>
          @if (conflict.localFrozen) {
            Ton Drive contient une autre année {{ conflict.remote.year }} : «
            {{ conflict.remote.slogan }} ». Rien n’a été changé. Laquelle veux-tu garder ?
          } @else {
            Ton année {{ conflict.remote.year }} est déjà figée dans ton Drive : «
            {{ conflict.remote.slogan }} ». Ton brouillon n’a pas été changé.
          }
        </p>
        <div class="actions">
          <button class="nz-button nz-button-secondary" type="button" (click)="choice.set('remote')">
            Prendre celle de Drive
          </button>
          @if (conflict.localFrozen) {
            <button class="nz-button nz-button-secondary" type="button" (click)="choice.set('local')">
              Garder celle d’ici
            </button>
          }
        </div>
      </div>
      @if (choice(); as kept) {
        <cap-dialog
          [title]="kept === 'remote' ? 'Prendre l’année de Drive ?' : 'Garder l’année d’ici ?'"
          (closed)="choice.set(null)"
        >
          <p>
            @if (kept === 'local') {
              L’année de Drive sera remplacée, aussi pour tes autres appareils. Path la télécharge
              d’abord dans un fichier.
            } @else if (conflict.localFrozen) {
              L’année de cet appareil sera remplacée. Path la télécharge d’abord dans un fichier.
            } @else {
              Ton brouillon sera effacé de cet appareil.
            }
          </p>
          <div class="nz-dialog-actions">
            <button class="nz-button nz-button-secondary" type="button" (click)="choice.set(null)">
              Annuler
            </button>
            <button
              class="nz-button nz-button-danger"
              type="button"
              [disabled]="busy()"
              (click)="confirm(kept)"
            >
              Remplacer
            </button>
          </div>
        </cap-dialog>
      }
    }
  `,
})
export class YearConflictBanner {
  protected readonly sync = inject(YearSync);
  private readonly notifications = inject(Notifications);
  protected readonly choice = signal<'remote' | 'local' | null>(null);
  protected readonly busy = signal(false);

  protected async confirm(kept: 'remote' | 'local') {
    this.busy.set(true);
    try {
      await (kept === 'remote' ? this.sync.keepRemote() : this.sync.keepLocal());
    } catch (error) {
      console.error('Année non remplacée :', error);
      this.notifications.show(describeIdentityError(error), { variant: 'error', duration: 8000 });
    } finally {
      this.busy.set(false);
      this.choice.set(null);
    }
  }
}
