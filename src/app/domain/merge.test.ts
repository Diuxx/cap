import { describe, expect, it } from 'vitest';
import { isSameYear, mergeYears } from './merge';
import {
  addPost,
  changePost,
  complete,
  emptyYear,
  Post,
  removePost,
  reopen,
  setResting,
  setSlogan,
  Year,
} from './year';

const goal = (id: string) => ({ id, title: `Objectif ${id}`, why: '', lines: [] });
const frozen: Year = {
  ...emptyYear(2027),
  slogan: 'Oser',
  goals: [goal('a'), goal('b')],
  frozenOn: '2026-12-31',
};
const post = (id: string, changes: Partial<Post> = {}): Post => ({
  ...{ id, goalId: 'a', kind: 'step', date: '2027-02-07', text: id, photoId: null, kept: false },
  ...changes,
});
const ids = (year: Year) => year.posts.map(({ id }) => id).sort();

describe('réunion de deux appareils', () => {
  const base = addPost(addPost(frozen, post('1')), post('2'));

  it('garde les ajouts, les changements et les suppressions des deux côtés', () => {
    const local = removePost(addPost(base, post('3')), '1');
    const remote = changePost(addPost(base, post('4')), '2', { text: 'modifié' });
    const merged = mergeYears(base, local, remote);
    expect(ids(merged)).toEqual(['2', '3', '4']);
    expect(merged.posts.find(({ id }) => id === '2')?.text).toBe('modifié');
    // L'autre appareil n'a ensuite plus rien à réunir.
    expect(isSameYear(mergeYears(remote, remote, merged), merged)).toBe(true);
  });

  it('garde un post retiré d’un côté et modifié de l’autre', () => {
    const changed = changePost(base, '1', { text: 'modifié' });
    const removed = removePost(base, '1');
    expect(ids(mergeYears(base, changed, removed))).toEqual(['1', '2']);
    expect(ids(mergeYears(base, removed, changed))).toEqual(['1', '2']);
  });

  it('réunit les champs d’un même post, celui de l’appareil l’emporte', () => {
    const local = changePost(base, '1', { text: 'ici', kept: true });
    const remote = changePost(base, '1', { text: 'ailleurs', kind: 'milestone' });
    expect(mergeYears(base, local, remote).posts[0]).toEqual(
      post('1', { text: 'ici', kept: true, kind: 'milestone' }),
    );
  });

  it('ne retire rien à la première synchronisation', () => {
    const local = addPost(frozen, post('1'));
    const remote = addPost(frozen, post('2'));
    expect(ids(mergeYears(null, local, remote))).toEqual(['1', '2']);
  });

  it('garde un seul jalon final et suit une réouverture', () => {
    const local = complete(base, post('fin-1', { kind: 'milestone' }));
    const remote = complete(base, post('fin-2', { kind: 'milestone' }));
    const merged = mergeYears(base, local, remote);
    expect(ids(merged)).toEqual(['1', '2', 'fin-1']);
    expect(merged.done).toEqual(local.done);
    const reopened = mergeYears(merged, reopen(merged, 'a'), addPost(merged, post('3')));
    expect(ids(reopened)).toEqual(['1', '2', '3']);
    expect(reopened.done).toEqual([]);
  });

  it('réunit le repos et les corrections', () => {
    const correction = (id: string, at: string) => ({ id, at, slogan: id, goals: frozen.goals });
    const resting = setResting(base, 'a', true);
    const local = {
      ...setResting(resting, 'a', false),
      corrections: [correction('tard', '2027-03-01T10:00:00Z')],
    };
    const remote = {
      ...setResting(resting, 'b', true),
      corrections: [correction('tôt', '2027-02-01T10:00:00Z')],
    };
    const merged = mergeYears(resting, local, remote);
    expect(merged.resting).toEqual(['b']);
    expect(merged.corrections.map(({ id }) => id)).toEqual(['tôt', 'tard']);
  });

  it('remplace un brouillon vide, jamais un brouillon commencé ni une autre année', () => {
    expect(mergeYears(null, emptyYear(2027), base)).toBe(base);
    expect(() => mergeYears(null, setSlogan(emptyYear(2027), 'Essai'), base)).toThrow('other-year');
    expect(() => mergeYears(null, { ...frozen, slogan: 'Autre' }, base)).toThrow('other-year');
  });
});
