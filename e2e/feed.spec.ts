import { readFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';
import {
  card,
  longSlogan,
  freeze,
  makePhoto,
  openAt,
  openFrozen,
  openAccount,
  pickFile,
  post,
  review,
  slogan,
  writeYear,
} from './cap';

test.describe.configure({ mode: 'parallel' });

const altitude = (page: Page) => page.getByText(/montés en 2027/);

const countPhotos = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const opening = indexedDB.open('cap', 1);
        opening.onsuccess = () => {
          const request = opening.result.transaction('files').objectStore('files').getAllKeys();
          request.onsuccess = () => {
            opening.result.close();
            resolve(request.result.filter((key) => String(key).startsWith('photo-')).length);
          };
        };
      }),
  );

test('poste, franchit un repère et filtre', async ({ page }) => {
  await openFrozen(page);
  await expect(page.getByText('Rien encore, et c’est normal')).toBeVisible();
  await post(page, { text: 'Premier souvenir', date: '2027-01-09' });
  await expect(altitude(page)).toHaveText('20 m montés en 2027');
  await post(page, { text: 'Joué devant des amis', kind: 'Jalon', goal: 'Apprendre la guitare' });
  await expect(page.getByText('Butte Montmartre, franchi !')).toBeVisible();
  await expect(altitude(page)).toHaveText('170 m montés en 2027');
  await expect(page.getByText('Tour Eiffel dans 160 m')).toBeVisible();
  await expect(page.getByRole('article').first()).toContainText('Joué devant des amis');

  await page.getByRole('button', { name: 'Apprendre la guitare' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Tout' }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
});

test('rappelle une ancienne note, sauf dans un fil filtré', async ({ page }) => {
  const dates = ['2027-01-09', ...['01', '02', '03', '04', '05'].map((day) => `2027-06-${day}`)];
  const posts = dates.map((date, index) => {
    const text = index ? `Note ${index}` : 'Premier souvenir';
    return {
      id: String(index),
      goalId: 'course',
      kind: 'small',
      date,
      text,
      photoId: null,
      kept: false,
    };
  });
  await openFrozen(page, { posts });
  await expect(page.getByRole('complementary')).toContainText('Le 9 janvier 2027, tu écrivais');
  await expect(page.getByRole('complementary')).toContainText('Premier souvenir');
  await page.getByRole('button', { name: 'Courir un semi-marathon' }).click();
  await expect(page.getByRole('complementary')).toBeHidden();
});

test('garde, modifie, supprime puis restaure un post', async ({ page }) => {
  await openFrozen(page);
  await post(page, { text: 'Cinq kilomètres' });
  await card(page, 'Cinq').getByRole('button', { name: 'Garder' }).click();
  await expect(card(page, 'Cinq').getByRole('button', { name: 'Garder' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await card(page, 'Cinq').getByRole('link', { name: 'Modifier' }).click();
  await expect(page.getByLabel('Ta note')).toHaveValue('Cinq kilomètres');
  await page.getByLabel('Ta note').fill('Six kilomètres');
  await page.getByLabel('Quel jour ?').fill('2027-06-17');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(card(page, 'Six kilomètres')).toContainText('Petit pas, hier');

  await card(page, 'Six').getByRole('button', { name: 'Supprimer ce post' }).click();
  await expect(page.getByRole('article')).toHaveCount(0);
  await page.getByRole('button', { name: 'Annuler' }).click();
  // Le post revient à l'écran une fois enregistré.
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.reload();
  await expect(card(page, 'Six').getByRole('button', { name: 'Garder' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('réduit la photo et l’efface avec son post', async ({ page }) => {
  await openFrozen(page);
  await page.goto('/poster');
  await pickFile(page, 'Ajouter une photo', await makePhoto(page, 4000, 3000));
  await expect(page.getByAltText('Photo choisie')).toBeVisible();
  await page.getByRole('button', { name: 'Poster', exact: true }).click();
  const photo = page.getByAltText('Photo de cette avancée');
  await expect(photo).toBeVisible();
  const { width, length } = await photo.evaluate((image: HTMLImageElement) => {
    return { width: image.naturalWidth, length: image.src.length };
  });
  expect(width).toBe(1280);
  expect(length).toBeLessThan(500_000);

  // Modifier le texte seul garde la photo.
  await page.getByRole('link', { name: 'Modifier' }).click();
  await expect(page.getByAltText('Photo choisie')).toBeVisible();
  await page.getByLabel('Ta note').fill('Avec une note');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(photo).toBeVisible();
  expect(await countPhotos(page)).toBe(1);

  await page.getByRole('button', { name: 'Supprimer ce post' }).click();
  await expect(page.getByRole('article')).toHaveCount(0);
  expect(await countPhotos(page)).toBe(0);
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(photo).toBeVisible();

  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('button', { name: 'Retirer la photo' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page).toHaveURL('/fil');
  await expect(photo).toBeHidden();
  expect(await countPhotos(page)).toBe(0);
});

test('garde le post commencé et refuse une fausse image', async ({ page }) => {
  await openFrozen(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Poster' }).click();
  const submit = page.getByRole('button', { name: 'Poster', exact: true });
  await expect(submit).toBeDisabled();
  await page.getByLabel('Ta note').fill('À finir plus tard');
  await pickFile(page, 'Ajouter une photo', {
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from('pas une image'),
  });
  await expect(page.getByText('Cette photo ne s’ouvre pas')).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Fil' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Poster' }).click();
  await expect(page.getByLabel('Ta note')).toHaveValue('À finir plus tard');
  await submit.click();
  await page.getByRole('navigation').getByRole('link', { name: 'Poster' }).click();
  await expect(page.getByLabel('Ta note')).toHaveValue('');
});

test('refuse une date future ou d’avant le gel', async ({ page }) => {
  await openFrozen(page);
  await page.goto('/poster');
  await page.getByLabel('Ta note').fill('Demain');
  for (const date of ['2027-06-19', '2026-12-29']) {
    await page.getByLabel('Quel jour ?').fill(date);
    await page.getByRole('button', { name: 'Poster', exact: true }).click();
    await expect(page).toHaveURL('/poster');
  }
  await page.getByLabel('Quel jour ?').fill('2026-12-31');
  await page.getByRole('button', { name: 'Poster', exact: true }).click();
  await expect(card(page, 'Demain')).toContainText('le 31 décembre 2026');
});

test('laisse reposer un objectif sans rien perdre', async ({ page }) => {
  await openFrozen(page);
  await post(page, { text: 'Trois kilomètres' });
  await page.getByRole('navigation').getByRole('link', { name: 'Objectifs' }).click();
  const goal = card(page, 'Courir un semi-marathon');
  await goal.getByRole('button', { name: 'Laisser reposer' }).click();
  await expect(goal).toContainText('Au repos');
  await page.reload();
  await expect(goal).toContainText('Au repos. Tout ce que tu as monté reste acquis. 20 m en 1 post');
  await page.goto('/fil');
  await expect(card(page, 'Trois kilomètres')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Courir un semi-marathon' })).toBeHidden();
  await page.goto('/objectifs');
  await goal.getByRole('button', { name: 'Reprendre' }).click();
  await expect(goal).not.toContainText('Au repos');
  await goal.getByRole('link', { name: 'Voir le fil' }).click();
  await expect(page.getByRole('button', { name: 'Courir un semi-marathon' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('réunit les posts de deux onglets', async ({ page, context }) => {
  await openFrozen(page);
  const other = await context.newPage();
  await openAt(other, '2027-06-18T10:00:00');
  await post(other, { text: 'Depuis l’autre onglet' });
  await post(page, { text: 'Depuis celui-ci' });
  await expect(page.getByRole('article')).toHaveCount(2);
});

test('exporte une année et la retrouve sur un autre appareil', async ({ page, browser }) => {
  await openFrozen(page);
  await post(page, { text: 'Avant l’export' });
  await page.goto('/poster');
  await pickFile(page, 'Ajouter une photo', await makePhoto(page, 300, 200));
  await page.getByRole('button', { name: 'Poster', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await openAccount(page);
  await page.getByRole('button', { name: 'Exporter mon année' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('path-2027.json');
  const file = await download.path();
  expect(JSON.parse(await readFile(file, 'utf8')).year.slogan).toBe(slogan);

  const context = await browser.newContext({ serviceWorkers: 'block' });
  const device = await context.newPage();
  await openAt(device, '2027-06-18T10:00:00');
  await openAccount(device);
  await pickFile(device, 'Importer un export', {
    name: 'autre.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await expect(device.getByText('n’est pas un export de Path')).toBeVisible();
  await openAccount(device);
  await pickFile(device, 'Importer un export', file);
  await expect(device).toHaveURL('/fil');
  await expect(device.getByRole('article')).toHaveCount(2);
  await expect(device.getByAltText('Photo de cette avancée')).toBeVisible();

  // Le même export remet un post supprimé, sans toucher au reste.
  await card(device, 'Avant l’export').getByRole('button', { name: 'Supprimer' }).click();
  await post(device, { text: 'Ajouté depuis' });
  await openAccount(device);
  await pickFile(device, 'Importer un export', file);
  await expect(device.getByText('Ton année 2027 est là.')).toBeVisible();
  await expect(device.getByRole('article')).toHaveCount(3);
  await context.close();
});

test('refuse l’export d’une année aux autres objectifs', async ({ page, browser }) => {
  await openFrozen(page);
  const downloading = page.waitForEvent('download');
  await openAccount(page);
  await page.getByRole('button', { name: 'Exporter mon année' }).click();
  const file = await (await downloading).path();

  const context = await browser.newContext({ serviceWorkers: 'block' });
  const device = await context.newPage();
  await openAt(device);
  await writeYear(device);
  await openAccount(device);
  await expect(device.getByRole('button', { name: 'Se connecter avec Google' })).toBeVisible();
  await expect(device.getByRole('button', { name: 'Importer un export' })).toBeHidden();
  await openAccount(device);
  await review(device);
  await freeze(device);
  await device.goto('/fil');
  await openAccount(device);
  await pickFile(device, 'Importer un export', file);
  await expect(device.getByText('vient d’une autre année')).toBeVisible();
  await context.close();
});

test('affiche un long slogan en entier dans le fil', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openFrozen(page, { slogan: longSlogan });
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText(longSlogan);
  expect(await title.evaluate((h1) => h1.scrollWidth <= h1.clientWidth)).toBe(true);
  const folder = process.env['SCREENSHOTS'];
  if (folder) await page.screenshot({ path: `${folder}/long-fil.png` });
});

test('situe le jour et les avancées sur la crête de l’année', async ({ page }) => {
  await openFrozen(page);
  await expect(page.getByText('18 juin, 46 % de l’année')).toBeVisible();
  await post(page, { text: 'Premier souvenir', date: '2027-01-09' });
  await post(page, { text: 'Joué devant des amis', goal: 'Apprendre la guitare', date: '2027-04-10' });
  const steps = page.locator('.climb-step');
  await expect(steps).toHaveCount(2);
  const left = async (part: string) => (await page.locator(part).first().boundingBox())!.x;
  const frame = (await page.locator('.climb').boundingBox())!;
  const share = async () => ((await left('.climb-today')) - frame.x) / frame.width;
  await expect.poll(share).toBeGreaterThan(0.45);
  expect(await share()).toBeLessThan(0.5);
  await expect(page.getByRole('main').locator('details')).toHaveCount(0);

  await page.getByRole('button', { name: 'Courir un semi-marathon' }).click();
  await expect(steps).toHaveCount(1);
  await expect(page.getByText('20 m montés pour cet objectif')).toBeVisible();
  const line = page.getByText('Sortir deux fois par semaine');
  await expect(line).toBeHidden();
  await page.getByRole('main').locator('summary').click();
  await expect(line).toBeVisible();
  // Changer d'objectif montre le sien, replié.
  await page.getByRole('button', { name: 'Apprendre la guitare' }).click();
  await expect(page.getByRole('main').locator('details')).not.toHaveAttribute('open');
  await page.getByRole('main').locator('summary').click();
  await expect(page.getByText('Tu n’as rien noté de plus')).toBeVisible();
  await page.getByRole('button', { name: 'Tout' }).click();
  await expect(page.getByRole('main').locator('details')).toHaveCount(0);
});

test('anime le paysage à l’ouverture, une seule fois', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openFrozen(page);
  const today = page.locator('.climb-today');
  const left = async () => (await today.boundingBox())!.x;
  const start = await left();
  await expect.poll(left).toBeGreaterThan(start + 20);
  // Le 18 juin : le point s'arrête, sans continuer dans l'année.
  const arrived = page.locator('.climb-today[transform^="translate(90 "]');
  await expect(arrived).toBeVisible();

  const clouds = page.locator('.climb-dark-clouds');
  const drift = () => clouds.evaluate((group) => getComputedStyle(group).transform);
  const first = await drift();
  await expect.poll(drift).not.toBe(first);

  await page.getByRole('navigation').getByRole('link', { name: 'Objectifs' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Fil' }).click();
  // Dès sa première position, le point est arrivé.
  await expect(today).toHaveAttribute('transform', /translate/);
  expect(await arrived.count()).toBe(1);
});

test('garde le paysage fixe si les animations sont réduites', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFrozen(page);
  await expect(page.locator('.climb-today')).toHaveAttribute('transform', /^translate\(90 /);
  const running = await page
    .locator('.climb')
    .evaluate((scene) => scene.getAnimations({ subtree: true }).length);
  expect(running).toBe(0);
});

const longTitles = [
  'Batch cooking le dimanche',
  'Une initiative sociale par jour',
  'Lire 15 à 20 minutes par jour',
  'Reprendre la course à pied et finir un semi-marathon avant l’automne !',
  'Apprendre la guitare et jouer un morceau entier devant ma famille, oui',
];
const longGoals = {
  goals: longTitles.map((title, index) => ({ id: String(index), title, lines: [] })),
};
/** Vrai si le bouton tient en entier dans la rangée, hors du fondu quand elle défile. */
const isWhole = (page: Page, title: string, fade: number) =>
  page.getByRole('button', { name: title }).evaluate((chip, margin) => {
    const [inner, outer] = [chip, chip.parentElement!].map((item) => item.getBoundingClientRect());
    return inner.left >= outer.left + margin - 1 && inner.right <= outer.right - margin + 1;
  }, fade);

test('montre tous les filtres à la souris, même dans une fenêtre étroite', async ({ page }) => {
  await openFrozen(page, longGoals);
  const list = page.getByRole('group', { name: 'Filtrer par objectif' });
  for (const width of [360, 630, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const title of longTitles) expect(await isWhole(page, title, 0)).toBe(true);
    expect(await list.evaluate((group) => group.scrollWidth <= group.clientWidth)).toBe(true);
    const folder = process.env['SCREENSHOTS'];
    if (folder) await page.screenshot({ path: `${folder}/filtres-${width}.png` });
  }
});

test.describe('au doigt', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 800 } });

  test('amène le filtre choisi en entier et signale la suite', async ({ page }) => {
    await openFrozen(page, longGoals);
    const list = page.getByRole('group', { name: 'Filtrer par objectif' });
    await expect(list).toHaveClass(/more-after/);
    await expect(list).not.toHaveClass(/more-before/);
    for (const title of longTitles) {
      await page.getByRole('button', { name: title }).tap();
      await expect.poll(() => isWhole(page, title, 0)).toBe(true);
    }
    await expect(list).toHaveClass(/more-before/);
    await expect(list).not.toHaveClass(/more-after/);

    await page.getByRole('button', { name: longTitles[3] }).tap();
    await expect.poll(() => isWhole(page, longTitles[3], 28)).toBe(true);
    const folder = process.env['SCREENSHOTS'];
    if (folder) await page.screenshot({ path: `${folder}/filtres-doigt.png` });
    // Le filtre gardé dans l'adresse est visible dès l'ouverture.
    await page.reload();
    await expect.poll(() => isWhole(page, longTitles[3], 28)).toBe(true);
  });

  test('garde visible le filtre atteint au clavier', async ({ page }) => {
    await openFrozen(page, longGoals);
    await page.getByRole('button', { name: 'Tout' }).focus();
    for (const title of longTitles) {
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: title })).toBeFocused();
      await expect.poll(() => isWhole(page, title, 0)).toBe(true);
    }
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: longTitles[4] })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

test('accomplit un objectif, le retire du fil puis le rouvre', async ({ page }) => {
  await openFrozen(page);
  await post(page, { text: 'Trois kilomètres' });
  const menu = (name: string) => page.getByRole('navigation').getByRole('link', { name }).click();
  await menu('Objectifs');
  await expect(page.getByRole('link', { name: '3 corrections possibles' })).toBeVisible();
  const goal = card(page, 'Courir un semi-marathon');
  await goal.getByRole('button', { name: 'Accompli' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(goal).not.toContainText('Accompli le');
  await goal.getByRole('button', { name: 'Accompli' }).click();
  await page.getByLabel('Un mot de la fin').fill('Ligne d’arrivée passée');
  const folder = process.env['SCREENSHOTS'];
  if (folder) await page.screenshot({ path: `${folder}/accompli-dialogue.png` });
  await page.getByRole('button', { name: 'C’est accompli' }).click();
  await expect(goal).toContainText('Accompli le 18 juin 2027');
  await expect(page.getByRole('article').last()).toContainText('Courir un semi-marathon');
  await expect(page.getByRole('link', { name: '3 corrections possibles' })).toBeVisible();
  if (folder) await page.screenshot({ path: `${folder}/accompli-objectifs.png`, fullPage: true });

  await menu('Fil');
  const chip = page.getByRole('button', { name: 'Courir un semi-marathon' });
  await expect(chip).toBeHidden();
  await expect(altitude(page)).toHaveText('170 m montés en 2027');
  await expect(card(page, 'Ligne d’arrivée passée')).toContainText('Objectif accompli, aujourd’hui');
  await menu('Poster');
  await expect(page.getByRole('button', { name: 'Apprendre la guitare' })).toBeVisible();
  await expect(chip).toBeHidden();

  // Plus aucun objectif en cours.
  await menu('Objectifs');
  await card(page, 'Apprendre la guitare').getByRole('button', { name: 'Laisser reposer' }).click();
  await menu('Poster');
  await expect(page.getByRole('heading', { name: 'Aucun objectif en cours' })).toBeVisible();
  await page.getByRole('link', { name: 'Voir mes objectifs' }).click();

  // L'historique reste ouvert depuis la carte.
  await goal.getByRole('link', { name: 'Voir le fil' }).click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('article')).toHaveCount(2);

  await menu('Objectifs');
  await goal.getByRole('button', { name: 'Rouvrir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Rouvrir' }).click();
  await expect(goal).not.toContainText('Accompli le');
  await page.reload();
  await expect(goal).toContainText('20 m en 1 post');
});

test('montre l’année jour par jour', async ({ page }) => {
  const day = (id: string, date: string, kind = 'small') => {
    return { id, goalId: 'course', kind, date, text: 'x', photoId: null, kept: false };
  };
  const posts = [
    day('1', '2026-12-30'),
    day('2', '2027-01-09', 'thought'),
    day('3', '2027-01-10', 'milestone'),
    day('4', '2027-03-08'),
    day('5', '2027-06-18', 'step'),
  ];
  await openFrozen(page, { posts });
  for (const width of [360, 640]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/annee');
    const cells = page.locator('cap-day-grid rect');
    // L'année, et les 30 et 31 décembre qui suivent le gel.
    await expect(cells).toHaveCount(367);
    await expect(page.locator('cap-day-grid rect:not([data-level="0"])')).toHaveCount(5);
    await expect(page.locator('cap-day-grid .today')).toHaveCount(1);
    await expect(page.getByText('semaines où tu as avancé')).toContainText('4');
    await expect(page.getByRole('listitem').filter({ hasText: 'janvier' })).toHaveText(
      'janvier : 2 jours avec un post',
    );
    expect((await cells.first().boundingBox())!.width).toBeGreaterThan(7);
    const folder = process.env['SCREENSHOTS'];
    if (folder) await page.screenshot({ path: `${folder}/annee-${width}.png` });
  }
});

test('partage un post en image, sans rien envoyer avant le geste', async ({ page }) => {
  await page.addInitScript(() => {
    const shared: File[] = [];
    Object.assign(window, { shared });
    navigator.canShare = () => true;
    navigator.share = async ({ files } = {}) => void shared.push(...(files ?? []));
  });
  const countShared = () =>
    page.evaluate(() => (window as unknown as { shared: File[] }).shared.map(({ name }) => name));
  await openFrozen(page);
  await page.goto('/poster');
  await page.getByLabel('Ta note').fill('Cinq kilomètres sans marcher !');
  await pickFile(page, 'Ajouter une photo', await makePhoto(page, 900, 600));
  await page.getByRole('button', { name: 'Poster', exact: true }).click();
  await card(page, 'Cinq').getByRole('button', { name: 'Partager' }).click();

  const dialog = page.getByRole('dialog');
  const share = dialog.getByRole('button', { name: 'Partager', exact: true });
  await expect(share).toBeEnabled();
  expect(await countShared()).toEqual([]);

  const save = async () => {
    const downloading = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Télécharger' }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('path-2027-06-18.png');
    return readFile(await download.path());
  };
  const withPhoto = await save();
  // Largeur et hauteur, dans l'en-tête du PNG.
  expect([withPhoto.readUInt32BE(16), withPhoto.readUInt32BE(20)]).toEqual([1080, 1920]);

  for (const option of ['Photo', 'Objectif', 'Slogan']) {
    const before = await save();
    await dialog.getByRole('button', { name: option }).click();
    await expect(share).toBeEnabled();
    expect((await save()).equals(before)).toBe(false);
  }
  await share.click();
  await expect.poll(countShared).toEqual(['path-2027-06-18.png']);
  await dialog.getByRole('button', { name: 'Fermer la fenêtre' }).click();
  await expect(dialog).toBeHidden();
});

test('propose le téléchargement seul sans partage natif, et signale une photo absente', async ({
  page,
}) => {
  await page.addInitScript(() => Object.assign(navigator, { canShare: undefined }));
  const post = { id: '1', goalId: 'course', kind: 'small', date: '2027-06-18', kept: false };
  await openFrozen(page, { posts: [{ ...post, text: 'Trois kilomètres', photoId: 'perdue' }] });
  await page.getByRole('article').getByRole('button', { name: 'Partager' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('La photo n’est pas disponible')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Télécharger' })).toBeEnabled();
  await expect(dialog.getByRole('button', { name: 'Partager' })).toBeHidden();
  await expect(dialog.getByRole('button', { name: 'Photo' })).toBeHidden();
});
