import { Routes } from '@angular/router';
import {
  requireCorrection,
  requireDraft,
  requireFrozen,
  requirePost,
  requireReady,
  waitForJournal,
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
            title: 'Ton slogan · Path',
            loadComponent: () =>
              import('./features/prepare/slogan-page.component').then((m) => m.SloganPage),
          },
          {
            path: 'objectifs',
            title: 'Choisir tes objectifs · Path',
            loadComponent: () =>
              import('./features/prepare/draft-goals-page.component').then((m) => m.DraftGoalsPage),
          },
          {
            path: 'relecture',
            title: 'Relire et figer · Path',
            canActivate: [requireReady],
            loadComponent: () =>
              import('./features/prepare/review-page.component').then((m) => m.ReviewPage),
          },
        ],
      },
      {
        path: 'fil',
        title: 'Fil · Path',
        canActivate: [requireFrozen],
        loadComponent: () => import('./features/feed/feed-page.component').then((m) => m.FeedPage),
      },
      {
        path: 'poster',
        title: 'Poster · Path',
        canActivate: [requireFrozen],
        loadComponent: () =>
          import('./features/feed/composer-page.component').then((m) => m.ComposerPage),
      },
      {
        path: 'poster/:id',
        title: 'Modifier un post · Path',
        canActivate: [requireFrozen, requirePost],
        loadComponent: () =>
          import('./features/feed/composer-page.component').then((m) => m.ComposerPage),
      },
      {
        path: 'annee',
        title: 'Ton année · Path',
        canActivate: [requireFrozen],
        loadComponent: () => import('./features/year/year-page.component').then((m) => m.YearPage),
      },
      {
        path: 'note',
        title: 'Note · Path',
        canActivate: [waitForJournal],
        loadComponent: () =>
          import('./features/journal/journal-page.component').then((m) => m.JournalPage),
      },
      {
        path: 'objectifs',
        title: 'Mes objectifs · Path',
        canActivate: [requireFrozen],
        loadComponent: () => import('./features/goals/goals-page.component').then((m) => m.GoalsPage),
      },
      {
        path: 'objectifs/corriger',
        title: 'Corriger mes objectifs · Path',
        canActivate: [requireFrozen, requireCorrection],
        loadComponent: () =>
          import('./features/goals/correction-page.component').then((m) => m.CorrectionPage),
      },
    ],
  },
  {
    path: 'fige',
    title: 'C’est figé · Path',
    canActivate: [requireFrozen],
    loadComponent: () => import('./features/prepare/frozen-page.component').then((m) => m.FrozenPage),
  },
  { path: '**', redirectTo: 'fil' },
];
