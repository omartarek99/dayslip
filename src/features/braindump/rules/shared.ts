import { addDays, toISO, weekday, weekStart } from '../../../lib/dates';
import type { ISODate, Minutes, Priority, Recurrence, Weekday } from '../../../types';

export interface ParseContext {
  today: ISODate;
  now: Minutes;
  workDays: Weekday[];
  weekStartsOn: Weekday;
  dateOrder: 'dmy' | 'mdy';
  /** When "after lunch" starts: the end of a lunch block, or 13:30 */
  afterLunch: Minutes;
}

/** What rules have found so far. A field, once set, is never overwritten: the first match wins. */
export interface Draft {
  date?: ISODate;
  time?: Minutes;
  duration?: Minutes;
  priority?: Priority;
  recurrence?: Recurrence;
}

export interface Rule {
  re: RegExp;
  /** Return false to leave the matched text in the title. */
  apply: (m: RegExpExecArray, ctx: ParseContext, d: Draft) => void | false;
}

/** Whole-word match that works for Arabic too (\b only knows Latin letters). */
export const w = (src: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`, 'iu');
/** Arabic words often carry a joined و / ف ("and", "then"): وبكرة */
export const wa = (src: string) => w(`[وف]?(?:${src})`);

export const set = <K extends keyof Draft>(d: Draft, k: K, v: Draft[K]) => {
  if (d[k] === undefined) d[k] = v;
};

/** The soonest given weekday on or after today; strictly after when `strict` ("next friday"). */
export function nextWeekday(today: ISODate, wd: Weekday, strict = false): ISODate {
  let delta = (wd - weekday(today) + 7) % 7;
  if (strict && delta === 0) delta = 7;
  return addDays(today, delta);
}

/** "next week": the first working day of next week */
export function nextWeek(ctx: ParseContext): ISODate {
  let d = addDays(weekStart(ctx.today, ctx.weekStartsOn), 7);
  for (let i = 0; i < 7 && ctx.workDays.length && !ctx.workDays.includes(weekday(d)); i++)
    d = addDays(d, 1);
  return d;
}

/** "weekend": the first day off on or after today */
export function weekend(ctx: ParseContext): ISODate {
  if (ctx.workDays.length >= 7) return nextWeekday(ctx.today, 6);
  let d = ctx.today;
  while (ctx.workDays.includes(weekday(d))) d = addDays(d, 1);
  return d;
}

/** A day and month with an optional year. Without a year, the next time that date comes round. */
export function dayMonth(
  day: number,
  month0: number,
  year: number | undefined,
  today: ISODate,
): ISODate | null {
  if (month0 < 0 || month0 > 11 || day < 1) return null;
  const y = year === undefined ? Number(today.slice(0, 4)) : year < 100 ? 2000 + year : year;
  const date = new Date(y, month0, day, 12);
  if (date.getMonth() !== month0) return null; // 31 February
  const iso = toISO(date);
  if (year === undefined && iso < today) return toISO(new Date(y + 1, month0, day, 12));
  return iso;
}

/** "at 5" with no am/pm: guess the waking-hours reading. ponytail: 1–6 → pm, 7–11 → am. */
export const guessHour = (h: number) => (h >= 1 && h <= 6 ? h + 12 : h);

export const clock = (h: number, m = 0): Minutes | null =>
  h >= 0 && h <= 23 && m >= 0 && m <= 59 ? h * 60 + m : null;

export const numberWords: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};
