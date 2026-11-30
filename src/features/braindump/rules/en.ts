import { addDays } from '../../../lib/dates';
import type { Weekday } from '../../../types';
import {
  clock,
  dayMonth,
  guessHour,
  nextWeek,
  nextWeekday,
  numberWords,
  set,
  w,
  weekend,
  type Draft,
  type Rule,
} from './shared';

const DAYS: Record<string, Weekday> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  mon: 1,
  tue: 2,
  tues: 2,
  thu: 4,
  thur: 4,
  thurs: 4,
  fri: 5,
};
// "sun cream", "we sat down": these only count after on / this / next / by
const RISKY: Record<string, Weekday> = { sun: 0, wed: 3, sat: 6 };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH =
  '(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\\.?';
const alt = (o: object) =>
  Object.keys(o)
    .sort((a, b) => b.length - a.length)
    .join('|');
const month = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());
const num = (s: string) => numberWords[s.toLowerCase()] ?? Number(s);
const at = (d: Draft, h: number, m = 0) => {
  const t = clock(h, m);
  if (t === null) return false;
  set(d, 'time', t);
};
const PARTS: Record<string, number> = { morning: 540, afternoon: 840, evening: 1080 };

export const en: Rule[] = [
  // Repeats
  {
    re: w('every\\s+(?:week\\s*day|work\\s*day)s?|on\\s+weekdays|weekdays|workdays'),
    apply: (_, __, d) => set(d, 'recurrence', 'workdays'),
  },
  {
    re: w(`every\\s+(${alt(DAYS)}|sun|wed|sat)`),
    apply: (m, ctx, d) => {
      set(d, 'recurrence', 'weekly');
      set(d, 'date', nextWeekday(ctx.today, { ...DAYS, ...RISKY }[m[1].toLowerCase()]));
    },
  },
  { re: w('every\\s*day|daily|each\\s+day'), apply: (_, __, d) => set(d, 'recurrence', 'daily') },
  { re: w('every\\s+week|weekly'), apply: (_, __, d) => set(d, 'recurrence', 'weekly') },
  { re: w('every\\s+month|monthly'), apply: (_, __, d) => set(d, 'recurrence', 'monthly') },

  // Days
  {
    re: w('(?:the\\s+)?day\\s+after\\s+tomorrow'),
    apply: (_, ctx, d) => set(d, 'date', addDays(ctx.today, 2)),
  },
  {
    re: w('(?:by\\s+|due\\s+)?(?:tomorrow|tmrw|tmr|tomorow|2moro)'),
    apply: (_, ctx, d) => set(d, 'date', addDays(ctx.today, 1)),
  },
  { re: w('(?:by\\s+)?today'), apply: (_, ctx, d) => set(d, 'date', ctx.today) },
  { re: w('next\\s+week'), apply: (_, ctx, d) => set(d, 'date', nextWeek(ctx)) },
  {
    re: w(`in\\s+(\\d+|${Object.keys(numberWords).join('|')})\\s+(days?|weeks?)`),
    apply: (m, ctx, d) =>
      set(d, 'date', addDays(ctx.today, num(m[1]) * (m[2].startsWith('w') ? 7 : 1))),
  },
  {
    re: w('(?:this\\s+|on\\s+the\\s+|at\\s+the\\s+)?weekend'),
    apply: (_, ctx, d) => set(d, 'date', weekend(ctx)),
  },
  {
    re: w(`(?:(on|this|next|by)\\s+)?(${alt(DAYS)})`),
    apply: (m, ctx, d) =>
      set(
        d,
        'date',
        nextWeekday(ctx.today, DAYS[m[2].toLowerCase()], m[1]?.toLowerCase() === 'next'),
      ),
  },
  {
    re: w('(on|this|next|by)\\s+(sun|wed|sat)'),
    apply: (m, ctx, d) =>
      set(
        d,
        'date',
        nextWeekday(ctx.today, RISKY[m[2].toLowerCase()], m[1].toLowerCase() === 'next'),
      ),
  },

  // Lengths. "half an hour" must run before "an hour".
  {
    re: w(
      '(?:for\\s+)?(\\d+(?:[.,]\\d+)?)\\s*(?:h|hrs?|hours?)(?:\\s*(\\d{1,2})\\s*(?:m|mins?|minutes?)|(\\d{2}))?',
    ),
    apply: (m, _, d) =>
      set(
        d,
        'duration',
        Math.round(parseFloat(m[1].replace(',', '.')) * 60) + Number(m[2] ?? m[3] ?? 0),
      ),
  },
  {
    re: w('(?:for\\s+)?(\\d+)\\s*(?:m|mins?|minutes?)'),
    apply: (m, _, d) => set(d, 'duration', Number(m[1])),
  },
  {
    re: w('(?:for\\s+)?(?:an?\\s+|one\\s+)?hour\\s+and\\s+a\\s+half'),
    apply: (_, __, d) => set(d, 'duration', 90),
  },
  { re: w('(?:for\\s+)?half\\s+(?:an\\s+)?hour'), apply: (_, __, d) => set(d, 'duration', 30) },
  {
    re: w('(?:for\\s+)?(?:a\\s+)?quarter\\s+(?:of\\s+)?(?:an\\s+)?hour'),
    apply: (_, __, d) => set(d, 'duration', 15),
  },
  { re: w('(?:for\\s+)?(?:an|one)\\s+hour'), apply: (_, __, d) => set(d, 'duration', 60) },

  // Times. Exact times run before parts of the day, so "tomorrow morning at 7" means 7:00.
  {
    re: w('(?:at\\s+|@\\s*)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)'),
    apply: (m, _, d) => at(d, (Number(m[1]) % 12) + (/p/i.test(m[3]) ? 12 : 0), Number(m[2] ?? 0)),
  },
  {
    re: w(
      '(?:at\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s+(?:in\\s+the\\s+)?(morning|afternoon|evening|tonight|at\\s+night)',
    ),
    apply: (m, ctx, d) => {
      const part = m[3].toLowerCase();
      let h = Number(m[1]);
      if (part === 'morning') h %= 12;
      else if (h < 12) h += 12;
      if (part === 'tonight') set(d, 'date', ctx.today);
      return at(d, h, Number(m[2] ?? 0));
    },
  },
  {
    re: w('(?:at|@)\\s*(\\d{1,2})(?::(\\d{2}))?'),
    apply: (m, _, d) => at(d, guessHour(Number(m[1])), Number(m[2] ?? 0)),
  },
  { re: w('(?:at\\s+)?(?:noon|midday)'), apply: (_, __, d) => set(d, 'time', 720) },
  { re: w('after\\s+lunch'), apply: (_, ctx, d) => set(d, 'time', ctx.afterLunch) },
  {
    re: w('(?:this\\s+|in\\s+the\\s+)?(morning|afternoon|evening)|tonight'),
    apply: (m, ctx, d) => {
      if (!m[1]) set(d, 'date', ctx.today);
      set(d, 'time', m[1] ? PARTS[m[1].toLowerCase()] : 1140);
    },
  },

  // Dates with a month name: "25 dec", "dec 25th", "december 25, 2026"
  {
    re: w(`(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:,?\\s+(\\d{4}))?`),
    apply: (m, ctx, d) => {
      const iso = dayMonth(Number(m[1]), month(m[2]), m[3] ? Number(m[3]) : undefined, ctx.today);
      if (!iso) return false;
      set(d, 'date', iso);
    },
  },
  {
    re: w(`(?:on\\s+)?${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`),
    apply: (m, ctx, d) => {
      const iso = dayMonth(Number(m[2]), month(m[1]), m[3] ? Number(m[3]) : undefined, ctx.today);
      if (!iso) return false;
      set(d, 'date', iso);
    },
  },

  // Priority words
  { re: w('urgent(?:ly)?|asap'), apply: (_, __, d) => set(d, 'priority', 2) },
  { re: w('important|high\\s+priority'), apply: (_, __, d) => set(d, 'priority', 1) },
];
