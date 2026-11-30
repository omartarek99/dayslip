import { addDays } from '../../lib/dates';
import type { ParsedTask } from '../../types';
import { ar } from './rules/ar';
import { en } from './rules/en';
import { clock, dayMonth, set, w, type Draft, type ParseContext, type Rule } from './rules/shared';

export type { ParseContext };

// Language-neutral rules. To add a language, drop a rules file next to en.ts and list it here.
const marks: Rule[] = [
  { re: /!{2,}/u, apply: (_, __, d) => set(d, 'priority', 2) },
  { re: /!/u, apply: (_, __, d) => set(d, 'priority', 1) },
];
const numeric: Rule[] = [
  {
    re: w('(\\d{4})-(\\d{1,2})-(\\d{1,2})'),
    apply: (m, ctx, d) => {
      const iso = dayMonth(Number(m[3]), Number(m[2]) - 1, Number(m[1]), ctx.today);
      if (!iso) return false;
      set(d, 'date', iso);
    },
  },
  {
    re: w('(?:on\\s+|في\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?'),
    apply: (m, ctx, d) => {
      const [a, b] = [Number(m[1]), Number(m[2])];
      const [day, mon] = ctx.dateOrder === 'mdy' ? [b, a] : [a, b];
      const iso = dayMonth(day, mon - 1, m[3] ? Number(m[3]) : undefined, ctx.today);
      if (!iso) return false;
      set(d, 'date', iso);
    },
  },
  {
    re: w('(\\d{1,2}):(\\d{2})'),
    apply: (m, _, d) => {
      const t = clock(Number(m[1]), Number(m[2]));
      if (t === null) return false;
      set(d, 'time', t);
    },
  },
];
const RULES = [...marks, ...en, ...ar, ...numeric];

const BULLET = /^\s*(?:(?:[-*•·▪◦]|\d+[.)]|\[[ xX]?\])\s+)+/u;
const EDGES = /^[\s,.;:–—-]+|[\s,.;:–—-]+$/gu;
// Joining words left behind once a date or time is lifted out: "pay rent on" → "pay rent"
const DANGLING = /(?:^|\s)(?:at|on|by|في|على|يوم|الساعة|الساعه|لمدة|عند|و)$/iu;

const latinDigits = (s: string) =>
  s
    .replace(/[٠-٩]/gu, (c) => String(c.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/gu, (c) => String(c.charCodeAt(0) - 0x6f0))
    .replace(/٫/gu, '.');

export function parseLine(line: string, ctx: ParseContext): ParsedTask {
  const original = latinDigits(line).replace(BULLET, '').trim();
  const tags: string[] = [];
  let text = ` ${original.replace(/#([\p{L}\p{N}_-]+)/gu, (_, t: string) => {
    tags.push(t.toLocaleLowerCase());
    return ' ';
  })} `;

  const d: Draft = {};
  let lifted = false;
  for (const rule of RULES) {
    const m = rule.re.exec(text);
    if (m && rule.apply(m, ctx, d) !== false) {
      text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
      lifted = true;
    }
  }

  let title = text.replace(/\s+/g, ' ').replace(EDGES, '');
  while (lifted && DANGLING.test(title)) title = title.replace(DANGLING, '').replace(EDGES, '');
  if (!title) title = original.replace(/#/g, '').trim();
  title = title.charAt(0).toLocaleUpperCase() + title.slice(1);

  // No day given: today, unless the time has already passed.
  const date =
    d.date ?? (d.time !== undefined && d.time < ctx.now ? addDays(ctx.today, 1) : ctx.today);

  return {
    title,
    date,
    time: d.time ?? null,
    duration: Math.min(720, Math.max(5, d.duration ?? 30)),
    tags,
    priority: d.priority ?? 0,
    recurrence: d.recurrence ?? null,
  };
}

export const parseDump = (text: string, ctx: ParseContext) =>
  text
    .split(/\r?\n/)
    .map((l) => l.replace(BULLET, '').trim())
    .filter((l) => /[\p{L}\p{N}]/u.test(l))
    .map((l) => parseLine(l, ctx));
