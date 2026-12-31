import { deriveWithArgon2 } from './argon2';

addEventListener('message', async ({ data }) => {
  try {
    const key = await deriveWithArgon2(data.password, data.salt, data.parameters);
    postMessage({ key }, { transfer: [key.buffer] });
  } catch (error) {
    // Une promesse rejetée ici n'atteindrait pas « onerror » côté page.
    postMessage({ error: String(error) });
  }
});
