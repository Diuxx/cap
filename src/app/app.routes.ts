import { Routes } from '@angular/router';
import {
  requireCorrection,
  requireDraft,
  requireFrozen,
  requirePost,
  requireReady,
} from './core/year.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'fil' },
  {
    path: '',
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      {
        path: 'preparer',
        canActivate: [requireDraft],
        children: [
          {
            path: '',
            title: 'Ton slogan · Cap',
            loadComponent: () =>
              import('./features/prepare/slogan-page.component').then((m) => m.SloganPage),
          },
          {
            path: 'objectifs',
            title: 'Choisir tes objectifs · Cap',
            loadComponent: () =>
              import('./features/prepare/draft-goals-page.component').then((m) => m.DraftGoalsPage),
          },
          {
            path: 'relecture',
            title: 'Relire et figer · Cap',
            canActivate: [requireReady],
            loadComponent: () =>
              import('./features/prepare/review-page.component').then((m) => m.ReviewPage),
          },
        ],
      },
      {
        path: 'fil',
        title: 'Fil · Cap',
        canActivate: [requireFrozen],
        loadComponent: () => import('./features/feed/feed-page.component').then((m) => m.FeedPage),
      },
      {
        path: 'poster',
        title: 'Poster · Cap',
        canActivate: [requireFrozen],
        loadComponent: () =>
          import('./features/feed/composer-page.component').then((m) => m.ComposerPage),
      },
      {
        path: 'poster/:id',
        title: 'Modifier un post · Cap',
        canActivate: [requireFrozen, requirePost],
        loadComponent: () =>
          import('./features/feed/composer-page.component').then((m) => m.ComposerPage),
      },
      {
        path: 'annee',
        title: 'Ton année · Cap',
        canActivate: [requireFrozen],
        loadComponent: () => import('./features/year/year-page.component').then((m) => m.YearPage),
      },
      {
        path: 'objectifs',
        title: 'Mes objectifs · Cap',
        canActivate: [requireFrozen],
        loadComponent: () => import('./features/goals/goals-page.component').then((m) => m.GoalsPage),
      },
      {
        path: 'objectifs/corriger',
        title: 'Corriger mes objectifs · Cap',
        canActivate: [requireFrozen, requireCorrection],
        loadComponent: () =>
          import('./features/goals/correction-page.component').then((m) => m.CorrectionPage),
      },
    ],
  },
  {
    path: 'fige',
    title: 'C’est figé · Cap',
    canActivate: [requireFrozen],
    loadComponent: () => import('./features/prepare/frozen-page.component').then((m) => m.FrozenPage),
  },
  { path: '**', redirectTo: 'fil' },
];
