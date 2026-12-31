import { Completion, isBlank, isSamePlan, Post, Year, YearError } from './year';

/**
 * Réunit l'année de cet appareil et celle de Drive. `base` est leur dernière version commune : elle dit
 * ce que chaque côté a ajouté, changé ou retiré depuis. Sans elle, tout ce qui existe est gardé.
 * Un post retiré d'un côté et modifié de l'autre reste. Si les deux côtés ont changé le même champ,
 * celui de cet appareil l'emporte.
 */
export function mergeYears(base: Year | null, local: Year, remote: Year): Year {
  if (!local.frozenOn && isBlank(local)) return remote;
  // Deux années figées séparément n'ont pas les mêmes objectifs : seul l'utilisateur peut choisir.
  if (!local.frozenOn || !isSamePlan(local, remote)) throw new YearError('other-year');

  const byGoal = ({ goalId }: Completion) => goalId;
  const done = mergeItems(base?.done, local.done, remote.done, byGoal, (_base, mine) => mine);
  // Accompli des deux côtés : un seul jalon final reste.
  const known = new Set(base?.posts.map(({ id }) => id));
  const doubles = new Set(
    remote.done
      .filter(({ goalId, postId }) =>
        done.some((item) => item.goalId === goalId && item.postId !== postId),
      )
      .map(({ postId }) => postId)
      .filter((id) => !known.has(id)),
  );
  const posts = mergeItems(base?.posts, local.posts, remote.posts, ({ id }) => id, mergePosts);
  const resting = mergeItems(
    base?.resting,
    local.resting,
    remote.resting,
    String,
    (_base, mine) => mine,
  );
  return {
    ...remote,
    // Une correction ne s'efface jamais ; la plus récente s'applique.
    corrections: mergeItems(
      [],
      local.corrections,
      remote.corrections,
      ({ id }) => id,
      (_, mine) => mine,
    )
      .slice()
      .sort((a, b) => a.at.localeCompare(b.at)),
    resting: resting.filter((id) => !done.some(({ goalId }) => goalId === id)),
    done,
    posts: posts.filter(({ id }) => !doubles.has(id)),
  };
}

/** Compare deux années sans tenir compte de l'ordre des champs. */
export function isSameYear(a: Year | null, b: Year | null) {
  return isSame(a, b);
}

export function photoIdsOf(year: Year): string[] {
  return year.posts.flatMap(({ photoId }) => photoId ?? []);
}

export function mergeItems<T>(
  base: readonly T[] = [],
  local: readonly T[],
  remote: readonly T[],
  keyOf: (item: T) => string,
  resolve: (base: T | undefined, local: T, remote: T) => T,
): T[] {
  const index = (items: readonly T[]) => new Map(items.map((item) => [keyOf(item), item]));
  const [before, mine, theirs] = [index(base), index(local), index(remote)];
  return [...new Set([...theirs.keys(), ...mine.keys()])].flatMap((key) => {
    const [old, here, there] = [before.get(key), mine.get(key), theirs.get(key)];
    if (isSame(here, old)) return there ?? [];
    if (isSame(there, old)) return here ?? [];
    return here && there ? resolve(old, here, there) : (here ?? there ?? []);
  });
}

function mergePosts(base: Post | undefined, local: Post, remote: Post): Post {
  const fields = Object.keys(local) as (keyof Post)[];
  const changed = fields.filter((field) => !base || local[field] !== base[field]);
  return { ...remote, ...Object.fromEntries(changed.map((field) => [field, local[field]])) };
}

function isSame(a: unknown, b: unknown) {
  return serialize(a) === serialize(b);
}

/** JSON dont les champs sont triés. */
function serialize(value: unknown) {
  return JSON.stringify(value, (_key, item) =>
    typeof item === 'object' && item !== null && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item,
  );
}
