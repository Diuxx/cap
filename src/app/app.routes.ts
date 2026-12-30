import { Routes } from '@angular/router';
import { requireDraft, requireFrozen, requireReady } from './core/year.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'objectifs' },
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
        path: 'objectifs',
        title: 'Tes objectifs · Cap',
        canActivate: [requireFrozen],
        loadComponent: () => import('./features/goals/goals-page.component').then((m) => m.GoalsPage),
      },
    ],
  },
  {
    path: 'fige',
    title: 'C’est figé · Cap',
    canActivate: [requireFrozen],
    loadComponent: () => import('./features/prepare/frozen-page.component').then((m) => m.FrozenPage),
  },
  { path: '**', redirectTo: 'objectifs' },
];
