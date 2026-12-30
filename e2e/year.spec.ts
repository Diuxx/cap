import { expect, test } from '@playwright/test';
import { freeze, holdButton, openAt, review, slogan, writeYear } from './cap';

test('prépare une année, la fige et la retrouve après un rechargement', async ({ page }) => {
  await openAt(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quel est ton slogan pour 2027 ?');
  await writeYear(page);
  await review(page);
  await expect(page.getByRole('listitem')).toHaveText([
    'Sortir deux fois par semaine',
    'Trouver un groupe',
  ]);
  await freeze(page);
  await page.getByRole('link', { name: 'Voir mes objectifs' }).click();
  await expect(page.getByText('Figés le 30 décembre 2026')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(slogan);
  await expect(page.getByRole('heading', { name: 'Courir un semi-marathon' })).toBeVisible();
  for (const path of ['/preparer', '/preparer/objectifs', '/preparer/relecture']) {
    await page.goto(path);
    await expect(page).toHaveURL('/objectifs');
  }
  // L'année figée en décembre s'ouvre encore une fois l'année commencée.
  await openAt(page, '2027-06-18T10:00:00');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(slogan);
});

test('garde le brouillon et ne fige pas sur un appui court', async ({ page }) => {
  await openAt(page);
  await writeYear(page);
  await page.reload();
  await expect(page.getByLabel('Grandes lignes, une par ligne')).toHaveValue(
    'Sortir deux fois par semaine\n\nTrouver un groupe',
  );
  await review(page);
  await holdButton(page).click({ delay: 300 });
  await page.waitForTimeout(1700);
  await expect(page).toHaveURL('/preparer/relecture');
  await page.goto('/objectifs');
  await expect(page).toHaveURL('/preparer');
});

test('se fige au clavier en deux appuis', async ({ page }) => {
  await openAt(page);
  await writeYear(page);
  await review(page);
  await holdButton(page).press('Enter');
  await expect(holdButton(page)).toHaveText('Appuyer encore pour figer');
  await holdButton(page).press('Enter');
  await expect(page).toHaveURL('/fige');
});

test('ajoute jusqu’à cinq objectifs et en retire', async ({ page }) => {
  await openAt(page);
  await writeYear(page);
  const add = page.getByRole('button', { name: 'Ajouter un objectif' });
  for (let i = 0; i < 4; i++) await add.click();
  await expect(add).toBeHidden();
  await expect(page.locator('input').last()).toBeFocused();
  await page.getByRole('button', { name: 'Retirer l’objectif 5' }).click();
  await expect(add).toBeVisible();
  await expect(page.locator('input')).toHaveCount(4);
  await review(page);
  await expect(page.getByRole('article')).toHaveCount(1);
});

test('refuse de changer une année figée dans un autre onglet', async ({ page, context }) => {
  await openAt(page);
  await writeYear(page);
  const other = await context.newPage();
  await openAt(other);
  await other.goto('/preparer/relecture');
  await freeze(other);

  await page.getByLabel('Grandes lignes, une par ligne').fill('Trop tard');
  await expect(page).toHaveURL('/objectifs');
  await expect(page.getByText('déjà été figée dans un autre onglet')).toBeVisible();
  await expect(page.getByText('Trouver un groupe')).toBeVisible();
  await expect(page.getByText('Trop tard')).toBeHidden();
});

test('ne fige que ce qui a été relu', async ({ page, context }) => {
  await openAt(page);
  await writeYear(page);
  await review(page);
  const other = await context.newPage();
  await openAt(other);
  await other.getByLabel('Mon slogan').fill('Autre slogan');
  await other.getByRole('button', { name: 'Choisir mes objectifs' }).click();

  await holdButton(page).click({ delay: 1700 });
  await expect(page.getByText('Relis-la avant de la figer')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Autre slogan');
  await expect(page).toHaveURL('/preparer/relecture');
});

test('prévient sans rien effacer quand l’année est illisible', async ({ page }) => {
  await openAt(page);
  await writeYear(page);
  const edit = (value: unknown) =>
    page.evaluate(
      (next) =>
        new Promise((resolve) => {
          const opening = indexedDB.open('cap', 1);
          opening.onsuccess = () => {
            const store = opening.result.transaction('files', 'readwrite').objectStore('files');
            const request = next ? store.put(next, 'annee-2027') : store.get('annee-2027');
            request.onsuccess = () => {
              opening.result.close();
              resolve(request.result);
            };
          };
        }),
      value,
    );
  const later = { format: 2, texte: 'écrit par une version plus récente' };
  await edit(later);
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Rien n’a été effacé');
  expect(await edit(null)).toEqual(later);
});
