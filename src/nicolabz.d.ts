// Scripts du design system chargés par index.html.
type SyncStateName =
  | 'checking'
  | 'local'
  | 'connected'
  | 'syncing'
  | 'synced'
  | 'pending'
  | 'offline'
  | 'unavailable'
  | 'signedOut'
  | 'driveRequired'
  | 'driveExpired'
  | 'failed';

interface Window {
  nicolabzTheme: { initializeToggle(button: Element): () => void };
  nicolabzComponents: {
    readonly syncStates: Readonly<
      Record<SyncStateName, { readonly label: string; readonly tone: 'success' | 'error' | null }>
    >;
    initializeDropdown(details: Element): void;
    showToast(
      region: Element,
      message: string,
      options: {
        variant?: 'info' | 'success' | 'warning' | 'error';
        duration?: number;
        dismissLabel?: string;
        replace?: boolean;
        action?: { label: string; onClick: () => void };
      },
    ): void;
  };
}
