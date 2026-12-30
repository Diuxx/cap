import { afterNextRender, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SyncStatus } from '../core/sync-status';
import { YearStore } from '../core/year-store';
import { YearSync } from '../core/year-sync';
import { Icon } from '../shared/icon';

/** Compte Google, état de la synchronisation et geste utile, au bout de l'en-tête. */
@Component({
  selector: 'details[capAccountMenu]',
  exportAs: 'capAccountMenu',
  imports: [RouterLink, Icon],
  host: { class: 'nz-dropdown nz-profile-menu' },
  template: `
    <summary #summary class="nz-profile-trigger" aria-label="Compte et sauvegarde">
      @if (sync.user()) {
        <span class="avatar" aria-hidden="true">
          {{ initial() }}
          @if (picture(); as source) {
            <img
              [src]="source"
              alt=""
              referrerpolicy="no-referrer"
              (error)="$any($event.target).remove()"
            />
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
        <a routerLink="/annee" fragment="sauvegarde"><svg capIcon="cloud"></svg>Sauvegarde</a>
      }
      @if (sync.user()) {
        <button type="button" [disabled]="status.busy()" (click)="status.logout()">
          <svg capIcon="log-out"></svg>Se déconnecter de Google
        </button>
      }
    </div>
  `,
})
export class AccountMenu {
  protected readonly year = inject(YearStore).year;
  protected readonly sync = inject(YearSync);
  protected readonly status = inject(SyncStatus);
  private readonly menu = inject<ElementRef<HTMLDetailsElement>>(ElementRef).nativeElement;
  private readonly summary = viewChild.required<ElementRef<HTMLElement>>('summary');

  protected readonly initial = computed(() => {
    const user = this.sync.user();
    return Array.from(user?.name || user?.email || '')[0]?.toUpperCase();
  });
  protected readonly picture = computed(() => {
    const url = this.sync.user()?.picture;
    return url?.startsWith('https://') ? url : null;
  });

  constructor() {
    afterNextRender(() => window.nicolabzComponents.initializeDropdown(this.menu));
  }

  /** Ouvre le menu depuis un autre bouton de l'en-tête. */
  open(event: Event) {
    // Le design system ferme le menu à tout clic en dehors.
    event.stopPropagation();
    this.menu.open = !this.menu.open;
    this.summary().nativeElement.focus();
  }
}
