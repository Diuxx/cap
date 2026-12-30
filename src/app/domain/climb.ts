import { daysBetween } from './local-date';
import { kinds, Post } from './year';

/** Repères réels, du plus bas au plus haut. */
export const landmarks = [
  { name: 'Butte Montmartre', altitude: 130 },
  { name: 'Tour Eiffel', altitude: 330 },
  { name: 'Ballon d’Alsace', altitude: 1247 },
  { name: 'Puy de Dôme', altitude: 1465 },
  { name: 'Mont Ventoux', altitude: 1910 },
  { name: 'Canigou', altitude: 2784 },
  { name: 'Mont Blanc', altitude: 4806 },
] as const;

const weeksInYear = 53;
const memoryAge = 90;

export function altitudeOf(posts: readonly Post[]) {
  return posts.reduce((sum, post) => sum + kinds[post.kind].meters, 0);
}

export function lastLandmark(altitude: number) {
  return landmarks.filter((landmark) => landmark.altitude <= altitude).at(-1);
}

export function nextLandmark(altitude: number) {
  return landmarks.find((landmark) => landmark.altitude > altitude);
}

/** Du plus récent au plus ancien. Le même jour, le dernier ajouté vient d'abord. */
export function newestFirst(posts: readonly Post[]) {
  return [...posts].reverse().sort((a, b) => b.date.localeCompare(a.date));
}

/** Une note assez ancienne pour être relue avec plaisir. */
export function findMemory(posts: readonly Post[], today: string) {
  return newestFirst(posts).find((post) => post.text && daysBetween(post.date, today) > memoryAge);
}

/** Part de l'année écoulée, de 0 au 1er janvier à 1 au 31 décembre. */
export function yearShare(date: string, year: number) {
  const [first, last] = [`${year}-01-01`, `${year}-12-31`];
  return Math.min(1, Math.max(0, daysBetween(first, date) / daysBetween(first, last)));
}

/** Mois écoulés, de 0 au 1er janvier à 12 au 31 décembre. Chaque mois compte autant. */
export function monthsInto(date: string, year: number) {
  if (date <= `${year}-01-01`) return 0;
  if (date >= `${year}-12-31`) return 12;
  const [, month, day] = date.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  return month - 1 + (day - 1) / daysInMonth;
}

/** Semaine de l'année, de 0 à 52. Ce qui précède le 1er janvier compte dans la première. */
export function weekOf(date: string, year: number) {
  const week = Math.floor(daysBetween(`${year}-01-01`, date) / 7);
  return Math.min(weeksInYear - 1, Math.max(0, week));
}

export function altitudeByWeek(posts: readonly Post[], year: number) {
  const weeks = Array.from({ length: weeksInYear }, () => 0);
  for (const post of posts) weeks[weekOf(post.date, year)] += kinds[post.kind].meters;
  return weeks;
}
