import { readFile } from 'node:fs/promises';
import { Browser, expect, Page, test } from '@playwright/test';
import { openAccount, openFrozen, pickFile } from './cap';
import { addDevice } from './device';
import { FakeIdentity } from './identity';

const password = 'une phrase secrète';
const secretText = 'Couru sous la pluie';
const shots = process.env['SCREENSHOTS'];

const goTo = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const today = (page: Page) => page.getByLabel('Note du vendredi 18 juin');
const saved = (page: Page) => expect(page.getByText('Enregistré et chiffré')).toBeVisible();
const synced = (page: Page) =>
  expect(page.getByRole('banner').getByRole('status')).toHaveText('Synchronisé');

async function capture(page: Page, name: string) {
  if (!shots) return;
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
}

async function fillNewPassword(page: Page, value = password) {
  await page.getByLabel('Mot de passe du journal').fill(value);
  await page.getByLabel('Confirme-le').fill(value);
  await press(page, 'Continuer');
}

/** Crée le journal et renvoie sa clé de secours. */
async function create(page: Page) {
  await goTo(page, 'Note');
  await press(page, 'Créer mon journal');
  await fillNewPassword(page);
  const recoveryKey = await page.getByLabel('Clé de secours').innerText();
  await capture(page, 'recovery');
  await page.getByLabel('Je l’ai écrite sur papier').check();
  await press(page, 'Continuer');
  await expect(page.getByLabel('Je l’ai écrite sur papier')).toHaveCount(0);
  return recoveryKey;
}

async function write(page: Page, text: string) {
  await today(page).fill(text);
  await saved(page);
}

async function openWithPassword(page: Page, value = password) {
  await press(page, 'Ouvrir avec le mot de passe');
  await page.getByLabel('Mot de passe du journal').fill(value);
  await press(page, 'Ouvrir');
}

/** Tout ce que Path garde sur l'appareil, en texte. */
const readDevice = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const opening = indexedDB.open('cap', 1);
        opening.onsuccess = () => {
          const reading = opening.result.transaction('files').objectStore('files').getAll();
          reading.onsuccess = () => {
            opening.result.close();
            resolve(JSON.stringify([reading.result, { ...localStorage }, { ...sessionStorage }]));
          };
        };
      }),
  );

test('crée un journal, l’écrit et n’enregistre rien en clair', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await openFrozen(page);
  await goTo(page, 'Note');
  await expect(title(page)).toHaveText('Un endroit rien qu’à toi');
  await capture(page, 'welcome');
  await press(page, 'Créer mon journal');
  await fillNewPassword(page, 'court');
  await expect(page.getByRole('alert')).toHaveText('Il faut au moins 12 caractères.');
  await goTo(page, 'Fil');
  await create(page);

  await expect(title(page)).toHaveText('vendredi 18 juin');
  await write(page, secretText);
  await press(page, 'Choisir un jour');
  await expect(page.getByRole('button', { name: 'samedi 19 juin' })).toBeDisabled();
  await page.getByRole('button', { name: 'jeudi 10 juin' }).click();
  await page.getByLabel('Note du jeudi 10 juin').fill('Un jour passé');
  await saved(page);
  await press(page, 'Revenir à aujourd’hui');
  await expect(page.getByRole('button', { name: 'jeudi 10 juin' })).toContainText('Un jour passé');

  const device = await readDevice(page);
  expect(device).toContain('path-journal-year');
  for (const text of [secretText, 'jour passé', '2027-06-10', password]) {
    expect(device).not.toContain(text);
  }

  await page.reload();
  await expect(title(page)).toHaveText('Ton journal est fermé');
  await openWithPassword(page, 'pas le bon mot');
  await expect(page.getByRole('alert')).toHaveText('Ce mot de passe n’ouvre pas ton journal.');
  await page.getByLabel('Mot de passe du journal').fill(password);
  await press(page, 'Ouvrir');
  await expect(today(page)).toHaveValue(secretText);

  await press(page, 'Effacer cette note');
  await press(page, 'Effacer');
  await expect(today(page)).toHaveValue('');
  expect(errors).toEqual([]);
});

test('s’ouvre avec l’appareil et revient au mot de passe', async ({ page }) => {
  const device = await addDevice(page);
  await openFrozen(page);
  await create(page);
  await expect(title(page)).toHaveText('L’ouvrir d’un geste ?');
  await capture(page, 'device');
  await press(page, 'Activer sur cet appareil');
  await write(page, secretText);
  await press(page, 'Fermer le journal');
  await expect(page.getByText(secretText)).toHaveCount(0);

  await press(page, 'Ouvrir');
  await expect(today(page)).toHaveValue(secretText);
  await press(page, 'Fermer le journal');
  // L'appareil simulé reste bloqué après ce refus.
  await device.recognize(false);
  await press(page, 'Ouvrir');
  await expect(page.getByRole('alert')).toContainText('L’appareil n’a pas confirmé');
  await press(page, 'Utiliser le mot de passe');
  await page.getByLabel('Mot de passe du journal').fill(password);
  await press(page, 'Ouvrir');

  await press(page, 'Réglages du journal');
  await capture(page, 'settings');
  await press(page, 'Désactiver');
  await expect(page.getByRole('button', { name: 'Activer' })).toBeVisible();
  await press(page, 'Fermer la fenêtre');
  await press(page, 'Fermer le journal');
  await expect(page.getByRole('button', { name: 'Ouvrir avec le mot de passe' })).toBeVisible();
});

test('la clé de secours remplace un mot de passe oublié', async ({ page }) => {
  await openFrozen(page);
  const recoveryKey = await create(page);
  await write(page, secretText);
  await press(page, 'Fermer le journal');
  await press(page, 'Ouvrir avec le mot de passe');
  await press(page, 'Mot de passe oublié ?');
  await page.getByLabel('Clé de secours').fill('0000 1111');
  await press(page, 'Continuer');
  await expect(page.getByRole('alert')).toContainText('Cette clé de secours');
  await page.getByLabel('Clé de secours').fill(recoveryKey.toLowerCase());
  await press(page, 'Continuer');
  await fillNewPassword(page, 'une autre phrase');
  await expect(today(page)).toHaveValue(secretText);

  await press(page, 'Réglages du journal');
  await page.getByRole('button', { name: 'Changer' }).click();
  await page.getByLabel('Mot de passe actuel').fill('une autre phrase');
  await page.getByLabel('Nouveau mot de passe').fill(password);
  await page.getByLabel('Confirme-le').fill(password);
  await press(page, 'Changer');
  await expect(page.getByText('Ton mot de passe est changé.')).toBeVisible();
  await press(page, 'Fermer le journal');
  await openWithPassword(page);
  await expect(today(page)).toHaveValue(secretText);
});

test('se ferme sans activité, page cachée ou écran quitté, sans rien perdre', async ({ page }) => {
  await openFrozen(page);
  await create(page);
  await page.clock.install({ time: new Date('2027-06-18T10:00:00') });
  await page.reload();
  await openWithPassword(page);
  await today(page).fill(secretText);
  await page.clock.fastForward('04:00');
  await today(page).press('End');
  await page.clock.fastForward('04:00');
  await expect(today(page)).toBeVisible();
  await page.clock.fastForward('01:30');
  await expect(page.getByText('Fermé après 5 minutes sans activité.')).toBeVisible();
  await capture(page, 'closed');

  await openWithPassword(page);
  await today(page).fill(`${secretText}, 6 km`);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(document, 'hidden');
  });
  await expect(page.getByText('Fermé parce que tu as quitté la page.')).toBeVisible();

  await openWithPassword(page);
  await expect(today(page)).toHaveValue(`${secretText}, 6 km`);
  await goTo(page, 'Fil');
  await goTo(page, 'Note');
  await expect(title(page)).toHaveText('Ton journal est fermé');
});

test('deux onglets gardent leurs deux textes', async ({ page, context }) => {
  await openFrozen(page);
  await create(page);
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date('2027-06-18T10:00:00'));
  await other.goto('/note');
  await openWithPassword(other);
  await expect(today(other)).toHaveValue('');
  await write(page, 'Premier onglet');
  await write(other, 'Second onglet');
  await expect(today(other)).toHaveValue(/Premier onglet\s+Second onglet/);
});

test('exporte et reprend une sauvegarde chiffrée', async ({ page, browser }) => {
  await openFrozen(page);
  await create(page);
  await write(page, secretText);
  await press(page, 'Réglages du journal');
  const download = async (name: string) => {
    const waiting = page.waitForEvent('download');
    await press(page, name);
    return (await waiting).path();
  };
  const backup = await readFile(await download('Chiffré'), 'utf8');
  expect(backup).not.toContain(secretText);
  expect(await readFile(await download('Texte'), 'utf8')).toBe(
    `vendredi 18 juin 2027\n\n${secretText}\n`,
  );

  const context = await browser.newContext();
  const other = await context.newPage();
  await openFrozen(other);
  await openAccount(other);
  const file = { name: 'path-journal.json', mimeType: 'application/json', buffer: Buffer.from(backup) };
  await pickFile(other, 'Importer un export', file);
  await expect(other.getByText('Ton journal est là.')).toBeVisible();
  await openWithPassword(other);
  await expect(today(other)).toHaveValue(secretText);
});

test.describe('avec Google Drive', () => {
  let identity: FakeIdentity;
  test.beforeEach(() => {
    identity = new FakeIdentity();
  });

  async function newDevice(browser: Browser) {
    const context = await browser.newContext();
    const session = await identity.connect(context);
    const page = await context.newPage();
    await openFrozen(page);
    return { page, session };
  }
  async function signIn(page: Page, status = 'Synchronisé') {
    await openAccount(page);
    await page.getByRole('banner').getByRole('button', { name: 'Se connecter avec Google' }).click();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText(status);
  }
  async function syncNow(page: Page) {
    await openAccount(page);
    await page.getByRole('banner').getByRole('button', { name: 'Synchroniser' }).click();
    await synced(page);
    // Referme le menu, que l'action laisse ouvert.
    await page.keyboard.press('Escape');
  }
  const remoteText = () => JSON.stringify([...identity.files]);

  test('retrouve le journal ailleurs et réunit un même jour écrit hors ligne', async ({ browser }) => {
    const first = await newDevice(browser);
    await signIn(first.page);
    await create(first.page);
    await write(first.page, 'Matin.');
    // Sans demande : l'envoi suit l'écriture.
    await expect.poll(() => identity.files.has('note-2027.json'), { timeout: 10_000 }).toBe(true);
    await synced(first.page);
    expect(remoteText()).not.toContain('Matin');

    const second = await newDevice(browser);
    await signIn(second.page);
    await goTo(second.page, 'Note');
    await expect(second.page.getByText('chiffrées sur cet appareil et dans ton Drive')).toBeVisible();
    await openWithPassword(second.page);
    await expect(today(second.page)).toHaveValue('Matin.');

    first.session.offline = true;
    await write(first.page, 'Matin. Pluie.');
    await write(second.page, 'Matin. Vélo.');
    await syncNow(second.page);
    first.session.offline = false;
    await syncNow(first.page);
    await expect(today(first.page)).toHaveValue('Matin. Vélo.\n\nPluie.');
    await syncNow(second.page);
    await expect(today(second.page)).toHaveValue('Matin. Vélo.\n\nPluie.');
  });

  test('reçoit une note journal fermé, et attend l’ouverture pour réunir', async ({ browser }) => {
    const first = await newDevice(browser);
    await signIn(first.page);
    await create(first.page);
    await write(first.page, 'Matin.');
    await syncNow(first.page);
    const second = await newDevice(browser);
    await signIn(second.page);
    await goTo(second.page, 'Note');
    await openWithPassword(second.page);
    await write(second.page, 'Matin. Vélo.');
    await syncNow(second.page);

    first.session.offline = true;
    await write(first.page, 'Matin. Pluie.');
    await press(first.page, 'Fermer le journal');
    first.session.offline = false;
    const before = identity.files.get('note-2027.json')!.version;
    await syncNow(first.page);
    expect(identity.files.get('note-2027.json')!.version).toBe(before);
    await openWithPassword(first.page);
    await expect(today(first.page)).toHaveValue('Matin. Vélo.\n\nPluie.', { timeout: 10_000 });
    await expect
      .poll(() => identity.files.get('note-2027.json')!.version, { timeout: 10_000 })
      .toBe(before + 1);

    await press(second.page, 'Fermer le journal');
    await syncNow(second.page);
    await openWithPassword(second.page);
    await expect(today(second.page)).toHaveValue('Matin. Vélo.\n\nPluie.');
  });

  test('réunit deux journaux créés séparément', async ({ browser }) => {
    const first = await newDevice(browser);
    await signIn(first.page);
    await create(first.page);
    await write(first.page, 'Dans Drive.');
    await syncNow(first.page);

    const second = await newDevice(browser);
    await goTo(second.page, 'Note');
    await press(second.page, 'Créer mon journal');
    await fillNewPassword(second.page, 'phrase du deuxième');
    await second.page.getByLabel('Je l’ai écrite sur papier').check();
    await press(second.page, 'Continuer');
    await write(second.page, 'Sur cet appareil.');
    const before = remoteText();
    await signIn(second.page, 'En attente');
    await goTo(second.page, 'Note');
    await expect(second.page.getByText('Ton Drive contient un autre journal.')).toBeVisible();
    expect(remoteText()).toBe(before);

    await openWithPassword(second.page, 'phrase du deuxième');
    await second.page.getByLabel('Mot de passe du journal de Drive').fill(password);
    await press(second.page, 'Réunir les deux');
    await expect(today(second.page)).toHaveValue('Dans Drive.\n\nSur cet appareil.');
    await expect(second.page.getByText('Ton Drive a déjà un journal')).toHaveCount(0);
    await syncNow(second.page);
    await press(second.page, 'Fermer le journal');
    await openWithPassword(second.page);
    await expect(today(second.page)).toHaveValue('Dans Drive.\n\nSur cet appareil.');
  });

  test('refuse de créer un journal sans avoir pu vérifier Drive', async ({ browser }) => {
    const { page, session } = await newDevice(browser);
    await signIn(page);
    session.offline = true;
    await goTo(page, 'Note');
    await press(page, 'Créer mon journal');
    await expect(page.getByRole('alert').filter({ hasText: 'vérifier que ton Drive' })).toBeVisible();
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`tient sur un petit téléphone (${colorScheme})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.emulateMedia({ colorScheme });
    await openFrozen(page);
    const check = async (name: string) => {
      const overflow = () =>
        page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(await overflow()).toBe(0);
      await capture(page, `${name}-${colorScheme}`);
    };
    await goTo(page, 'Note');
    await check('phone-welcome');
    await create(page);
    await write(
      page,
      `${secretText}, 6 km. Aucune envie de sortir au départ, et le sourire en rentrant.`,
    );
    await press(page, 'Choisir un jour');
    await page.getByRole('button', { name: 'jeudi 10 juin' }).click();
    await page.getByLabel('Note du jeudi 10 juin').fill('Rien de spécial, et c’était très bien.');
    await press(page, 'Revenir à aujourd’hui');
    await saved(page);
    await check('phone-open');
    await press(page, 'Choisir un jour');
    await expect(page.getByRole('dialog')).toBeVisible();
    await check('phone-calendar');
    await press(page, 'Fermer la fenêtre');
    await press(page, 'Réglages du journal');
    await expect(page.getByRole('dialog')).toBeVisible();
    await check('phone-settings');
    await press(page, 'Fermer la fenêtre');
    await press(page, 'Fermer le journal');
    await expect(title(page)).toHaveText('Ton journal est fermé');
    await check('phone-closed');
  });
}
