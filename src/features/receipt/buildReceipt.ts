import { addDays, daysBetween, weekStart } from '../../lib/dates';
import type { ISODate, Task, Weekday } from '../../types';
import { byImportance, topThree } from '../planner/schedule';

export type Period = 'today' | 'week' | 'month';
export type Paper = 'greenbar' | 'bluebar' | 'punchcard' | 'thermal';
export const PAPERS: Paper[] = ['greenbar', 'bluebar', 'punchcard', 'thermal'];

export interface ReceiptData {
  period: Period;
  from: ISODate;
  to: ISODate;
  /** qty is sub-steps done (0 when the task had none); minutes is the time it took */
  items: { title: string; qty: number; minutes: number; start?: number | null }[];
  focus: number;
  prioritiesDone: number;
  prioritiesTotal: number;
  /** Today's three, done or not (day receipts only) */
  priorities: { title: string; done: boolean }[];
  rolled: number;
  leftovers: string[];
  streak: number;
  number: string;
  /** Set on a plan receipt for a future day: what is booked, not what was done */
  plan?: { free: number };
}

export function streak(tasks: Task[], today: ISODate) {
  const days = new Set(tasks.filter((t) => t.doneAt).map((t) => t.doneAt));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function buildReceipt(
  tasks: Task[],
  period: Period,
  today: ISODate,
  weekStartsOn: Weekday,
  firstDay: ISODate,
  rolled: Record<ISODate, number>,
): ReceiptData {
  const from =
    period === 'today'
      ? today
      : period === 'week'
        ? weekStart(today, weekStartsOn)
        : `${today.slice(0, 8)}01`;
  const inRange = (d: ISODate | null) => d !== null && d >= from && d <= today;
  const done = tasks
    .filter((t) => t.done && inRange(t.doneAt))
    .sort((a, b) => a.doneAt!.localeCompare(b.doneAt!) || (a.start ?? 0) - (b.start ?? 0));

  let prioritiesDone = 0;
  let prioritiesTotal = 0;
  let rolledCount = 0;
  for (let d = from; d <= today; d = addDays(d, 1)) {
    const day = tasks.filter((t) => t.date === d || t.doneAt === d);
    const top = topThree(day);
    prioritiesTotal += top.size;
    prioritiesDone += day.filter((t) => top.has(t.id) && t.done).length;
    rolledCount += rolled[d] ?? 0; // recorded when a day ends, so never set for today yet
  }
  const todays = tasks.filter((t) => t.date === today || t.doneAt === today);
  const top = topThree(todays);
  const leftovers = tasks.filter((t) => t.date === today && !t.done).map((t) => t.title);

  return {
    period,
    from,
    to: today,
    items: done.map((t) => ({
      title: t.title,
      qty: t.steps.filter((s) => s.done).length,
      minutes: t.duration,
    })),
    focus: done.reduce((m, t) => m + t.duration, 0),
    prioritiesDone,
    prioritiesTotal,
    priorities:
      period === 'today'
        ? todays
            .filter((t) => top.has(t.id))
            .sort(byImportance)
            .map((t) => ({ title: t.title, done: t.done }))
        : [],
    rolled: rolledCount + leftovers.length,
    leftovers,
    streak: streak(tasks, today),
    number: String(Math.max(1, daysBetween(firstDay, today) + 1)).padStart(4, '0'),
  };
}

/** A filled-in day for people who have not finished anything yet, and for the share image. */
export function sampleReceipt(titles: string[], today: ISODate): ReceiptData {
  const minutes = [45, 15, 30, 20, 60, 10];
  const qty = [3, 0, 4, 0, 0, 0];
  // The last sample task is the one left for tomorrow, so it is not among the items done.
  const left = titles[titles.length - 1];
  const items = titles
    .slice(0, -1)
    .map((title, i) => ({ title, qty: qty[i] ?? 0, minutes: minutes[i] ?? 30 }));
  return {
    period: 'today',
    from: today,
    to: today,
    items,
    focus: items.reduce((m, i) => m + i.minutes, 0),
    prioritiesDone: 2,
    prioritiesTotal: 3,
    priorities: [
      { title: titles[0], done: true },
      { title: titles[1], done: true },
      { title: left, done: false },
    ],
    rolled: 1,
    leftovers: [left],
    streak: 4,
    number: '0127',
  };
}

/** A future day's plan as a receipt: every task booked for that day, in time order. */
export function buildPlanReceipt(
  tasks: Task[],
  date: ISODate,
  firstDay: ISODate,
  free: number,
): ReceiptData {
  const list = tasks
    .filter((t) => t.date === date)
    .sort((a, b) => (a.start ?? 1e9) - (b.start ?? 1e9) || a.order - b.order);
  const top = topThree(list);
  return {
    period: 'today',
    from: date,
    to: date,
    items: list.map((t) => ({
      title: t.title,
      qty: t.steps.length,
      minutes: t.duration,
      start: t.start,
    })),
    focus: list.reduce((m, t) => m + t.duration, 0),
    prioritiesDone: 0,
    prioritiesTotal: top.size,
    priorities: list
      .filter((t) => top.has(t.id))
      .sort(byImportance)
      .map((t) => ({ title: t.title, done: t.done })),
    rolled: 0,
    leftovers: [],
    streak: 0,
    number: String(Math.max(1, daysBetween(firstDay, date) + 1)).padStart(4, '0'),
    plan: { free },
  };
}
