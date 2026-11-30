import {
  addDays as dfAddDays,
  addMonths,
  differenceInCalendarDays,
  format,
  getDay,
  startOfWeek,
} from 'date-fns';
import type { ISODate, Minutes, Recurrence, Weekday } from '../types';

// Dates are handled at local noon so a DST shift at midnight can never move a day.
export const toDate = (d: ISODate) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day, 12);
};
export const toISO = (d: Date): ISODate => format(d, 'yyyy-MM-dd');
export const addDays = (d: ISODate, n: number) => toISO(dfAddDays(toDate(d), n));
export const weekday = (d: ISODate) => getDay(toDate(d)) as Weekday;
export const daysBetween = (from: ISODate, to: ISODate) =>
  differenceInCalendarDays(toDate(to), toDate(from));
export const weekStart = (d: ISODate, weekStartsOn: Weekday) =>
  toISO(startOfWeek(toDate(d), { weekStartsOn }));

/** Today and the minute now in a time zone. Intl does the DST and travel maths. */
export function nowIn(timeZone?: string | null): { today: ISODate; now: Minutes } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone ?? undefined,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  return {
    today: `${get('year')}-${get('month')}-${get('day')}`,
    now: (Number(get('hour')) % 24) * 60 + Number(get('minute')),
  };
}

/** The next working day after `from` (or `from` itself when `orSame`). */
export function nextWorkDay(from: ISODate, workDays: Weekday[], orSame = false): ISODate {
  let d = orSame ? from : addDays(from, 1);
  if (!workDays.length) return d;
  while (!workDays.includes(weekday(d))) d = addDays(d, 1);
  return d;
}

export function nextOccurrence(from: ISODate, rule: Recurrence, workDays: Weekday[]): ISODate {
  if (rule === 'daily') return addDays(from, 1);
  if (rule === 'workdays') return nextWorkDay(from, workDays);
  if (rule === 'weekly') return addDays(from, 7);
  return toISO(addMonths(toDate(from), 1));
}

// ---- Formatting. Everything goes through Intl so digits, order and 12/24h follow the locale. ----

export const fmtDate = (
  d: ISODate,
  locale: string,
  opts: Intl.DateTimeFormatOptions,
  calendar?: string | null,
) =>
  new Intl.DateTimeFormat(locale, {
    ...opts,
    timeZone: 'UTC',
    calendar: calendar ?? undefined,
  }).format(new Date(`${d}T12:00:00Z`));

export const fmtTime = (m: Minutes, locale: string, hour12: boolean | null) =>
  new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    ...(hour12 === null ? {} : { hour12 }),
  }).format(Date.UTC(2000, 0, 1, 0, m));

export function fmtDuration(min: Minutes, locale: string, style: 'narrow' | 'long' = 'narrow') {
  const unit = (v: number, u: string) =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: u, unitDisplay: style }).format(v);
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  const parts = [h ? unit(h, 'hour') : '', m || !h ? unit(m, 'minute') : ''].filter(Boolean);
  return new Intl.ListFormat(locale, { type: 'unit', style }).format(parts);
}

export const fmtNumber = (n: number, locale: string) => new Intl.NumberFormat(locale).format(n);

/** First day of the week for a locale, where the browser knows it. */
export function localeWeekStart(locale: string): Weekday {
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const first = (l.getWeekInfo?.() ?? l.weekInfo)?.firstDay;
    if (first) return (first % 7) as Weekday;
  } catch {
    /* older engines: fall through */
  }
  return 1;
}

/** Does this locale write day before month (25/12) or month first (12/25)? */
export function localeDateOrder(locale: string): 'dmy' | 'mdy' {
  const parts = new Intl.DateTimeFormat(locale).formatToParts(new Date(2000, 11, 31));
  const order = parts.filter((p) => p.type === 'day' || p.type === 'month').map((p) => p.type);
  return order[0] === 'month' ? 'mdy' : 'dmy';
}

export const hhmm = (m: Minutes) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fromHHMM = (s: string): Minutes | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
