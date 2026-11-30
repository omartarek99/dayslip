import { addDays } from '../../../lib/dates';
import type { Weekday } from '../../../types';
import {
  clock,
  dayMonth,
  guessHour,
  nextWeek,
  nextWeekday,
  set,
  wa,
  weekend,
  type Draft,
  type Rule,
} from './shared';

// Covers Modern Standard Arabic plus the everyday spellings people actually type.
const DAYS: Record<string, Weekday> = {
  الأحد: 0,
  الاحد: 0,
  الإثنين: 1,
  الاثنين: 1,
  الاتنين: 1,
  الثلاثاء: 2,
  الثلاثا: 2,
  التلات: 2,
  الأربعاء: 3,
  الاربعاء: 3,
  الأربعا: 3,
  الاربعا: 3,
  الخميس: 4,
  الجمعة: 5,
  الجمعه: 5,
  السبت: 6,
};
// Egyptian and Levantine month names, with and without hamza
const MONTHS: Record<string, number> = {
  يناير: 0,
  'كانون الثاني': 0,
  فبراير: 1,
  شباط: 1,
  مارس: 2,
  آذار: 2,
  اذار: 2,
  أبريل: 3,
  ابريل: 3,
  إبريل: 3,
  نيسان: 3,
  مايو: 4,
  أيار: 4,
  ايار: 4,
  يونيو: 5,
  يونيه: 5,
  حزيران: 5,
  يوليو: 6,
  يوليه: 6,
  تموز: 6,
  أغسطس: 7,
  اغسطس: 7,
  آب: 7,
  سبتمبر: 8,
  أيلول: 8,
  ايلول: 8,
  أكتوبر: 9,
  اكتوبر: 9,
  'تشرين الأول': 9,
  'تشرين الاول': 9,
  نوفمبر: 10,
  'تشرين الثاني': 10,
  ديسمبر: 11,
  'كانون الأول': 11,
  'كانون الاول': 11,
};
const NEXT = '(الجاي|الجاية|الجايه|القادم|القادمة|المقبل|المقبلة|الياي)';
const HOUR = '(?:الساعة|الساعه)';
const AM = 'صباحًا|صباحاً|صباحا|الصبح|الصباح|فجرًا|فجرا|ص';
const PM =
  'مساءً|مساءا|مساء|المساء|المسا|بالليل|الليل|ليلًا|ليلا|العصر|عصرًا|عصرا|بعد الظهر|الظهر|ظهرًا|ظهرا|م';
const HALF = '(?:نص|نصف)';
const ONE_HOUR = '(?:ساعة|ساعه)';
const FOR = '(?:لمدة\\s+)?';
const alt = (o: object) =>
  Object.keys(o)
    .sort((a, b) => b.length - a.length)
    .join('|');
const at = (d: Draft, h: number, m = 0) => {
  const t = clock(h, m);
  if (t === null) return false;
  set(d, 'time', t);
};

export const ar: Rule[] = [
  // Repeats
  {
    re: wa('أيام العمل|ايام العمل|أيام الدوام|ايام الدوام|كل\\s+يوم\\s+عمل'),
    apply: (_, __, d) => set(d, 'recurrence', 'workdays'),
  },
  {
    re: wa(`كل\\s+(?:يوم\\s+)?(${alt(DAYS)})`),
    apply: (m, ctx, d) => {
      set(d, 'recurrence', 'weekly');
      set(d, 'date', nextWeekday(ctx.today, DAYS[m[1]]));
    },
  },
  { re: wa('كل\\s+يوم|يوميًا|يومياً|يوميا'), apply: (_, __, d) => set(d, 'recurrence', 'daily') },
  {
    re: wa('كل\\s+(?:أسبوع|اسبوع)|أسبوعيًا|أسبوعياً|أسبوعيا|اسبوعيا'),
    apply: (_, __, d) => set(d, 'recurrence', 'weekly'),
  },
  { re: wa('كل\\s+شهر|شهريًا|شهرياً|شهريا'), apply: (_, __, d) => set(d, 'recurrence', 'monthly') },

  // Days. "بعد بكرة" and "بعد الغدا" must run before "بكرة" / "غدا".
  {
    re: wa('بعد\\s+(?:بكرة|بكره|بكرا|غدٍ|غد|الغد)'),
    apply: (_, ctx, d) => set(d, 'date', addDays(ctx.today, 2)),
  },
  { re: wa('بعد\\s+(?:الغداء|الغدا)'), apply: (_, ctx, d) => set(d, 'time', ctx.afterLunch) },
  { re: wa('اليوم|النهارده|النهاردة|النهاردا'), apply: (_, ctx, d) => set(d, 'date', ctx.today) },
  {
    re: wa('بكرة|بكره|بكرا|غدًا|غداً|غدا|الغد|باكر'),
    apply: (_, ctx, d) => set(d, 'date', addDays(ctx.today, 1)),
  },
  { re: wa(`(?:الأسبوع|الاسبوع)\\s+${NEXT}`), apply: (_, ctx, d) => set(d, 'date', nextWeek(ctx)) },
  {
    re: wa('بعد\\s+(\\d+)\\s*(?:أيام|ايام|يومًا|يوما|يوم)'),
    apply: (m, ctx, d) => set(d, 'date', addDays(ctx.today, Number(m[1]))),
  },
  { re: wa('بعد\\s+يومين'), apply: (_, ctx, d) => set(d, 'date', addDays(ctx.today, 2)) },
  {
    re: wa('بعد\\s+(?:أسبوعين|اسبوعين)'),
    apply: (_, ctx, d) => set(d, 'date', addDays(ctx.today, 14)),
  },
  { re: wa('بعد\\s+(?:أسبوع|اسبوع)'), apply: (_, ctx, d) => set(d, 'date', addDays(ctx.today, 7)) },
  {
    re: wa('(?:عطلة\\s+)?نهاية\\s+(?:الأسبوع|الاسبوع)|الويكند|الويك\\s*اند'),
    apply: (_, ctx, d) => set(d, 'date', weekend(ctx)),
  },
  {
    re: wa(`(?:يوم\\s+)?(${alt(DAYS)})(?:\\s+${NEXT})?`),
    apply: (m, ctx, d) => set(d, 'date', nextWeekday(ctx.today, DAYS[m[1]], Boolean(m[2]))),
  },

  // Lengths
  { re: wa(`${FOR}${ONE_HOUR}\\s+و\\s*${HALF}`), apply: (_, __, d) => set(d, 'duration', 90) },
  { re: wa(`${FOR}(?:ساعتين|ساعتان)`), apply: (_, __, d) => set(d, 'duration', 120) },
  { re: wa(`${FOR}${HALF}\\s+${ONE_HOUR}`), apply: (_, __, d) => set(d, 'duration', 30) },
  { re: wa(`${FOR}ربع\\s+${ONE_HOUR}`), apply: (_, __, d) => set(d, 'duration', 15) },
  {
    re: wa(`${FOR}(\\d+(?:[.,]\\d+)?)\\s*(?:ساعات|ساعة|ساعه|س)`),
    apply: (m, _, d) => set(d, 'duration', Math.round(parseFloat(m[1].replace(',', '.')) * 60)),
  },
  {
    re: wa(`${FOR}(\\d+)\\s*(?:دقائق|دقايق|دقيقة|دقيقه|دق|د)`),
    apply: (m, _, d) => set(d, 'duration', Number(m[1])),
  },

  // Times
  {
    re: wa(`(?:${HOUR}\\s*)?(\\d{1,2})(?::(\\d{2}))?\\s*(?:${AM})`),
    apply: (m, _, d) => at(d, Number(m[1]) % 12, Number(m[2] ?? 0)),
  },
  {
    re: wa(`(?:${HOUR}\\s*)?(\\d{1,2})(?::(\\d{2}))?\\s*(?:${PM})`),
    apply: (m, _, d) => {
      const h = Number(m[1]);
      return at(d, h >= 12 ? h : h + 12, Number(m[2] ?? 0));
    },
  },
  {
    re: wa(`${HOUR}\\s*(\\d{1,2})(?::(\\d{2}))?`),
    apply: (m, _, d) => at(d, guessHour(Number(m[1])), Number(m[2] ?? 0)),
  },
  {
    re: wa('(?:في\\s+)?(?:الصبح|الصباح|صباحًا|صباحاً|صباحا)'),
    apply: (_, __, d) => set(d, 'time', 540),
  },
  { re: wa('بعد\\s+الظهر'), apply: (_, __, d) => set(d, 'time', 840) },
  { re: wa('العصر|عصرًا|عصرا'), apply: (_, __, d) => set(d, 'time', 960) },
  { re: wa('الظهر|ظهرًا|ظهرا'), apply: (_, __, d) => set(d, 'time', 720) },
  {
    re: wa('الليلة|الليله'),
    apply: (_, ctx, d) => {
      set(d, 'date', ctx.today);
      set(d, 'time', 1140);
    },
  },
  {
    re: wa('(?:في\\s+)?(?:المساء|المسا|مساءً|مساءا|مساء)'),
    apply: (_, __, d) => set(d, 'time', 1080),
  },
  { re: wa('بالليل|الليل|ليلًا|ليلا'), apply: (_, __, d) => set(d, 'time', 1200) },
  { re: wa(`${FOR}${ONE_HOUR}`), apply: (_, __, d) => set(d, 'duration', 60) },

  // Dates with a month name: "25 ديسمبر", "10 كانون الثاني 2027"
  {
    re: wa(`(?:في\\s+)?(\\d{1,2})\\s+(?:من\\s+)?(${alt(MONTHS)})(?:\\s+(\\d{4}))?`),
    apply: (m, ctx, d) => {
      const iso = dayMonth(Number(m[1]), MONTHS[m[2]], m[3] ? Number(m[3]) : undefined, ctx.today);
      if (!iso) return false;
      set(d, 'date', iso);
    },
  },

  // Priority words. "مهم" will not match "مهمة" (a task) thanks to the word boundary.
  {
    re: wa('عاجل|عاجلة|عاجله|مستعجل|مستعجلة|ضروري|ضرورى|فورًا|فورا|حالًا|حالا'),
    apply: (_, __, d) => set(d, 'priority', 2),
  },
  { re: wa('مهم|مهمّ|أولوية|اولوية'), apply: (_, __, d) => set(d, 'priority', 1) },
];
