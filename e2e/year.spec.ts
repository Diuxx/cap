import { expect, Page, test } from '@playwright/test';
import {
  card,
  freeze,
  holdButton,
  longSlogan,
  openAt,
  openFrozen,
  post,
  review,
  slogan,
  writeYear,
} from './cap';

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
  await expect(page.getByText(`« ${slogan} »`)).toBeVisible();
  await expect(page.getByText('1 objectif', { exact: true })).toBeVisible();
  await expect(
    page.getByText('C’est une direction, pas une promesse. Avance à ton rythme.'),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Ouvrir mon fil' }).click();
  await page.getByRole('link', { name: 'Objectifs' }).click();
  await expect(page.getByText('Figés le 30 décembre 2026')).toBeVisible();

  await page.goto('/fil');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(slogan);
  await page.goto('/objectifs');
  await expect(page.getByRole('heading', { name: 'Courir un semi-marathon' })).toBeVisible();
  for (const path of ['/preparer', '/preparer/objectifs', '/preparer/relecture']) {
    await page.goto(path);
    await expect(page).toHaveURL('/fil');
  }
  // L'année figée en décembre s'ouvre encore une fois l'année commencée.
  await openAt(page, '2027-06-18T10:00:00');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(slogan);
});

/** Brouillon de 2027 tel qu'il est enregistré sur l'appareil. */
const storedDraft = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const opening = indexedDB.open('cap', 1);
        opening.onsuccess = () => {
          const reading = opening.result.transaction('files').objectStore('files').get('annee-2027');
          reading.onsuccess = () => {
            opening.result.close();
            resolve(JSON.stringify(reading.result ?? null));
          };
        };
      }),
  );

test('garde le brouillon et ne fige pas sur un appui court', async ({ page }) => {
  await openAt(page);
  await writeYear(page);
  // L'écriture suit la frappe de quelques millisecondes ; un test peut recharger avant elle.
  await expect.poll(() => storedDraft(page)).toContain('Trouver un groupe');
  await page.reload();
  await expect(page.getByLabel('Comment je vais avancer')).toHaveValue(
    'Sortir deux fois par semaine\n\nTrouver un groupe',
  );
  await expect(page.getByLabel('Pourquoi c’est important')).toHaveValue('Respirer après le travail');
  await review(page);
  await expect(page.getByText('Respirer après le travail')).toBeVisible();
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

test('replie un objectif quand on passe au suivant et le déplie à la demande', async ({ page }) => {
  await openAt(page);
  await writeYear(page);
  await page.getByRole('button', { name: 'Ajouter un objectif' }).click();
  await expect(page.getByLabel('Mon objectif')).toHaveCount(1);
  await expect(page.getByLabel('Mon objectif')).toBeFocused();
  await expect(page.getByLabel('Mon objectif')).toHaveValue('');
  const title = page.getByRole('heading', { name: 'Courir un semi-marathon' });
  await expect(title).toBeVisible();
  // Replié ou déplié, le titre s'aligne à gauche sur les champs.
  const textLeft = (heading: typeof title) =>
    heading.evaluate(
      (h2) => h2.getBoundingClientRect().left + parseFloat(getComputedStyle(h2).paddingLeft),
    );
  const field = (await page.getByLabel('Mon objectif').boundingBox())!;
  expect(Math.abs((await textLeft(title)) - field.x)).toBeLessThan(2);
  const second = page.getByRole('heading', { name: 'Objectif 2' });
  expect(Math.abs((await textLeft(second)) - field.x)).toBeLessThan(2);
  await expect(title).toHaveCSS('text-align', 'start');

  await page.getByRole('button', { name: 'Déplier l’objectif 1' }).click();
  await expect(page.getByLabel('Mon objectif')).toHaveValue('Courir un semi-marathon');
  await expect(page.getByRole('heading', { name: 'Objectif 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Replier l’objectif 1' }).click();
  await expect(page.getByLabel('Mon objectif')).toBeHidden();
  await title.click();
  await expect(page.getByLabel('Mon objectif')).toHaveValue('Courir un semi-marathon');
});

test('ajoute des objectifs sans maximum et confirme une suppression', async ({ page }) => {
  await openAt(page);
  await writeYear(page);
  const add = page.getByRole('button', { name: 'Ajouter un objectif' });
  const bars = page.getByRole('button', { name: /plier l’objectif/ });
  for (let i = 0; i < 7; i++) await add.click();
  await expect(bars).toHaveCount(8);

  await page.getByRole('button', { name: 'Supprimer l’objectif 1' }).click();
  const dialog = page.getByRole('dialog', { name: 'Supprimer cet objectif ?' });
  await expect(dialog).toContainText('« Courir un semi-marathon »');
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(dialog).toBeHidden();
  await expect(bars).toHaveCount(8);

  await page.getByRole('button', { name: 'Supprimer l’objectif 8' }).click();
  await dialog.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(bars).toHaveCount(7);
  await expect(add).toBeFocused();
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

  await page.getByLabel('Comment je vais avancer').fill('Trop tard');
  await expect(page).toHaveURL('/fil');
  await expect(page.getByText('déjà été figée dans un autre onglet')).toBeVisible();
  await page.goto('/objectifs');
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
  await expect(page.getByText('Relis-la avant de valider')).toBeVisible();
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

test('permet trois corrections après le gel, puis aucune', async ({ page }) => {
  await openFrozen(page);
  await page.goto('/objectifs');
  for (const [index, label] of ['3 restantes', '2 restantes', '1 restante'].entries()) {
    await page.getByRole('link', { name: `Corriger (${label})` }).click();
    await expect(page.getByRole('button', { name: 'Valider ma correction' })).toBeDisabled();
    await page.getByRole('button', { name: 'Déplier l’objectif 1' }).click();
    await page.getByLabel('Mon objectif').fill(`Courir ${index + 1}`);
    await page.getByLabel('Pourquoi c’est important').fill(`Raison ${index + 1}`);
    if (index === 2) await page.getByLabel('Mon slogan').fill(longSlogan);
    await page.getByRole('button', { name: 'Valider ma correction' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Corriger' }).click();
    await expect(page.getByRole('heading', { name: `Courir ${index + 1}` })).toBeVisible();
  }
  await expect(page.getByText('Tes 3 corrections de l’année sont utilisées.')).toBeVisible();
  await page.reload();
  await expect(page.getByText(`« ${longSlogan} »`)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Courir 3' })).toBeVisible();
  await expect(page.getByText('Raison 3')).toBeVisible();
  await page.goto('/objectifs/corriger');
  await expect(page).toHaveURL('/objectifs');
  await page.goto('/fil');
  await expect(page.getByRole('button', { name: 'Courir 3' })).toBeVisible();
});

test('ajoute un objectif après le gel, au prix d’une correction', async ({ page }) => {
  await openFrozen(page);
  await page.goto('/objectifs');
  await page.getByRole('link', { name: 'Ajouter un objectif' }).click();
  await expect(page.getByLabel('Mon objectif')).toBeFocused();
  const submit = page.getByRole('button', { name: 'Valider ma correction' });
  await expect(submit).toBeDisabled();
  await page.keyboard.type('Lire douze livres');

  // Seul un objectif pas encore validé peut être retiré.
  await expect(page.getByRole('button', { name: 'Supprimer l’objectif 1' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ajouter un objectif' }).click();
  await expect(submit).toBeDisabled();
  await page.getByRole('button', { name: 'Supprimer l’objectif 4' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer', exact: true }).click();
  const folder = process.env['SCREENSHOTS'];
  if (folder) {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.getByRole('button', { name: 'Déplier l’objectif 3' }).click();
    await page.screenshot({ path: `${folder}/ajout-correction.png`, fullPage: true });
  }
  await submit.click();
  await expect(page.getByRole('dialog')).toContainText('Il t’en restera 2');
  await page.getByRole('dialog').getByRole('button', { name: 'Corriger' }).click();
  await expect(page.getByRole('heading', { name: 'Lire douze livres' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Corriger (2 restantes)' })).toBeVisible();
  if (folder) await page.screenshot({ path: `${folder}/ajout-objectifs.png`, fullPage: true });

  await post(page, { text: 'Premier chapitre', goal: 'Lire douze livres' });
  await page.reload();
  await expect(card(page, 'Premier chapitre')).toContainText('Lire douze livres');
});

test('ne compte pas une correction abandonnée', async ({ page }) => {
  await openFrozen(page);
  await page.goto('/objectifs/corriger');
  await page.getByLabel('Mon slogan').fill('Autre slogan');
  await page.getByRole('button', { name: 'Valider ma correction' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click();
  await page.getByRole('link', { name: 'Annuler' }).click();
  await expect(page.getByRole('link', { name: 'Corriger (3 restantes)' })).toBeVisible();
  await page.goto('/fil');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(slogan);
});

test('accepte un slogan de 140 caractères et l’affiche en entier au gel', async ({ page }) => {
  expect(longSlogan).toHaveLength(140);
  await page.setViewportSize({ width: 360, height: 740 });
  await openAt(page);
  await writeYear(page);
  await page.getByRole('link', { name: 'Slogan' }).click();
  // La page s'affiche un instant avant sa valeur : effacer trop tôt n'aurait aucun effet.
  await expect(page.getByLabel('Mon slogan')).toHaveValue(slogan);
  await page.getByLabel('Mon slogan').fill('');
  await page.getByLabel('Mon slogan').pressSequentially(longSlogan + ' trop');
  await expect(page.getByLabel('Mon slogan')).toHaveValue(longSlogan);
  await page.getByLabel('Mon slogan').press('Enter');
  await expect(page).toHaveURL('/preparer/objectifs');
  await page.getByRole('link', { name: 'Relire avant de figer' }).click();
  await freeze(page);
  await expect(page.getByText(`« ${longSlogan} »`)).toBeVisible();
  const folder = process.env['SCREENSHOTS'];
  if (folder) await page.screenshot({ path: `${folder}/long-fige.png`, fullPage: true });
});

test('laisse corriger librement avant le 1er janvier', async ({ page }) => {
  await openFrozen(page);
  await openAt(page, '2026-12-31T23:50:00');
  await page.goto('/objectifs');
  const link = page.getByRole('link', { name: 'Corrections libres jusqu’au 31 décembre' });
  for (let i = 1; i <= 4; i++) {
    await link.click();
    await expect(page.getByLabel('Mon slogan')).not.toHaveValue('');
    await page.getByLabel('Mon slogan').fill(`Essai ${i}`);
    await page.getByRole('button', { name: 'Valider ma correction' }).click();
    await expect(page.getByText(`« Essai ${i} »`)).toBeVisible();
  }
  await page.getByRole('link', { name: 'Ajouter un objectif' }).click();
  await page.getByLabel('Mon objectif').fill('Ajouté le 31 décembre');
  await page.getByRole('button', { name: 'Valider ma correction' }).click();
  await expect(page.getByRole('heading', { name: 'Ajouté le 31 décembre' })).toBeVisible();
  const folder = process.env['SCREENSHOTS'];
  if (folder) {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.screenshot({ path: `${folder}/corrections-libres.png` });
  }
  await openAt(page, '2027-01-01T00:05:00');
  await page.goto('/objectifs');
  await expect(page.getByRole('link', { name: '3 corrections possibles' })).toBeVisible();
});
