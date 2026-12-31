import { afterNextRender, Component, DestroyRef, effect, ElementRef, inject } from '@angular/core';
import { Background } from '../core/background/background';
import { eclipseProgress, sceneFor } from '../core/background/calendar.js';
import { SCENES } from '../core/background/scenes.js';

const frameDuration = 1000 / 30;
/** Une image peut arriver un peu avant l'heure, selon l'écran. */
const frameTolerance = 4;
const maximumFrameStep = 100;
const maximumPixelRatio = 2;
const calendarCheckInterval = 60_000;

interface Scene {
  readonly create: (stage: object) => (time: number) => void;
  /** Instants, en secondes, où la scène commence et où elle est la plus parlante sans mouvement. */
  readonly start: number;
  readonly still?: number;
}
const scenes = SCENES as Record<string, Scene>;

/** Dessine le fond animé derrière les pages, seulement quand quelqu'un peut le voir. */
@Component({
  selector: 'canvas[capBackground]',
  host: { class: 'background', 'aria-hidden': 'true' },
  template: '',
})
export class BackgroundCanvas {
  private readonly background = inject(Background);
  private readonly canvas = inject<ElementRef<HTMLCanvasElement>>(ElementRef).nativeElement;
  private readonly context = this.canvas.getContext('2d');
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly stage = {
    context: this.context,
    width: 1,
    height: 1,
    dark: false,
    eclipse: null as number | null,
  };
  private failed = !this.context;
  private scene = '';
  private draw: (time: number) => void = () => {};
  private time = 0;
  private lastFrame = 0;
  private frame = 0;
  private calendarTimer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    const update = () => this.update();
    const resizes = new ResizeObserver(() => {
      if (!this.canvas.hidden) update();
    });
    effect(() => {
      this.background.mode();
      this.background.preview();
      update();
    });
    afterNextRender(() => resizes.observe(this.canvas));
    document.addEventListener('visibilitychange', update);
    window.addEventListener('nicolabz-theme-change', update);
    this.reducedMotion.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      resizes.disconnect();
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('nicolabz-theme-change', update);
      this.reducedMotion.removeEventListener('change', update);
    });
  }

  private update() {
    this.stop();
    this.canvas.hidden = this.failed || (this.background.mode() === 'off' && !this.background.preview());
    if (this.canvas.hidden || document.hidden) return;
    this.resize();
    this.stage.dark = document.documentElement.dataset['theme'] === 'dark';
    this.selectScene();
    // Une application installée peut rester ouverte plusieurs jours.
    this.calendarTimer = setInterval(() => this.update(), calendarCheckInterval);
    if (this.reducedMotion.matches) {
      this.time = scenes[this.scene].still ?? scenes[this.scene].start;
    } else {
      this.lastFrame = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
    this.paint();
  }

  private stop() {
    cancelAnimationFrame(this.frame);
    clearInterval(this.calendarTimer);
  }

  private resize() {
    const ratio = Math.min(devicePixelRatio || 1, maximumPixelRatio);
    this.stage.width = this.canvas.clientWidth || 1;
    this.stage.height = this.canvas.clientHeight || 1;
    this.canvas.width = Math.round(this.stage.width * ratio);
    this.canvas.height = Math.round(this.stage.height * ratio);
  }

  private selectScene() {
    const now = new Date();
    const preview = this.background.preview();
    const name = preview ?? sceneFor(now, { events: this.background.mode() === 'events' });
    this.stage.eclipse = preview ? null : eclipseProgress(now);
    if (name === this.scene) return;
    this.scene = name;
    this.draw = scenes[name].create(this.stage);
    this.time = scenes[name].start;
  }

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const elapsed = now - this.lastFrame;
    if (elapsed < frameDuration - frameTolerance) return;
    this.lastFrame = now;
    this.time += Math.min(elapsed, maximumFrameStep) / 1000;
    this.paint();
  };

  private paint() {
    const context = this.context;
    if (!context) return;
    const { width, height } = this.stage;
    try {
      context.setTransform(this.canvas.width / width, 0, 0, this.canvas.height / height, 0, 0);
      context.clearRect(0, 0, width, height);
      context.save();
      this.draw(this.time);
      context.restore();
    } catch (error) {
      // Un décor ne doit jamais gêner la page.
      console.error('Fond animé arrêté :', error);
      this.failed = true;
      this.canvas.hidden = true;
      this.stop();
    }
  }
}
