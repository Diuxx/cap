import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { downloadFile } from '../../core/download';
import { Notifications } from '../../core/notifications';
import { YearStore } from '../../core/year-store';
import { YearSync } from '../../core/year-sync';
import { monthsInto } from '../../domain/climb';
import { Post } from '../../domain/year';
import { Dialog } from '../../shared/dialog';
import { Icon } from '../../shared/icon';
import { drawShareImage, loadFonts, ShareContent, toPng } from './share-image';

/** Aperçu d'un post en image. Rien ne quitte l'appareil avant « Partager » ou « Télécharger ». */
@Component({
  selector: 'cap-share-dialog',
  imports: [Dialog, Icon],
  templateUrl: './share-dialog.html',
})
export class ShareDialog {
  readonly post = input.required<Post>();
  readonly closed = output();
  private readonly store = inject(YearStore);
  private readonly sync = inject(YearSync);
  private readonly notifications = inject(Notifications);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  protected readonly withPhoto = signal(true);
  protected readonly withGoal = signal(true);
  protected readonly withSlogan = signal(false);
  private readonly goal = computed(
    () => this.store.plan().goals.find(({ id }) => id === this.post().goalId)?.title ?? '',
  );
  /** Ce qu'il faut attendre avant de dessiner. Une photo introuvable n'empêche pas de partager la note. */
  protected readonly assets = resource({
    params: () => this.post(),
    loader: async ({ params: { text, photoId } }) => {
      const [photo] = await Promise.all([
        photoId ? this.readPhoto(photoId) : null,
        loadFonts(text + this.goal() + this.store.plan().slogan),
      ]);
      return { photo, missing: !!photoId && !photo };
    },
  });
  protected readonly photo = computed(() => (this.assets.hasValue() ? this.assets.value().photo : null));
  protected readonly missingPhoto = computed(
    () => this.assets.hasValue() && this.assets.value().missing,
  );
  private readonly content = computed<ShareContent>(() => ({
    note: this.post().text,
    photo: this.withPhoto() ? this.photo() : null,
    goal: this.withGoal() ? this.goal() : '',
    slogan: this.withSlogan() ? this.store.plan().slogan : '',
    position: monthsInto(this.post().date, this.store.year().year),
  }));
  /** Prêt avant le clic : Safari refuse un partage lancé après une attente. */
  protected readonly file = resource({
    params: () => {
      const canvas = this.canvas()?.nativeElement;
      return canvas && this.assets.hasValue() ? { canvas, content: this.content() } : undefined;
    },
    loader: async ({ params: { canvas, content } }) => {
      drawShareImage(canvas, content);
      const name = `path-${this.post().date}.png`;
      return new File([await toPng(canvas)], name, { type: 'image/png' });
    },
  });
  protected readonly failed = computed(() => !!(this.assets.error() ?? this.file.error()));
  protected readonly canShare = computed(
    () => this.file.hasValue() && !!navigator.canShare?.({ files: [this.file.value()] }),
  );

  protected async share() {
    if (!this.file.hasValue()) return;
    try {
      await navigator.share({ files: [this.file.value()] });
    } catch (error) {
      // Fermer la fenêtre de partage du téléphone n'est pas une erreur.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      this.notifications.show('Le partage n’a pas marché. Télécharge l’image, puis publie-la.', {
        variant: 'error',
      });
    }
  }

  protected download() {
    if (!this.file.hasValue()) return;
    const file = this.file.value();
    downloadFile(file.name, file, file.type);
  }

  private async readPhoto(id: string) {
    try {
      const data = await this.sync.findPhoto(id);
      if (!data) return null;
      const image = new Image();
      image.src = data;
      await image.decode();
      return image;
    } catch {
      // Drive injoignable ou photo illisible : la fenêtre le dit.
      return null;
    }
  }
}
