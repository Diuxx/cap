/** Enregistre un texte ou une image dans un fichier de l'appareil. */
export function downloadFile(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Le navigateur lit l'adresse après le clic.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
