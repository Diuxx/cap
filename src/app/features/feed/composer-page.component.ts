import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  OnDestroy,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Notifications } from '../../core/notifications';
import { reducePhoto } from '../../core/photo';
import { PostContent, PostDraft } from '../../core/post-draft';
import { YearStore } from '../../core/year-store';
import { YearSync } from '../../core/year-sync';
import { altitudeOf, lastLandmark } from '../../domain/climb';
import { toLocalDate } from '../../domain/local-date';
import { activeGoals, addPost, changePost, Kind, kinds, limits, postDates } from '../../domain/year';
import { FilePicker } from '../../shared/file-picker';

@Component({
  selector: 'cap-composer-page',
  imports: [RouterLink, FilePicker],
  templateUrl: './composer-page.component.html',
})
export class ComposerPage implements OnDestroy {
  /** Post à modifier, dans l'adresse. Absent pour un nouveau post. */
  readonly id = input<string>();
  private readonly store = inject(YearStore);
  private readonly sync = inject(YearSync);
  private readonly router = inject(Router);
  private readonly notifications = inject(Notifications);
  private readonly draft = inject(PostDraft);
  private readonly today = toLocalDate(new Date());

  protected readonly kinds = Object.entries(kinds).map(([id, kind]) => ({ id: id as Kind, ...kind }));
  protected readonly maxLength = limits.post;
  protected readonly dates = postDates(this.store.year(), this.today);
  protected readonly saving = signal(false);
  protected readonly readingPhoto = signal(false);

  private readonly edited = computed(() =>
    this.store.year().posts.find((post) => post.id === this.id()),
  );
  /** Les objectifs en cours. Un post déjà écrit garde aussi le sien ; un jalon final n'en change pas. */
  protected readonly goals = computed(() => {
    const year = this.store.year();
    const post = this.edited();
    const isFinal = year.done.some(({ postId }) => postId === post?.id);
    const active = isFinal ? [] : activeGoals(year);
    return this.store
      .plan()
      .goals.filter(({ id }) => id === post?.goalId || active.some((goal) => goal.id === id));
  });
  private readonly storedPhoto = resource({
    params: () => this.edited()?.photoId ?? undefined,
    loader: ({ params }) => this.sync.photo(params),
  });
  protected readonly content = linkedSignal<unknown, PostContent>({
    source: this.id,
    // Une synchronisation pendant la saisie ne doit pas la remettre à zéro.
    computation: () => untracked(() => this.initialContent()),
  });
  /** Pour un post modifié : la photo enregistrée a été retirée ou remplacée. */
  private readonly photoChanged = signal(false);
  protected readonly photo = computed(() => {
    if (this.photoChanged() || !this.edited()?.photoId) return this.content().photo;
    return this.storedPhoto.hasValue() ? this.storedPhoto.value() : null;
  });
  private readonly keepsPhoto = computed(() => !this.photoChanged() && !!this.edited()?.photoId);
  /** La photo est encore dans Drive, qui ne répond pas. */
  protected readonly photoAway = computed(() => this.keepsPhoto() && !!this.storedPhoto.error());
  protected readonly ready = computed(() => {
    const filled =
      this.content().text.trim() !== '' || this.content().photo !== null || this.keepsPhoto();
    return filled && this.content().date !== '' && !this.saving() && !this.readingPhoto();
  });

  ngOnDestroy() {
    if (!this.id()) this.draft.content = this.posted ? null : this.content();
  }
  private posted = false;

  protected change(changes: Partial<PostContent>) {
    this.content.update((content) => ({ ...content, ...changes }));
  }

  protected async choosePhoto(file: File) {
    this.readingPhoto.set(true);
    try {
      this.change({ photo: await reducePhoto(file) });
      this.photoChanged.set(true);
    } catch (error) {
      console.warn('Photo refusée :', error);
      this.notifications.show('Cette photo ne s’ouvre pas. Essaie avec un JPEG ou un PNG.', {
        variant: 'error',
      });
    } finally {
      this.readingPhoto.set(false);
    }
  }

  protected removePhoto() {
    this.change({ photo: null });
    this.photoChanged.set(true);
  }

  protected async submit(event: Event) {
    event.preventDefault();
    if (!this.ready()) return;
    this.saving.set(true);
    const saved = this.id() ? await this.saveChanges() : await this.publish();
    this.saving.set(false);
    if (saved) await this.router.navigateByUrl('/fil', { replaceUrl: true });
  }

  private async publish() {
    const { photo, ...content } = this.content();
    const photoId = photo ? crypto.randomUUID() : null;
    const post = {
      ...content,
      text: content.text.trim(),
      id: crypto.randomUUID(),
      photoId,
      kept: false,
    };
    const before = lastLandmark(altitudeOf(this.store.year().posts));
    const put = photo && photoId ? { [photoId]: photo } : {};
    if (!(await this.store.commit((year) => addPost(year, post), { put }))) return false;
    this.posted = true;
    const landmark = lastLandmark(altitudeOf(this.store.year().posts));
    const crossed = landmark && landmark !== before;
    this.notifications.show(crossed ? `${landmark.name}, franchi !` : `+${kinds[post.kind].meters} m`, {
      variant: 'success',
    });
    return true;
  }

  private async saveChanges() {
    const post = this.edited();
    if (!post) return false;
    const { photo, ...content } = this.content();
    const text = content.text.trim();
    if (!this.photoChanged()) {
      return this.store.commit((year) => changePost(year, post.id, { ...content, text }));
    }
    // Un nouvel identifiant à chaque photo : une photo enregistrée ne change jamais.
    const photoId = photo ? crypto.randomUUID() : null;
    return this.store.commit((year) => changePost(year, post.id, { ...content, text, photoId }), {
      put: photo && photoId ? { [photoId]: photo } : {},
      remove: post.photoId ? [post.photoId] : [],
    });
  }

  private initialContent(): PostContent {
    const post = this.edited();
    if (!post) {
      const draft = this.draft.content ?? this.blank();
      // L'objectif du post commencé a pu être accompli ou mis au repos entre-temps.
      const known = this.goals().some(({ id }) => id === draft.goalId);
      return known ? draft : { ...draft, goalId: this.goals()[0]?.id ?? '' };
    }
    return { goalId: post.goalId, kind: post.kind, date: post.date, text: post.text, photo: null };
  }

  private blank(): PostContent {
    const goalId = this.goals()[0]?.id ?? '';
    return { goalId, kind: 'small', date: this.dates.max, text: '', photo: null };
  }
}
