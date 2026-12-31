import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { correctionsLeft, isReady } from '../domain/year';
import { JournalStore } from './journal/journal-store';
import { YearStore } from './year-store';

export const requireDraft: CanActivateFn = async () => {
  const store = inject(YearStore);
  const router = inject(Router);
  await store.load();
  if (store.unreadable()) return false;
  return store.year().frozenOn ? router.parseUrl('/fil') : true;
};

export const requireReady: CanActivateFn = () =>
  isReady(inject(YearStore).year()) || inject(Router).parseUrl('/preparer');

export const requireFrozen: CanActivateFn = async () => {
  const store = inject(YearStore);
  const router = inject(Router);
  await store.load();
  if (store.unreadable()) return false;
  return store.year().frozenOn ? true : router.parseUrl('/preparer');
};

/** Suit requireFrozen, mais les gardes d'une route partent ensemble : l'année doit être lue ici aussi. */
export const requirePost: CanActivateFn = async (route) => {
  const store = inject(YearStore);
  const router = inject(Router);
  await store.load();
  const id = route.paramMap.get('id');
  return store.year().posts.some((post) => post.id === id) || router.parseUrl('/fil');
};

export const requireCorrection: CanActivateFn = async () => {
  const store = inject(YearStore);
  const router = inject(Router);
  await store.load();
  return correctionsLeft(store.year()) > 0 || router.parseUrl('/objectifs');
};

/** Le journal ne dépend pas de l'année, mais l'en-tête doit la connaître. */
export const waitForJournal: CanActivateFn = async () => {
  await Promise.all([inject(YearStore).load(), inject(JournalStore).load()]);
  return true;
};
