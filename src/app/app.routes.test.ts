import { Route } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { routes } from './app.routes';

function pagesOf(list: readonly Route[]): Route[] {
  return list.flatMap((route) => {
    if (route.children) return pagesOf(route.children);
    return route.redirectTo === undefined ? [route] : [];
  });
}

describe('routes', () => {
  it('donne un titre à chaque page', () => {
    const pages = pagesOf(routes);
    expect(pages).toHaveLength(5);
    for (const page of pages) expect(page.title).toBeTruthy();
  });

  it('renvoie la racine et une adresse inconnue vers les objectifs', () => {
    expect(routes[0]).toMatchObject({ path: '', pathMatch: 'full', redirectTo: 'objectifs' });
    expect(routes.at(-1)).toMatchObject({ path: '**', redirectTo: 'objectifs' });
  });
});
