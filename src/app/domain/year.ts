export const limits = { goals: 5, slogan: 60, title: 70, lines: 1000 } as const;
const format = 1;
/** À partir de novembre, on prépare l'année suivante. */
const firstPlanningMonth = 10;

export interface Goal {
  readonly id: string;
  readonly title: string;
  /** Grandes lignes. Un brouillon garde les lignes vides, le gel les retire. */
  readonly lines: readonly string[];
}

export interface Year {
  readonly format: typeof format;
  readonly year: number;
  readonly slogan: string;
  readonly goals: readonly Goal[];
  /** Date locale du gel, ou null pour un brouillon. Une fois posée, plus rien ne change. */
  readonly frozenOn: string | null;
}

export class YearError extends Error {
  constructor(
    readonly code: 'frozen' | 'incomplete' | 'too-many-goals' | 'changed-elsewhere' | 'invalid',
  ) {
    super(code);
  }
}

export function emptyYear(year: number): Year {
  return { format, year, slogan: '', goals: [], frozenOn: null };
}

export function planningYear(today: Date) {
  return today.getFullYear() + (today.getMonth() >= firstPlanningMonth ? 1 : 0);
}

export function setSlogan(year: Year, slogan: string): Year {
  requireDraft(year);
  return { ...year, slogan: slogan.replace(/\s*\n\s*/g, ' ') };
}

/** L'identifiant vient de l'appelant : rejouer le même changement donne le même résultat. */
export function addGoal(year: Year, id: string): Year {
  requireDraft(year);
  if (year.goals.length >= limits.goals) throw new YearError('too-many-goals');
  return { ...year, goals: [...year.goals, { id, title: '', lines: [] }] };
}

export function changeGoal(year: Year, id: string, changes: Partial<Omit<Goal, 'id'>>): Year {
  requireDraft(year);
  return { ...year, goals: year.goals.map((goal) => (goal.id === id ? { ...goal, ...changes } : goal)) };
}

export function removeGoal(year: Year, id: string): Year {
  requireDraft(year);
  return { ...year, goals: year.goals.filter((goal) => goal.id !== id) };
}

/** L'année telle qu'elle sera figée : textes nettoyés, objectifs sans titre retirés. */
export function tidy(year: Year): Year {
  const goals = year.goals
    .map((goal) => ({
      id: goal.id,
      title: goal.title.trim(),
      lines: goal.lines.map((line) => line.trim()).filter(Boolean),
    }))
    .filter((goal) => goal.title);
  return { ...year, slogan: year.slogan.trim(), goals };
}

export function isReady(year: Year) {
  const { slogan, goals } = tidy(year);
  return slogan !== '' && goals.length > 0;
}

/** Fige `stored` pour de bon, à condition que ce soit bien l'année relue à l'écran. */
export function freeze(stored: Year, reviewed: Year, today: string): Year {
  requireDraft(stored);
  const content = tidy(stored);
  if (JSON.stringify(content) !== JSON.stringify(tidy(reviewed)))
    throw new YearError('changed-elsewhere');
  if (!isReady(content)) throw new YearError('incomplete');
  return { ...content, frozenOn: today };
}

/** Vérifie une année lue sur l'appareil. Une donnée inconnue est refusée, jamais corrigée. */
export function parseYear(value: unknown): Year {
  if (!isRecord(value) || value['format'] !== format) throw new YearError('invalid');
  const { year, slogan, goals, frozenOn } = value;
  const valid =
    Number.isInteger(year) &&
    typeof slogan === 'string' &&
    Array.isArray(goals) &&
    goals.every(isGoal) &&
    (frozenOn === null || (typeof frozenOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(frozenOn)));
  if (!valid) throw new YearError('invalid');
  return value as unknown as Year;
}

function requireDraft(year: Year) {
  if (year.frozenOn) throw new YearError('frozen');
}

function isGoal(value: unknown) {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['title'] === 'string' &&
    Array.isArray(value['lines']) &&
    value['lines'].every((line) => typeof line === 'string')
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
