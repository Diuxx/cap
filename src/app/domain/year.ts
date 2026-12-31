import { isLocalDate, toLocalDate } from './local-date';

export const limits = {
  slogan: 140,
  title: 70,
  why: 300,
  lines: 1000,
  post: 500,
  /** À partir du 1er février. Avant, elles sont libres. */
  corrections: 3,
} as const;
const format = 1;
/** À partir de novembre, on prépare l'année suivante. */
const firstPlanningMonth = 10;

export interface Goal {
  readonly id: string;
  readonly title: string;
  /** Ce qui rend l'objectif important, ou une chaîne vide. */
  readonly why: string;
  /** Actions pour avancer. Un brouillon garde les lignes vides, le gel les retire. */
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

/** Objectif accompli avant la fin de l'année, avec le jalon posté à cette occasion. */
export interface Completion {
  readonly goalId: string;
  readonly date: string;
  readonly postId: string;
}

/** Le slogan et les objectifs : ce que le gel fixe. */
export interface Plan {
  readonly slogan: string;
  readonly goals: readonly Goal[];
}

/**
 * Nouveau slogan et objectifs reformulés ou ajoutés après le gel. Chaque correction est gardée en
 * entier : deux appareils pourront réunir les leurs, et la plus récente s'applique.
 */
export interface Correction extends Plan {
  readonly id: string;
  /** Instant de la correction, au format ISO. */
  readonly at: string;
}

export interface Year extends Plan {
  readonly format: typeof format;
  readonly year: number;
  /** Date locale du gel, ou null pour un brouillon. Ensuite, seules des corrections sont possibles. */
  readonly frozenOn: string | null;
  /** De la plus ancienne à la plus récente. `slogan` et `goals` restent ceux du gel. */
  readonly corrections: readonly Correction[];
  /** Objectifs au repos : à part, car les objectifs eux-mêmes sont figés. */
  readonly resting: readonly string[];
  /** Objectifs accomplis, à part pour la même raison. Un objectif accompli n'est jamais au repos. */
  readonly done: readonly Completion[];
  readonly posts: readonly Post[];
}

type YearErrorCode =
  | 'frozen'
  | 'not-frozen'
  | 'incomplete'
  | 'changed-elsewhere'
  | 'missing'
  | 'no-corrections'
  | 'other-year'
  | 'invalid';

export class YearError extends Error {
  constructor(readonly code: YearErrorCode) {
    super(code);
  }
}

export function emptyYear(year: number): Year {
  return {
    format,
    year,
    slogan: '',
    goals: [],
    frozenOn: null,
    corrections: [],
    resting: [],
    done: [],
    posts: [],
  };
}

export function planningYear(today: Date) {
  return today.getFullYear() + (today.getMonth() >= firstPlanningMonth ? 1 : 0);
}

export function setSlogan(year: Year, slogan: string): Year {
  requireDraft(year);
  return { ...year, slogan: toSingleLine(slogan) };
}

/** Un slogan tient sur une ligne, même collé depuis un texte qui en a plusieurs. */
export function toSingleLine(slogan: string) {
  return slogan.replace(/\s*\n\s*/g, ' ');
}

/** L'identifiant vient de l'appelant : rejouer le même changement donne le même résultat. */
export function addGoal(year: Year, id: string): Year {
  requireDraft(year);
  return { ...year, goals: [...year.goals, emptyGoal(id)] };
}

export function emptyGoal(id: string): Goal {
  return { id, title: '', why: '', lines: [] };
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
export function tidy<T extends Plan>(plan: T): T {
  const goals = plan.goals
    .map((goal) => ({
      id: goal.id,
      title: goal.title.trim(),
      why: goal.why.trim(),
      lines: goal.lines.map((line) => line.trim()).filter(Boolean),
    }))
    .filter((goal) => goal.title);
  return { ...plan, slogan: plan.slogan.trim(), goals };
}

/** Vrai pour un brouillon où rien n'est écrit : le remplacer ne perd rien. */
export function isBlank({ slogan, goals }: Year) {
  return (
    !slogan.trim() && goals.every(({ title, why, lines }) => !(title + why + lines.join('')).trim())
  );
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

/**
 * Le slogan et les objectifs en vigueur, corrections comprises. Un objectif ajouté sur un appareil
 * pendant qu'un autre corrigeait manque à la correction la plus récente : il reste, à la suite.
 */
export function planOf(year: Year): Plan {
  const { slogan, goals } = year.corrections.at(-1) ?? year;
  const known = new Map(goals.map((goal) => [goal.id, goal]));
  for (const correction of year.corrections.slice().reverse()) {
    for (const goal of correction.goals) if (!known.has(goal.id)) known.set(goal.id, goal);
  }
  return { slogan, goals: [...known.values()] };
}

/** Jusqu'au 31 janvier, on peut corriger librement : le temps d'essayer ses objectifs. */
export function isCorrectionFree(year: Year, date: string) {
  return date < `${year.year}-02-01`;
}

/** Corrections restantes pour l'année. Celles d'avant le 1er février ne comptent pas. */
export function correctionsLeft(year: Year) {
  const counted = year.corrections.filter((correction) => !isFree(year, correction));
  // Deux appareils hors ligne peuvent dépasser la limite ensemble : il n'en reste alors aucune.
  return Math.max(0, limits.corrections - counted.length);
}

export function isSamePlan(a: Plan, b: Plan) {
  const text = ({ slogan, goals }: Plan) =>
    JSON.stringify([slogan, goals.map(({ id, title, why, lines }) => [id, title, why, lines])]);
  return text(tidy(a)) === text(tidy(b));
}

/**
 * Corrige le slogan ou les textes des objectifs, ou ajoute des objectifs à la suite, à partir de
 * `previous`, le plan vu à l'écran. Aucun objectif figé ne part, car des posts leur sont liés.
 */
export function correct(year: Year, previous: Plan, correction: Correction): Year {
  requireFrozen(year);
  const current = planOf(year);
  if (!isSamePlan(current, previous)) throw new YearError('changed-elsewhere');
  if (!isFree(year, correction) && !correctionsLeft(year)) throw new YearError('no-corrections');
  const next = tidy(correction);
  const ids = next.goals.map((goal) => goal.id);
  const kept = current.goals.every((goal, index) => goal.id === ids[index]);
  if (!next.slogan || !kept || new Set(ids).size !== ids.length) throw new YearError('incomplete');
  // Ne rien changer ne doit pas coûter une correction.
  return isSamePlan(current, next) ? year : { ...year, corrections: [...year.corrections, next] };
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

/** Objectifs en cours : ni accomplis, ni au repos. */
export function activeGoals(year: Year) {
  const isDone = (id: string) => year.done.some(({ goalId }) => goalId === id);
  return planOf(year).goals.filter(({ id }) => !year.resting.includes(id) && !isDone(id));
}

/** Marque l'objectif du post comme accompli et ajoute ce post, le jalon final. */
export function complete(year: Year, post: Post): Year {
  const { goalId, date, id: postId } = post;
  // Déjà accompli dans un autre onglet : un second jalon compterait deux fois.
  if (year.done.some((completion) => completion.goalId === goalId)) return year;
  return {
    ...addPost(year, post),
    resting: year.resting.filter((id) => id !== goalId),
    done: [...year.done, { goalId, date, postId }],
  };
}

/** Annule un objectif accompli. Le jalon final part avec. */
export function reopen(year: Year, goalId: string): Year {
  requireFrozen(year);
  const completion = year.done.find((item) => item.goalId === goalId);
  if (!completion) return year;
  return {
    ...removePost(year, completion.postId),
    done: year.done.filter((item) => item !== completion),
  };
}

/** Met un objectif au repos ou le reprend. Ce qui a été monté reste acquis. */
export function setResting(year: Year, goalId: string, resting: boolean): Year {
  requireFrozen(year);
  if (year.done.some((completion) => completion.goalId === goalId)) return year;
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
  if (stored.year !== exported.year || !isSamePlan(stored, exported)) throw new YearError('other-year');
  const isDone = (id: string) => stored.done.some(({ goalId }) => goalId === id);
  const done = [...stored.done, ...exported.done.filter(({ goalId }) => !isDone(goalId))];
  // Accompli des deux côtés : le jalon final de cet appareil suffit.
  const extra = exported.done.filter(({ goalId }) => isDone(goalId)).map(({ postId }) => postId);
  const known = new Set([...stored.posts.map((post) => post.id), ...extra]);
  const corrections = [...stored.corrections, ...exported.corrections]
    .filter(({ id }, index, all) => all.findIndex((other) => other.id === id) === index)
    .sort((a, b) => a.at.localeCompare(b.at));
  return {
    ...stored,
    corrections,
    resting: stored.resting.filter((id) => !done.some(({ goalId }) => goalId === id)),
    done,
    posts: [...stored.posts, ...exported.posts.filter((post) => !known.has(post.id))],
  };
}

/** Vérifie une année lue sur l'appareil ou dans un export. Une donnée inconnue est refusée, jamais corrigée. */
export function parseYear(value: unknown): Year {
  if (!isRecord(value) || value['format'] !== format) throw new YearError('invalid');
  // Une année préparée avant l'arrivée du fil n'a ni posts, ni repos, ni corrections, ni objectifs accomplis.
  const { year, slogan, goals, frozenOn } = value;
  const { corrections = [], resting = [], done = [], posts = [] } = value;
  const valid =
    Number.isInteger(year) &&
    typeof slogan === 'string' &&
    Array.isArray(goals) &&
    goals.every(isGoal) &&
    (frozenOn === null || isLocalDate(frozenOn)) &&
    Array.isArray(corrections) &&
    corrections.every(isCorrection) &&
    isStringList(resting) &&
    Array.isArray(done) &&
    done.every(isCompletion) &&
    new Set(done.map(({ goalId }) => goalId)).size === done.length &&
    Array.isArray(posts) &&
    posts.every(isPost) &&
    new Set(posts.map((post) => post.id)).size === posts.length;
  if (!valid) throw new YearError('invalid');
  return {
    ...value,
    goals: goals.map(withWhy),
    corrections: corrections.map((correction) => ({
      ...correction,
      goals: correction.goals.map(withWhy),
    })),
    resting,
    done,
    posts,
  } as unknown as Year;
}

function isFree(year: Year, { at }: Correction) {
  return isCorrectionFree(year, toLocalDate(new Date(at)));
}

function requireDraft(year: Year) {
  if (year.frozenOn) throw new YearError('frozen');
}

function requireFrozen(year: Year) {
  if (!year.frozenOn) throw new YearError('not-frozen');
}

function requireValidPost(year: Year, post: Post) {
  const known = planOf(year).goals.some((goal) => goal.id === post.goalId);
  if (!known || !isPost(post) || (!post.text.trim() && !post.photoId)) throw new YearError('invalid');
}

/** Les objectifs écrits avant l'arrivée du « pourquoi » n'en ont pas. */
function withWhy(goal: Goal): Goal {
  return { ...goal, why: goal.why ?? '' };
}

function isGoal(value: unknown) {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['title'] === 'string' &&
    (value['why'] === undefined || typeof value['why'] === 'string') &&
    isStringList(value['lines'])
  );
}

function isCorrection(value: unknown) {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['at'] === 'string' &&
    !Number.isNaN(Date.parse(value['at'])) &&
    typeof value['slogan'] === 'string' &&
    Array.isArray(value['goals']) &&
    value['goals'].every(isGoal)
  );
}

function isCompletion(value: unknown): value is Completion {
  return (
    isRecord(value) &&
    typeof value['goalId'] === 'string' &&
    isLocalDate(value['date']) &&
    typeof value['postId'] === 'string'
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
