import { isLocalDate } from './local-date';

export const limits = { goals: 5, slogan: 60, title: 70, lines: 1000, post: 500 } as const;
const format = 1;
/** À partir de novembre, on prépare l'année suivante. */
const firstPlanningMonth = 10;

export interface Goal {
  readonly id: string;
  readonly title: string;
  /** Grandes lignes. Un brouillon garde les lignes vides, le gel les retire. */
  readonly lines: readonly string[];
}

export const kinds = {
  thought: { label: 'Pensée', meters: 10 },
  small: { label: 'Petit pas', meters: 20 },
  step: { label: 'Étape', meters: 60 },
  milestone: { label: 'Jalon', meters: 150 },
} as const;
export type Kind = keyof typeof kinds;

export interface Post {
  readonly id: string;
  readonly goalId: string;
  readonly kind: Kind;
  /** Jour de l'avancée, choisi par l'utilisateur. */
  readonly date: string;
  readonly text: string;
  readonly photoId: string | null;
  /** Mis de côté pour être relu. */
  readonly kept: boolean;
}

export interface Year {
  readonly format: typeof format;
  readonly year: number;
  readonly slogan: string;
  readonly goals: readonly Goal[];
  /** Date locale du gel, ou null pour un brouillon. Ensuite, le slogan et les objectifs ne changent plus. */
  readonly frozenOn: string | null;
  /** Objectifs au repos : à part, car les objectifs eux-mêmes sont figés. */
  readonly resting: readonly string[];
  readonly posts: readonly Post[];
}

type YearErrorCode =
  | 'frozen'
  | 'not-frozen'
  | 'incomplete'
  | 'too-many-goals'
  | 'changed-elsewhere'
  | 'missing'
  | 'other-year'
  | 'invalid';

export class YearError extends Error {
  constructor(readonly code: YearErrorCode) {
    super(code);
  }
}

export function emptyYear(year: number): Year {
  return { format, year, slogan: '', goals: [], frozenOn: null, resting: [], posts: [] };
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

/** Dates permises pour un post : dès le gel ou le 1er janvier, jamais dans le futur. */
export function postDates(year: Year, today: string) {
  const [first, last] = [`${year.year}-01-01`, `${year.year}-12-31`];
  const min = year.frozenOn && year.frozenOn < first ? year.frozenOn : first;
  const max = today < last ? today : last;
  // Une horloge en retard ne doit pas donner un intervalle vide.
  return { min, max: max < min ? min : max };
}

/** Ajoute un post, ou le remet à sa place d'origine quand on annule une suppression. */
export function addPost(year: Year, post: Post, index = year.posts.length): Year {
  requireFrozen(year);
  requireValidPost(year, post);
  if (year.posts.some(({ id }) => id === post.id)) throw new YearError('invalid');
  return { ...year, posts: [...year.posts.slice(0, index), post, ...year.posts.slice(index)] };
}

export function changePost(year: Year, id: string, changes: Partial<Omit<Post, 'id'>>): Year {
  requireFrozen(year);
  const previous = year.posts.find((post) => post.id === id);
  if (!previous) throw new YearError('missing');
  const next = { ...previous, ...changes };
  requireValidPost(year, next);
  return { ...year, posts: year.posts.map((post) => (post === previous ? next : post)) };
}

export function removePost(year: Year, id: string): Year {
  requireFrozen(year);
  return { ...year, posts: year.posts.filter((post) => post.id !== id) };
}

/** Met un objectif au repos ou le reprend. Ce qui a été monté reste acquis. */
export function setResting(year: Year, goalId: string, resting: boolean): Year {
  requireFrozen(year);
  const others = year.resting.filter((id) => id !== goalId);
  return { ...year, resting: resting ? [...others, goalId] : others };
}

/**
 * Remet une année exportée sur cet appareil. Une année déjà figée ici garde ses posts et retrouve
 * ceux qui lui manquent ; elle refuse une autre année, dont les objectifs seraient différents.
 */
export function restore(stored: Year, exported: Year): Year {
  requireFrozen(exported);
  if (!stored.frozenOn) return exported;
  const identity = ({ year, slogan, goals }: Year) =>
    JSON.stringify([year, slogan, goals.map(({ id, title, lines }) => [id, title, lines])]);
  if (identity(stored) !== identity(exported)) throw new YearError('other-year');
  const known = new Set(stored.posts.map((post) => post.id));
  return {
    ...stored,
    posts: [...stored.posts, ...exported.posts.filter((post) => !known.has(post.id))],
  };
}

/** Vérifie une année lue sur l'appareil ou dans un export. Une donnée inconnue est refusée, jamais corrigée. */
export function parseYear(value: unknown): Year {
  if (!isRecord(value) || value['format'] !== format) throw new YearError('invalid');
  // Une année préparée avant l'arrivée du fil n'a ni posts ni repos.
  const { year, slogan, goals, frozenOn, resting = [], posts = [] } = value;
  const valid =
    Number.isInteger(year) &&
    typeof slogan === 'string' &&
    Array.isArray(goals) &&
    goals.every(isGoal) &&
    (frozenOn === null || isLocalDate(frozenOn)) &&
    isStringList(resting) &&
    Array.isArray(posts) &&
    posts.every(isPost) &&
    new Set(posts.map((post) => post.id)).size === posts.length;
  if (!valid) throw new YearError('invalid');
  return { ...value, resting, posts } as unknown as Year;
}

function requireDraft(year: Year) {
  if (year.frozenOn) throw new YearError('frozen');
}

function requireFrozen(year: Year) {
  if (!year.frozenOn) throw new YearError('not-frozen');
}

function requireValidPost(year: Year, post: Post) {
  const known = year.goals.some((goal) => goal.id === post.goalId);
  if (!known || !isPost(post) || (!post.text.trim() && !post.photoId)) throw new YearError('invalid');
}

function isGoal(value: unknown) {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['title'] === 'string' &&
    isStringList(value['lines'])
  );
}

function isPost(value: unknown): value is Post {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['goalId'] === 'string' &&
    typeof value['kind'] === 'string' &&
    Object.hasOwn(kinds, value['kind']) &&
    isLocalDate(value['date']) &&
    typeof value['text'] === 'string' &&
    (value['photoId'] === null || typeof value['photoId'] === 'string') &&
    typeof value['kept'] === 'boolean'
  );
}

function isStringList(value: unknown) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
