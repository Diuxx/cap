const maximumSide = 1280;
/** Bien sous la limite de 1 Mio par fichier prévue pour la synchronisation. */
const maximumLength = 500_000;
const qualities = [0.82, 0.7, 0.55, 0.4];

/**
 * Réduit une photo en JPEG, sous forme d'adresse « data: ». La redessiner retire aussi ses
 * métadonnées, dont le lieu de la prise de vue.
 */
export async function reducePhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, maximumSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas indisponible.');
  // Le JPEG n'a pas de transparence : elle deviendrait noire.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  for (const quality of qualities) {
    const data = canvas.toDataURL('image/jpeg', quality);
    if (data.length <= maximumLength) return data;
  }
  throw new Error('Photo trop lourde après réduction.');
}
