// Scripts du design system chargés par index.html.
interface Window {
  nicolabzTheme: { initializeToggle(button: Element): () => void };
  nicolabzComponents: {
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
