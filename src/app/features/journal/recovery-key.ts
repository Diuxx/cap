import { Component, computed, input } from '@angular/core';
import { groupRecoveryKey } from '../../domain/recovery-key';

@Component({
  selector: 'cap-recovery-key',
  template: `
    <output class="recovery-key" aria-label="Clé de secours">
      @for (group of groups(); track $index) {
        <span>{{ group }}</span>
      }
    </output>
  `,
})
export class RecoveryKey {
  readonly value = input.required<string>();
  protected readonly groups = computed(() => groupRecoveryKey(this.value()));
}
