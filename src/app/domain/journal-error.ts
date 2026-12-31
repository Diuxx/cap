export type JournalErrorCode =
  | 'wrong-password'
  | 'wrong-recovery-key'
  /** Fichier abîmé, ou modifié hors de Path. */
  | 'damaged'
  /** Écrit par une version plus récente de Path. */
  | 'unsupported'
  /** Vérification de l'appareil annulée ou refusée. */
  | 'device-refused'
  /** L'appareil reconnaît la personne mais ne fournit pas de clé. */
  | 'device-without-key'
  | 'already-exists'
  | 'other-journal'
  | 'locked';

const messages: Record<JournalErrorCode, string> = {
  'wrong-password': 'Ce mot de passe n’ouvre pas ton journal.',
  'wrong-recovery-key': 'Cette clé de secours n’ouvre pas ton journal.',
  damaged: 'Une partie du journal est illisible. Rien n’a été effacé.',
  unsupported: 'Ce journal vient d’une version plus récente de Path. Recharge la page.',
  'device-refused': 'L’appareil n’a pas confirmé. Réessaie, ou utilise le mot de passe.',
  'device-without-key': 'Cet appareil ne sait pas ouvrir le journal. Garde le mot de passe.',
  'already-exists': 'Un journal existe déjà sur cet appareil.',
  'other-journal': 'Cette sauvegarde vient d’un autre journal que celui de cet appareil.',
  locked: 'Le journal est fermé.',
};

export class JournalError extends Error {
  constructor(readonly code: JournalErrorCode) {
    super(messages[code]);
    this.name = 'JournalError';
  }
}

export function describeJournalError(error: unknown) {
  if (error instanceof JournalError) return error.message;
  console.error(error);
  return 'Le journal n’a pas pu s’ouvrir. Recharge la page, puis réessaie.';
}
