import { Directive, input, output } from '@angular/core';

/** Ouvre le choix d'un fichier depuis un bouton du design system. */
@Directive({
  selector: 'button[capFilePicker]',
  host: { type: 'button', '(click)': 'open()' },
})
export class FilePicker {
  /** Types acceptés, comme l'attribut `accept`. */
  readonly accept = input.required<string>({ alias: 'capFilePicker' });
  readonly picked = output<File>();
  // Gardé ici : Safari peut sinon le libérer avant la réponse.
  private field: HTMLInputElement | undefined;

  protected open() {
    this.field = document.createElement('input');
    this.field.type = 'file';
    this.field.accept = this.accept();
    this.field.addEventListener('change', () => {
      const file = this.field?.files?.[0];
      if (file) this.picked.emit(file);
    });
    this.field.click();
  }
}
