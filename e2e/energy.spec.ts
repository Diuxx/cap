import { expect, test } from '@playwright/test';
import { openAt, openFrozen } from './cap';

const titles = ['Courir', 'Lire', 'Jardiner', 'Cuisiner', 'Nager', 'Dessiner', 'Écrire', 'Voyager'];
const goals = titles.map((title, i) => ({ id: `g${i}`, title, lines: [] }));
const posts = goals.flatMap(({ id: goalId }, i) =>
  Array.from({ length: 5 }, (_, n) => ({
    id: `${goalId}-${n}`,
    goalId,
    kind: (i + n) % 3 ? 'small' : 'step',
    date: `2027-0${n + 1}-${String(3 + ((i * 7) % 24)).padStart(2, '0')}`,
    text: 'note',
    photoId: null,
    kept: false,
  })),
);
const late = { ...posts[0], id: 'jalon', kind: 'milestone', date: '2027-06-12' };

test('montre une courbe par objectif, la liste repliée, et met en avant celle qu’on touche', async ({
  page,
}) => {
  await openFrozen(page, { goals, posts: [...posts, late] });
  await page.goto('/annee');
  const chart = page.getByRole('img', { name: /Mètres gagnés/ });
  await expect(chart.locator('path')).toHaveCount(8);
  const row = page.getByRole('button', { name: 'Courir' });
  await expect(row).toBeHidden();

  // « Courir » finit en tête : le haut du dessin, à droite, est le plus près de sa courbe.
  const box = (await chart.boundingBox())!;
  await chart.click({ position: { x: box.width - 14, y: 20 } });
  const story = page.getByText('est passé devant');
  await expect(story).toContainText('Courir');
  await expect(story).toContainText('il y a 6 jours');
  await expect(chart.locator('path.selected')).toHaveCount(1);

  await page.getByText('Détail par objectif').click();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  const folder = process.env['SCREENSHOTS'];
  if (folder) {
    for (const [name, width, colorScheme] of [
      ['telephone', 360, 'dark'],
      ['ordinateur', 760, 'light'],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.reload();
      await page.screenshot({ path: `${folder}/energie-${name}.png`, fullPage: true });
      await chart.click({ position: { x: 200, y: 200 } });
      await page.getByText('Détail par objectif').click();
      await page.screenshot({ path: `${folder}/energie-${name}-choisie.png`, fullPage: true });
      await expect(page.locator('html')).toHaveJSProperty('scrollWidth', width);
    }
    return;
  }
  await row.click();
  await expect(chart.locator('path.selected')).toHaveCount(0);

  // Trois objectifs finissent à 140 m : chaque appui au même endroit montre le suivant.
  const last = (await chart.locator('circle').last().boundingBox())!;
  const selected = page.locator('.energy-story strong');
  for (const title of ['Lire', 'Nager', 'Voyager']) {
    await page.mouse.click(last.x + last.width / 2, last.y + last.height / 2);
    await expect(selected).toHaveText(title);
  }
  await row.click();
  await row.click();
  await expect(page.getByText('Touche une courbe pour voir son objectif.')).toBeVisible();
});

test('explique les courbes avant la première avancée', async ({ page }) => {
  await openFrozen(page, { goals });
  await openAt(page, '2026-12-31T12:00:00');
  await page.goto('/annee');
  await expect(page.getByText('Tout part d’ici.')).toBeVisible();
  await expect(page.getByText('Au 31 décembre')).toBeVisible();
  const folder = process.env['SCREENSHOTS'];
  if (folder) await page.screenshot({ path: `${folder}/energie-debut.png`, fullPage: true });
});
