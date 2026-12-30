import { Component } from '@angular/core';

/** Paysage de collines, aux couleurs de scène du design system. */
@Component({
  selector: 'svg[capHills]',
  host: { viewBox: '0 0 372 210', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' },
  template: `
    <svg:circle cx="262" cy="74" r="25" fill="var(--color-scene-sun)" />
    <svg:path fill="var(--color-scene-hill1)" d="M0 118Q95 60 175 92T400 40V210H0" />
    <svg:path fill="var(--color-scene-hill2)" d="M0 116Q135 140 262 88T400 66V210H0" />
    <svg:path fill="var(--color-scene-hill3)" d="M0 128Q99 90 226 122T400 96V210H0" />
    <svg:path fill="var(--color-scene-hill4)" d="M0 164Q160 168 270 134T400 110V210H0" />
  `,
})
export class Hills {}
