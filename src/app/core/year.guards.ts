import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { isReady } from '../domain/year';
import { YearStore } from './year-store';

export const requireDraft: CanActivateFn = async () => {
  const store = inject(YearStore);
  const router = inject(Router);
  await store.load();
  if (store.unreadable()) return false;
  return store.year().frozenOn ? router.parseUrl('/objectifs') : true;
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
