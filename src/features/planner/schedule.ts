import { nextOccurrence, nextWorkDay } from '../../lib/dates';
import type { FixedBlock, ISODate, Minutes, PlanResult, Task, Weekday } from '../../types';

export interface PlanInput {
  /** Today's unfinished tasks */
  tasks: Task[];
  blocks: FixedBlock[];
  weekday: Weekday;
  dayStart: Minutes;
  dayEnd: Minutes;
  /** Nothing is planned before this (the time now) */
  from: Minutes;
  buffer: Minutes;
  /** After a drag your order wins over priority */
  keepOrder?: boolean;
}

type Span = [Minutes, Minutes];
const overlaps = (a: Span, b: Span) => a[0] < b[1] && b[0] < a[1];
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Most important first: priority, then how often it has rolled over, then your order. */
export const byImportance = (a: Task, b: Task) =>
  b.priority - a.priority || b.rollovers - a.rollovers || a.order - b.order;

/** Free stretches between `from` and `end`, keeping `pad` minutes clear around anything busy. */
function gaps(busy: Span[], from: Minutes, end: Minutes, pad: Minutes): Span[] {
  const out: Span[] = [];
  let cur = from;
  for (const [s, e] of [...busy].sort((a, b) => a[0] - b[0])) {
    const gapEnd = Math.min(s - pad, end);
    if (gapEnd > cur) out.push([cur, gapEnd]);
    cur = Math.max(cur, e + pad);
  }
  if (end > cur) out.push([cur, end]);
  return out;
}

export function plan(input: PlanInput): PlanResult {
  const { tasks, buffer, dayEnd } = input;
  const from = Math.max(input.dayStart, input.from);
  const blocks: Span[] = input.blocks
    .filter((b) => b.days.includes(input.weekday))
    .map((b) => [b.start, b.start + b.duration]);

  // Tasks with a time you chose stay where they are; overlaps are reported, not moved.
  const fixed = tasks.filter((t) => t.time !== null);
  const fixedSpans = fixed.map((t): Span => [t.time!, t.time! + t.duration]);
  const conflicts = fixed
    .filter((_, i) =>
      [...blocks, ...fixedSpans.filter((_, j) => j !== i)].some((s) => overlaps(s, fixedSpans[i])),
    )
    .map((t) => t.id);

  const busy = [...blocks, ...fixedSpans];
  const free = gaps(busy, from, dayEnd, buffer);
  const placed = fixed.map((t) => ({ id: t.id, start: t.time! }));
  const overflow: string[] = [];

  const flexible = tasks
    .filter((t) => t.time === null)
    .sort(input.keepOrder ? (a, b) => a.order - b.order : byImportance);
  let cursor = from; // with keepOrder, each task starts after the one before it
  for (const t of flexible) {
    const gap = free.find(([s, e]) => e - Math.max(s, input.keepOrder ? cursor : s) >= t.duration);
    if (!gap) {
      overflow.push(t.id);
      continue;
    }
    const start = Math.max(gap[0], input.keepOrder ? cursor : gap[0]);
    placed.push({ id: t.id, start });
    gap[0] = start + t.duration + buffer;
    cursor = gap[0];
  }

  return {
    placed,
    overflow,
    conflicts,
    taskMinutes: sum(tasks.map((t) => t.duration)),
    freeMinutes: sum(gaps(busy, from, dayEnd, 0).map(([s, e]) => e - s)),
  };
}

/** Unfinished tasks from earlier days move to the next working day (today, if it is one). */
export function rollOver(tasks: Task[], today: ISODate, workDays: Weekday[]) {
  const rolled: Record<ISODate, number> = {};
  const next = tasks.map((t) => {
    if (t.done || t.date >= today) return t;
    if (t.recurrence) {
      // A repeat you missed is not a debt: it just comes round again.
      let date = t.date;
      while (date < today) date = nextOccurrence(date, t.recurrence, workDays);
      return { ...t, date, start: null };
    }
    rolled[t.date] = (rolled[t.date] ?? 0) + 1;
    return {
      ...t,
      date: nextWorkDay(today, workDays, true),
      start: null,
      rollovers: t.rollovers + 1,
    };
  });
  return { tasks: next, rolled };
}

/** The day's three most important tasks, done or not, so the three don't change as you tick them off. */
export const topThree = (dayTasks: Task[]) =>
  new Set(
    [...dayTasks]
      .sort(byImportance)
      .slice(0, 3)
      .map((t) => t.id),
  );
