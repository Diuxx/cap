import { Browser, expect, Page, test } from '@playwright/test';
import { card, makePhoto, openAt, openFrozen, pickFile, post, slogan, writeYear } from './cap';
import { FakeIdentity } from './identity';

let identity: FakeIdentity;
test.beforeEach(() => {
  identity = new FakeIdentity();
});

async function newDevice(browser: Browser, signedIn = false) {
  const context = await browser.newContext();
  const session = await identity.connect(context, signedIn);
  return { context, session, page: await context.newPage() };
}

const goTo = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name }).click();
const status = (page: Page) => page.getByRole('banner').getByRole('status');
const account = (page: Page) => page.getByLabel('Compte et sauvegarde');
const signIn = async (page: Page) => {
  await account(page).click();
  await page.getByRole('banner').getByRole('button', { name: 'Se connecter avec Google' }).click();
};
const synced = (page: Page) => expect(status(page)).toHaveText('Synchronisé');

/** Appareil avec une année figée, relié au compte. */
async function firstDevice(browser: Browser) {
  const device = await newDevice(browser);
  await openFrozen(device.page);
  await signIn(device.page);
  await synced(device.page);
  return device;
}

async function secondDevice(browser: Browser) {
  const device = await newDevice(browser);
  await openAt(device.page, '2027-06-18T10:00:00');
  await device.page.getByRole('button', { name: 'Retrouver mon année depuis Google Drive' }).click();
  await expect(device.page).toHaveURL('/fil');
  await synced(device.page);
  return device;
}

async function syncNow(page: Page) {
  await account(page).click();
  await page.getByRole('banner').getByRole('button', { name: 'Synchroniser' }).click();
  await synced(page);
  await goTo(page, 'Fil');
}

test('ne contacte pas Google sans demande et garde l’année déjà enregistrée', async ({ browser }) => {
  const { page } = await newDevice(browser, true);
  const calls: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith('http://localhost:3000')) calls.push(request.url());
  });
  await openFrozen(page);
  await post(page, { text: 'Avant la synchro' });
  expect(calls).toEqual([]);

  await goTo(page, 'Année');
  if (process.env['SCREENSHOTS'])
    await page.screenshot({ path: `${process.env['SCREENSHOTS']}/sync-off.png`, fullPage: true });
  await signIn(page);
  await synced(page);
  expect(identity.writes).toBe(1);
  expect(identity.year.posts).toHaveLength(1);
  await goTo(page, 'Fil');
  await expect(card(page, 'Avant la synchro')).toBeVisible();
});

test('retrouve l’année et ses photos sur un deuxième appareil', async ({ browser }) => {
  const first = await firstDevice(browser);
  await goTo(first.page, 'Poster');
  await first.page.getByLabel('Ta note').fill('Belle sortie');
  await pickFile(first.page, 'Ajouter une photo', await makePhoto(first.page, 800, 600));
  await expect(first.page.locator('form img')).toBeVisible();
  await first.page.getByRole('button', { name: 'Poster', exact: true }).click();
  await synced(first.page);
  await expect.poll(() => identity.photos).toHaveLength(1);

  const second = await secondDevice(browser);
  await expect(second.page.getByRole('heading', { level: 1 })).toHaveText(slogan);
  await expect(card(second.page, 'Belle sortie').getByRole('img', { name: 'Photo' })).toBeVisible();

  // Supprimer le post efface aussi sa photo de Drive et de l'autre appareil.
  await card(second.page, 'Belle sortie').getByRole('button', { name: 'Supprimer' }).click();
  await expect.poll(() => identity.photos).toEqual([]);
  await syncNow(first.page);
  await expect(card(first.page, 'Belle sortie')).toBeHidden();
});

test('réunit deux appareils modifiés hors ligne', async ({ browser }) => {
  const first = await firstDevice(browser);
  await post(first.page, { text: 'Commun' });
  await synced(first.page);
  const second = await secondDevice(browser);

  first.session.offline = second.session.offline = true;
  await post(first.page, { text: 'Du téléphone' });
  await expect(status(first.page)).toHaveText('Service indisponible');
  await card(second.page, 'Commun').getByRole('button', { name: 'Supprimer' }).click();
  await post(second.page, { text: 'De l’ordinateur' });

  first.session.offline = second.session.offline = false;
  for (const { page } of [first, second, first]) await syncNow(page);
  for (const { page } of [first, second]) {
    await expect(card(page, 'Du téléphone')).toBeVisible();
    await expect(card(page, 'De l’ordinateur')).toBeVisible();
    await expect(card(page, 'Commun')).toBeHidden();
  }
  // Une fois d'accord, les appareils ne se renvoient plus rien.
  const { writes } = identity;
  for (const { page } of [first, second]) await syncNow(page);
  expect(identity.writes).toBe(writes);
});

test('relit Drive si un autre appareil a écrit juste avant l’envoi', async ({ browser }) => {
  const first = await firstDevice(browser);
  const second = await secondDevice(browser);
  identity.beforeWrite = async () => {
    identity.beforeWrite = undefined;
    await post(second.page, { text: 'De l’ordinateur' });
    await synced(second.page);
  };
  await post(first.page, { text: 'Du téléphone' });
  await expect(card(first.page, 'De l’ordinateur')).toBeVisible();
  await expect.poll(() => identity.year.posts.length).toBe(2);
});

test('garde la note en cours pendant une synchronisation', async ({ browser }) => {
  const first = await firstDevice(browser);
  const second = await secondDevice(browser);
  await goTo(first.page, 'Poster');
  await first.page.getByLabel('Ta note').fill('Je suis en train d’écrire');
  await post(second.page, { text: 'De l’ordinateur' });
  await synced(second.page);
  const received = first.page.waitForResponse(/files\/annee-2027/);
  await first.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await received;
  await synced(first.page);
  await expect(first.page.getByLabel('Ta note')).toHaveValue('Je suis en train d’écrire');
  await goTo(first.page, 'Fil');
  await expect(card(first.page, 'De l’ordinateur')).toBeVisible();
});

const otherYear = {
  slogan: 'Une autre année',
  goals: [{ id: 'autre', title: 'Lire', why: '', lines: [] }],
};

async function conflictingDevice(browser: Browser) {
  await firstDevice(browser);
  const device = await newDevice(browser, true);
  await openFrozen(device.page, { ...otherYear, posts: [] });
  await signIn(device.page);
  await expect(device.page.getByRole('alert').filter({ hasText: slogan })).toBeVisible();
  return device;
}

test('ne mélange pas deux années et laisse prendre celle de Drive', async ({ browser }) => {
  const { page } = await conflictingDevice(browser);
  expect(identity.writes).toBe(1);
  if (process.env['SCREENSHOTS'])
    await page.screenshot({ path: `${process.env['SCREENSHOTS']}/sync-conflit.png` });
  await page.getByRole('button', { name: 'Prendre celle de Drive' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: 'Remplacer' }).click();
  expect((await download).suggestedFilename()).toBe('path-2027.json');
  await synced(page);
  await goTo(page, 'Fil');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(slogan);
  expect(identity.writes).toBe(1);
});

test('laisse garder l’année de l’appareil', async ({ browser }) => {
  const { page } = await conflictingDevice(browser);
  await page.getByRole('button', { name: 'Garder celle d’ici' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: 'Remplacer' }).click();
  await download;
  await synced(page);
  expect(identity.year.slogan).toBe(otherYear.slogan);
});

test('n’efface pas un brouillon commencé quand Drive a une année figée', async ({ browser }) => {
  const { page } = await newDevice(browser);
  await openAt(page, '2027-06-18T10:00:00');
  await page.getByRole('button', { name: 'Retrouver mon année depuis Google Drive' }).click();
  await expect(page.getByText('Ton Drive n’a pas encore d’année 2027')).toBeVisible();
  await writeYear(page);
  expect(identity.files.size).toBe(0);

  await firstDevice(browser);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText('Ton brouillon n’a pas été changé.')).toBeVisible();
  await expect(page.getByLabel('Mon objectif')).toHaveValue('Courir un semi-marathon');
  await page.getByRole('button', { name: 'Prendre celle de Drive' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remplacer' }).click();
  await expect(page).toHaveURL('/fil');
});

test('signale une session ou une autorisation expirée, puis reprend', async ({ browser }) => {
  const { page, session } = await firstDevice(browser);
  session.signedIn = false;
  await post(page, { text: 'Sans session' });
  await expect(status(page)).toHaveText('Compte à reconnecter');
  await expect(page.getByText('Tes derniers changements restent ici.')).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Se connecter' }).click();
  await synced(page);
  expect(identity.year.posts).toHaveLength(1);

  identity.driveExpired = true;
  await post(page, { text: 'Sans Drive' });
  await expect(page.getByText('Path n’a plus accès à ton Drive.')).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Autoriser' }).click();
  await synced(page);
  await expect(page.locator('.page-banner')).toHaveCount(0);
});

test('n’envoie rien vers un autre compte Google', async ({ browser }) => {
  const { page } = await firstDevice(browser);
  identity.user = { id: 2, name: 'Autre', email: 'autre@example.org', picture: null };
  await post(page, { text: 'Pour mon compte' });
  await expect(page.getByText('un autre compte Google que autre@example.org')).toBeVisible();
  expect(identity.writes).toBe(1);
});

test('ne remplace pas une année de Drive illisible', async ({ browser }) => {
  const { page } = await firstDevice(browser);
  const newer = { version: 9, data: { ...identity.year, format: 2 } };
  identity.files.set('annee-2027.json', newer);
  await post(page, { text: 'Toujours là' });
  await expect(page.getByText('vient d’une version plus récente de Path')).toBeVisible();
  expect(identity.files.get('annee-2027.json')).toBe(newer);
  // Le message reste d'une page à l'autre et pendant une nouvelle tentative.
  const banner = page.locator('.page-banner');
  await goTo(page, 'Objectifs');
  await expect(banner).toHaveCount(1);
  await page.setViewportSize({ width: 360, height: 640 });
  if (process.env['SCREENSHOTS'])
    await page.screenshot({ path: `${process.env['SCREENSHOTS']}/sync-bandeau.png` });
  await goTo(page, 'Fil');
  await expect(card(page, 'Toujours là')).toBeVisible();
});

test('se déconnecte et garde l’année', async ({ browser }) => {
  const { page } = await firstDevice(browser);
  await account(page).click();
  await page.getByRole('button', { name: 'Se déconnecter de Google' }).click();
  await expect(status(page)).toHaveText('Compte à reconnecter');
  await expect(page.locator('.page-banner')).toHaveCount(0);
  await goTo(page, 'Fil');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(slogan);
});

test('montre le compte et son état dans l’en-tête, dès le brouillon', async ({ browser }) => {
  const { page, context, session } = await newDevice(browser);
  const picture = 'https://lh3.googleusercontent.com/a/exemple=s96-c';
  identity.user = { ...identity.user, picture };
  await context.route(picture, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#3a7"/></svg>',
    }),
  );
  const shoot = async (name: string) => {
    const folder = process.env['SCREENSHOTS'];
    if (folder) await page.screenshot({ path: `${folder}/entete-${name}.png` });
  };
  const retry = () => page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.setViewportSize({ width: 360, height: 640 });
  const menu = page.getByRole('banner').locator('details');

  await openAt(page, '2027-06-18T10:00:00');
  await expect(status(page)).toHaveText('Mode local');
  await account(page).click();
  await expect(menu).toHaveAttribute('open');
  await shoot('local');
  await account(page).click();
  await expect(menu).not.toHaveAttribute('open');
  await account(page).click();
  await menu.getByRole('button', { name: 'Se connecter avec Google' }).click();
  await expect(status(page)).toHaveText('Connecté');
  await expect(menu.locator('summary img')).toHaveJSProperty('naturalWidth', 96);
  await account(page).click();
  await expect(menu).toContainText('camille@example.org');
  await expect(menu).toContainText('Ton brouillon reste sur cet appareil');
  await shoot('brouillon');

  await openFrozen(page);
  await expect(status(page)).toHaveText('Synchronisé');
  await shoot('synchronise');
  identity.driveExpired = true;
  await retry();
  await expect(status(page)).toHaveText('Drive à réautoriser');
  await shoot('reautoriser');
  await account(page).click();
  await menu.getByRole('button', { name: 'Se reconnecter à Google' }).click();
  await expect(status(page)).toHaveText('Synchronisé');

  session.offline = true;
  await context.setOffline(true);
  await retry();
  await expect(status(page)).toHaveText('Hors connexion');
  await context.setOffline(false);
  session.offline = false;
  identity.files.set('annee-2027.json', { version: 9, data: { format: 2 } });
  await retry();
  await expect(status(page)).toHaveText('Synchronisation à reprendre');
  await shoot('reprendre');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('garde l’initiale quand la photo du compte ne se charge pas', async ({ browser }) => {
  const { page, context } = await newDevice(browser);
  const picture = 'https://lh3.googleusercontent.com/a/absente=s96-c';
  identity.user = { ...identity.user, picture };
  await context.route(picture, (route) => route.abort());
  await openFrozen(page);
  await account(page).click();
  await page.getByRole('banner').getByRole('button', { name: 'Se connecter avec Google' }).click();
  await synced(page);
  await expect(account(page).locator('img')).toHaveAttribute('hidden');
  await expect(account(page)).toContainText('C');
});

test('explique un mauvais réglage de Nicolabz Identity dès la première page', async ({ browser }) => {
  const { page } = await newDevice(browser);
  identity.refusal = 'MULTIPLE_SYNC_DISABLED';
  await openAt(page, '2027-06-18T10:00:00');
  await page.getByRole('button', { name: 'Retrouver mon année depuis Google Drive' }).click();
  await expect(page.getByText('n’est pas disponible pour l’instant')).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: 'Se déconnecter' })).toBeHidden();
  if (process.env['SCREENSHOTS']) {
    await page.screenshot({ path: `${process.env['SCREENSHOTS']}/sync-reglage.png` });
    await page.setViewportSize({ width: 360, height: 740 });
    await account(page).click();
    await page.screenshot({ path: `${process.env['SCREENSHOTS']}/sync-reglage-360.png` });
    await account(page).click();
  }

  identity.refusal = undefined;
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(status(page)).toHaveText('Connecté');
  await expect(page.locator('.page-banner')).toHaveCount(0);
});
