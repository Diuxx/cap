// Page d'essai provisoire, à supprimer quand le journal chiffré utilisera les clés d'accès.
const create = document.getElementById('create');
const open = document.getElementById('open');
const result = document.getElementById('result');
const details = document.getElementById('details');
const salt = new TextEncoder().encode('path:essai-empreinte');
const secret = 'Le texte chiffré est bien revenu.';

let credentialId;
let sealed;

const random = (length) => crypto.getRandomValues(new Uint8Array(length));

function show(tone, text) {
  result.className = `nz-alert nz-alert-${tone}`;
  result.textContent = text;
}

function read(credential) {
  const { prf } = credential.getClientExtensionResults();
  return prf?.results?.first;
}

const importKey = (bytes) =>
  crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);

async function askDevice() {
  const credential = await navigator.credentials.get({
    publicKey: {
      challenge: random(32),
      allowCredentials: [{ type: 'public-key', id: credentialId, transports: ['internal'] }],
      userVerification: 'required',
      extensions: { prf: { eval: { first: salt } } },
    },
  });
  return read(credential);
}

async function activate() {
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: random(32),
      rp: { name: 'Path' },
      user: { id: random(16), name: 'Essai Path', displayName: 'Essai Path' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'required',
        userVerification: 'required',
      },
      extensions: { prf: { eval: { first: salt } } },
    },
  });
  credentialId = credential.rawId;
  // Certains navigateurs ne donnent la clé qu'à l'ouverture suivante : l'appareil demande alors deux fois.
  const atCreation = read(credential);
  const key = atCreation ?? (await askDevice());
  if (!key) {
    return show(
      'error',
      'Cet appareil te reconnaît, mais ne sait pas fournir de clé de chiffrement. Le journal s’y ouvrira avec le mot de passe.',
    );
  }
  const iv = random(12);
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await importKey(key),
    new TextEncoder().encode(secret),
  );
  sealed = { iv, data };
  open.disabled = false;
  details.textContent = `Clé reçue ${atCreation ? 'dès l’activation' : 'à la deuxième demande'}. ${navigator.userAgent}`;
  show('info', 'Un texte vient d’être chiffré. Appuie sur le deuxième bouton pour le relire.');
}

async function decrypt() {
  const key = await askDevice();
  if (!key) return show('error', 'L’appareil n’a pas redonné la clé.');
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: sealed.iv },
    await importKey(key),
    sealed.data,
  );
  show('success', `Ça marche ! ${new TextDecoder().decode(data)}`);
}

function run(button, action) {
  button.addEventListener('click', async () => {
    try {
      await action();
    } catch (error) {
      show('error', `Ça n’a pas marché (${error.name}). ${error.message}`);
    }
  });
}

run(create, activate);
run(open, decrypt);

if (!window.PublicKeyCredential) {
  create.disabled = true;
  show(
    'error',
    'Ce navigateur ne connaît pas les clés d’accès. Le journal s’y ouvrira avec le mot de passe.',
  );
}
details.textContent = navigator.userAgent;
