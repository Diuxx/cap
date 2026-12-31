import { describe, expect, it } from 'vitest';
import { formatLocalDate, formatRecentDate, isLocalDate, toLocalDate } from './local-date';
import {
  activeGoals,
  addGoal,
  addPost,
  changeGoal,
  changePost,
  complete,
  correct,
  correctionsLeft,
  emptyYear,
  freeze,
  isReady,
  parseYear,
  planningYear,
  planOf,
  Post,
  postDates,
  removeGoal,
  removePost,
  reopen,
  restore,
  setResting,
  setSlogan,
  Year,
} from './year';

function draft(): Year {
  let year = setSlogan(emptyYear(2027), ' Oser commencer petit ');
  year = addGoal(addGoal(year, 'a'), 'b');
  return changeGoal(year, 'a', {
    title: ' Courir ',
    why: ' Respirer ',
    lines: ['Deux fois par semaine ', '', ' '],
  });
}

describe('année', () => {
  it('se prépare dès novembre pour l’année suivante', () => {
    expect(planningYear(new Date(2026, 9, 31))).toBe(2026);
    expect(planningYear(new Date(2026, 10, 1))).toBe(2027);
    expect(planningYear(new Date(2027, 0, 1))).toBe(2027);
  });

  it('est prête avec un slogan et un objectif nommé', () => {
    expect(isReady(emptyYear(2027))).toBe(false);
    expect(isReady(setSlogan(draft(), '  '))).toBe(false);
    expect(isReady(removeGoal(draft(), 'a'))).toBe(false);
    expect(isReady(draft())).toBe(true);
  });

  it('garde le slogan sur une ligne', () => {
    expect(setSlogan(draft(), 'Oser\ncommencer').slogan).toBe('Oser commencer');
  });

  it('est nettoyée puis figée', () => {
    expect(freeze(draft(), draft(), '2026-12-31')).toEqual({
      format: 1,
      year: 2027,
      slogan: 'Oser commencer petit',
      goals: [{ id: 'a', title: 'Courir', why: 'Respirer', lines: ['Deux fois par semaine'] }],
      frozenOn: '2026-12-31',
      corrections: [],
      resting: [],
      done: [],
      posts: [],
    });
  });

  it('ouvre une année écrite avant l’arrivée du « pourquoi »', () => {
    const old = { id: 'a', title: 'Courir', lines: [] };
    const frozen = { ...emptyYear(2027), slogan: 'Oser', goals: [old], frozenOn: '2026-12-31' };
    const older = {
      ...frozen,
      corrections: [{ id: '1', at: '2027-02-01T10:00:00Z', slogan: 'Oser', goals: [old] }],
    };
    const year = parseYear(older);
    expect(year.goals[0]?.why).toBe('');
    expect(planOf(year).goals[0]?.why).toBe('');
    // Ajouter un « pourquoi » est une correction comme une autre.
    const plan = planOf(year);
    const goals = plan.goals.map((goal) => ({ ...goal, why: 'Respirer' }));
    const next = correct(year, plan, { id: '2', at: '2027-03-01T10:00:00Z', slogan: 'Oser', goals });
    expect(planOf(next).goals[0]?.why).toBe('Respirer');
    expect(correctionsLeft(next)).toBe(1);
    expect(() => parseYear({ ...older, goals: [{ ...old, why: 3 }] })).toThrow('invalid');
  });

  it('refuse tout changement après le gel', () => {
    const year = freeze(draft(), draft(), '2026-12-31');
    expect(() => setSlogan(year, 'Autre')).toThrow('frozen');
    expect(() => addGoal(year, 'c')).toThrow('frozen');
    expect(() => changeGoal(year, 'a', { title: 'Autre' })).toThrow('frozen');
    expect(() => removeGoal(year, 'a')).toThrow('frozen');
    expect(() => freeze(year, year, '2027-01-01')).toThrow('frozen');
  });

  it('refuse de figer une année incomplète ou différente de celle relue', () => {
    expect(() => freeze(emptyYear(2027), emptyYear(2027), '2027-01-01')).toThrow('incomplete');
    expect(() => freeze(setSlogan(draft(), 'Autre'), draft(), '2027-01-01')).toThrow(
      'changed-elsewhere',
    );
  });

  it('refuse une donnée illisible ou d’un format plus récent', () => {
    expect(parseYear(structuredClone(draft()))).toEqual(draft());
    const invalid = [null, 'texte', {}, { ...draft(), format: 2 }, { ...draft(), goals: [{ id: 'a' }] }];
    for (const value of [...invalid, { ...draft(), frozenOn: 'hier' }]) {
      expect(() => parseYear(value)).toThrow('invalid');
    }
  });
});

describe('fil', () => {
  const frozen = freeze(draft(), draft(), '2026-12-31');
  const post = (id: string, changes: Partial<Post> = {}): Post => ({
    ...{ id, goalId: 'a', kind: 'step', date: '2027-02-07', text: '5 km', photoId: null, kept: false },
    ...changes,
  });

  it('ajoute, change et retire un post', () => {
    let year = addPost(addPost(frozen, post('1')), post('2'));
    year = changePost(year, '1', { text: '6 km', kept: true });
    expect(year.posts[0]).toEqual(post('1', { text: '6 km', kept: true }));
    const removed = removePost(year, '1');
    expect(removed.posts.map(({ id }) => id)).toEqual(['2']);
    expect(addPost(removed, year.posts[0], 0)).toEqual(year);
  });

  it('refuse un post vide, orphelin, en double ou avant le gel', () => {
    expect(() => addPost(frozen, post('1', { text: ' ' }))).toThrow('invalid');
    expect(() => addPost(frozen, post('1', { goalId: 'z' }))).toThrow('invalid');
    expect(() => addPost(frozen, post('1', { date: '2027-02-30' }))).toThrow('invalid');
    expect(() => addPost(addPost(frozen, post('1')), post('1'))).toThrow('invalid');
    expect(() => addPost(draft(), post('1'))).toThrow('not-frozen');
    expect(() => changePost(frozen, '1', { text: 'x' })).toThrow('missing');
    expect(addPost(frozen, post('1', { text: '', photoId: 'p' })).posts).toHaveLength(1);
  });

  it('met un objectif au repos sans toucher aux objectifs figés', () => {
    const resting = setResting(setResting(frozen, 'a', true), 'a', true);
    expect(resting.resting).toEqual(['a']);
    expect(resting.goals).toEqual(frozen.goals);
    expect(setResting(resting, 'a', false).resting).toEqual([]);
  });

  it('accomplit un objectif puis le rouvre', () => {
    const last = post('fin', { kind: 'milestone' });
    const done = complete(setResting(frozen, 'a', true), last);
    expect(done.done).toEqual([{ goalId: 'a', date: last.date, postId: 'fin' }]);
    expect(done.resting).toEqual([]);
    expect(done.posts).toEqual([last]);
    expect(activeGoals(frozen).map(({ id }) => id)).toEqual(['a']);
    expect(activeGoals(done)).toEqual([]);
    expect(complete(done, post('encore'))).toBe(done);
    expect(setResting(done, 'a', true)).toBe(done);
    expect(correctionsLeft(done)).toBe(3);
    expect(reopen(done, 'a')).toEqual(frozen);
    // Le jalon final a pu être supprimé du fil.
    expect(reopen(removePost(done, 'fin'), 'a')).toEqual(frozen);
    expect(() => complete(draft(), last)).toThrow('not-frozen');
  });

  it('garde un seul jalon final après un import', () => {
    const here = complete(frozen, post('ici'));
    const there = complete(frozen, post('ailleurs'));
    expect(restore(here, there)).toEqual(here);
    expect(restore(setResting(frozen, 'a', true), there)).toEqual(there);
    expect(parseYear(structuredClone(here))).toEqual(here);
    const twice = [...here.done, ...here.done];
    expect(() => parseYear({ ...here, done: twice })).toThrow('invalid');
    expect(() => parseYear({ ...here, done: [{ goalId: 'a' }] })).toThrow('invalid');
  });

  it('borne la date d’un post', () => {
    expect(postDates(frozen, '2026-12-31')).toEqual({ min: '2026-12-31', max: '2026-12-31' });
    expect(postDates(frozen, '2027-06-18')).toEqual({ min: '2026-12-31', max: '2027-06-18' });
    expect(postDates(frozen, '2028-01-05').max).toBe('2027-12-31');
    expect(postDates({ ...frozen, frozenOn: '2027-03-01' }, '2027-06-18').min).toBe('2027-01-01');
  });

  it('restaure un export sans perdre les posts de l’appareil', () => {
    const exported = addPost(addPost(frozen, post('1')), post('2'));
    expect(restore(emptyYear(2027), exported)).toEqual(exported);
    const stored = addPost(addPost(frozen, post('2', { text: 'plus récent' })), post('3'));
    const restored = restore(stored, exported);
    expect(restored.posts.map(({ id }) => id)).toEqual(['2', '3', '1']);
    expect(restored.posts[0].text).toBe('plus récent');
    expect(() => restore({ ...stored, slogan: 'Autre' }, exported)).toThrow('other-year');
    expect(() => restore(stored, draft())).toThrow('not-frozen');
  });

  it('vérifie les posts lus et accepte une année d’avant le fil', () => {
    const year = addPost(frozen, post('1'));
    expect(parseYear(structuredClone(year))).toEqual(year);
    const { posts, resting, done, corrections, ...older } = frozen;
    expect(parseYear(older)).toEqual(frozen);
    for (const invalid of [{ kind: 'toString' }, { date: '2027-13-01' }, { photoId: 3 }]) {
      expect(() => parseYear({ ...year, posts: [{ ...post('1'), ...invalid }] })).toThrow('invalid');
    }
    expect(() => parseYear({ ...year, posts: [post('1'), post('1')] })).toThrow('invalid');
  });
});

describe('corrections', () => {
  const frozen = freeze(draft(), draft(), '2026-12-31');
  const correction = (id: string, slogan: string) => {
    return { id, at: `2027-0${Number(id) + 1}-02T10:00:00.000Z`, slogan, goals: frozen.goals };
  };
  const apply = (year: Year, id: string, slogan: string) =>
    correct(year, planOf(year), correction(id, slogan));

  it('en permet trois, puis plus aucune', () => {
    let year = frozen;
    for (const id of ['1', '2', '3']) year = apply(year, id, `Slogan ${id} `);
    expect(planOf(year).slogan).toBe('Slogan 3');
    expect(year.slogan).toBe(frozen.slogan);
    expect(correctionsLeft(year)).toBe(0);
    expect(() => apply(year, '4', 'Slogan 4')).toThrow('no-corrections');
  });

  it('ne compte pas celles d’avant le 1er février, à l’heure de l’appareil', () => {
    const at = (year: Year, date: Date, slogan: string) =>
      correct(year, planOf(year), {
        ...{ id: slogan, at: date.toISOString(), slogan, goals: frozen.goals },
      });
    let year = frozen;
    for (let i = 0; i < 5; i++) year = at(year, new Date(2027, 0, 31, 23, 50 + i), `Libre ${i}`);
    expect(correctionsLeft(year)).toBe(3);
    for (let i = 0; i < 3; i++) year = at(year, new Date(2027, 1, 1, 0, i), `Compté ${i}`);
    expect(correctionsLeft(year)).toBe(0);
    expect(() => at(year, new Date(2027, 1, 2), 'Trop')).toThrow('no-corrections');
  });

  it('ne compte pas une correction sans changement', () => {
    expect(apply(frozen, '1', ` ${frozen.slogan} `)).toBe(frozen);
  });

  it('refuse un brouillon, un texte vide, d’autres objectifs ou un plan périmé', () => {
    const year = apply(frozen, '1', 'Nouveau');
    expect(() => apply(draft(), '1', 'x')).toThrow('not-frozen');
    expect(() => apply(frozen, '1', ' ')).toThrow('incomplete');
    for (const goals of [[], [{ ...frozen.goals[0], title: ' ' }], [{ ...frozen.goals[0], id: 'z' }]]) {
      const changed = { ...correction('1', 'x'), goals };
      expect(() => correct(frozen, planOf(frozen), changed)).toThrow('incomplete');
    }
    expect(() => correct(year, planOf(frozen), correction('2', 'x'))).toThrow('changed-elsewhere');
  });

  it('ajoute un objectif, au prix d’une correction', () => {
    const added = { id: 'b', title: ' Lire ', why: '', lines: [''] };
    const plan = { ...correction('1', frozen.slogan), goals: [...frozen.goals, added] };
    const year = correct(frozen, planOf(frozen), plan);
    expect(planOf(year).goals.at(-1)).toEqual({ id: 'b', title: 'Lire', why: '', lines: [] });
    expect(correctionsLeft(year)).toBe(2);
    const post = { id: '1', goalId: 'b', kind: 'step', date: '2027-02-07', text: 'x' } as const;
    expect(addPost(year, { ...post, photoId: null, kept: false }).posts).toHaveLength(1);
    expect(parseYear(structuredClone(year))).toEqual(year);
    // Le même objectif deux fois, ou un objectif figé retiré.
    for (const goals of [[...frozen.goals, added, added], [added]]) {
      expect(() => correct(frozen, planOf(frozen), { ...plan, goals })).toThrow('incomplete');
    }
  });

  it('garde un objectif ajouté pendant qu’un autre appareil corrigeait', () => {
    const goals = [...frozen.goals, { id: 'b', title: 'Lire', why: '', lines: [] }];
    const first = correct(frozen, planOf(frozen), { ...correction('1', 'Janvier'), goals });
    const merged = restore(apply(frozen, '2', 'Février'), first);
    expect(planOf(merged)).toEqual({ slogan: 'Février', goals });
  });

  it('réunit les corrections de deux copies, la plus récente gagne', () => {
    const [first, second] = [apply(frozen, '1', 'Janvier'), apply(frozen, '2', 'Février')];
    expect(planOf(restore(first, second)).slogan).toBe('Février');
    expect(planOf(restore(second, first)).slogan).toBe('Février');
    expect(correctionsLeft(restore(first, second))).toBe(1);
    expect(restore(first, first)).toEqual(first);
    expect(parseYear(structuredClone(first))).toEqual(first);
    expect(() => parseYear({ ...first, corrections: [{ id: '1' }] })).toThrow('invalid');
  });
});

describe('date locale', () => {
  it('reconnaît un vrai jour et le dit simplement', () => {
    expect(isLocalDate('2028-02-29')).toBe(true);
    expect(isLocalDate('2027-02-29')).toBe(false);
    expect(formatRecentDate('2027-06-18', '2027-06-18')).toBe('aujourd’hui');
    expect(formatRecentDate('2027-06-17', '2027-06-18')).toBe('hier');
    expect(formatRecentDate('2027-06-13', '2027-06-18')).toBe('il y a 5 jours');
    expect(formatRecentDate('2027-02-01', '2027-06-18')).toBe('le 1er février');
    expect(formatRecentDate('2026-12-30', '2027-06-18')).toBe('le 30 décembre 2026');
  });

  it('garde le jour du calendrier', () => {
    expect(toLocalDate(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01');
    expect(formatLocalDate('2027-01-01')).toBe('1er janvier 2027');
    expect(formatLocalDate('2026-12-31')).toBe('31 décembre 2026');
  });
});
