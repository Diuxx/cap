import { Component, inject, output } from '@angular/core';
import { Background, backgroundModes, SceneName } from '../core/background/background';
import { eventPeriods, SCENE_NAMES, SEASON_PERIODS } from '../core/background/calendar.js';
import { Dialog } from '../shared/dialog';

/** Réglage et aperçu du fond animé. */
@Component({
  selector: 'cap-background-dialog',
  imports: [Dialog],
  template: `
    <cap-dialog title="Fond animé" (closed)="closed.emit()">
      <p>Dessiné derrière les pages selon la date. Réglage propre à cet appareil.</p>
      <div class="nz-form-panel field background-fields">
        <fieldset class="nz-segmented-control">
          <legend class="nz-segmented-legend">Fond animé</legend>
          @for (mode of modes; track mode.value) {
            <label>
              <input
                type="radio"
                name="background"
                [value]="mode.value"
                [checked]="mode.value === background.mode()"
                (change)="background.choose(mode.value)"
              />
              <span>{{ mode.label }}</span>
            </label>
          }
        </fieldset>
        <div>
          <label for="background-scene">Aperçu d’un fond</label>
          <select id="background-scene" #choice>
            @for (scene of scenes; track scene.name) {
              <option [value]="scene.name">{{ scene.label }}</option>
            }
          </select>
        </div>
      </div>
      <div class="nz-dialog-actions">
        <button class="nz-button nz-button-primary" type="button" (click)="preview(choice.value)">
          Voir l’aperçu
        </button>
      </div>
    </cap-dialog>
  `,
})
export class BackgroundDialog {
  readonly closed = output();
  protected readonly background = inject(Background);
  protected readonly modes = backgroundModes;
  protected readonly scenes = listScenes(new Date());

  protected preview(scene: string) {
    this.background.show(scene as SceneName);
    this.closed.emit();
  }
}

function listScenes(now: Date) {
  const periods: Record<string, string> = { ...SEASON_PERIODS, ...eventPeriods(now) };
  return Object.entries(SCENE_NAMES).map(([name, title]) => ({
    name,
    label: periods[name] ? `${title} · ${periods[name]}` : title,
  }));
}
