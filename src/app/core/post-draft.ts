import { Injectable } from '@angular/core';
import { Post } from '../domain/year';

export type PostContent = Omit<Post, 'id' | 'kept' | 'photoId'> & {
  /** Photo choisie, en adresse « data: ». */
  readonly photo: string | null;
};

/** Garde le post commencé quand on quitte l'écran sans poster, jusqu'à la fermeture de l'application. */
@Injectable({ providedIn: 'root' })
export class PostDraft {
  content: PostContent | null = null;
}
