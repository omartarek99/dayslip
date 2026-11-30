import { afterEach, describe, expect, it } from 'vitest';
import { addDays, nextOccurrence, nextWorkDay, nowIn } from '../../lib/dates';
import type { FixedBlock, Task } from '../../types';
import { plan, rollOver, topThree, type PlanInput } from './schedule';

declare const process: { env: Record<string, string | undefined> };

let n = 0;
const task = (p: Partial<Task> = {}): Task => ({
  id: `t${++n}`,
  title: 'x',
  date: '2026-11-30',
  time: null,
  duration: 30,
  tags: [],
  priority: 0,
  recurrence: null,
  steps: [],
  rollovers: 0,
  start: null,
  order: n,
  done: false,
  doneAt: null,
  createdAt: '',
  ...p,
});
const lunch: FixedBlock = {
  id: 'b',
  name: 'Lunch',
  start: 720,
  duration: 60,
  days: [1, 2, 3, 4, 5],
};
const base = (tasks: Task[], p: Partial<PlanInput> = {}): PlanInput => ({
  tasks,
  blocks: [],
  weekday: 1,
  dayStart: 540,
  dayEnd: 1020,
  from: 0,
  buffer: 10,
  ...p,
});
const startOf = (r: ReturnType<typeof plan>, id: string) =>
  r.placed.find((p) => p.id === id)?.start;

describe('plan', () => {
  it('plans nothing for an empty day and reports all of it as free', () => {
    const r = plan(base([]));
    expect(r).toMatchObject({ placed: [], overflow: [], taskMinutes: 0, freeMinutes: 480 });
  });

  it('puts urgent work first and leaves a buffer between tasks', () => {
    const a = task();
    const b = task({ duration: 60, priority: 2 });
    const r = plan(base([a, b]));
    expect(startOf(r, b.id)).toBe(540);
    expect(startOf(r, a.id)).toBe(610);
  });

  it('puts tasks that rolled over before fresh ones of the same priority', () => {
    const fresh = task();
    const old = task({ rollovers: 2 });
    const r = plan(base([fresh, old]));
    expect(startOf(r, old.id)!).toBeLessThan(startOf(r, fresh.id)!);
  });

  it('works around fixed blocks', () => {
    const long = task({ duration: 180 });
    const r = plan(base([long], { blocks: [lunch] }));
    // 9:00–11:50 is only 170 minutes, so it goes after lunch plus the buffer
    expect(startOf(r, long.id)).toBe(790);
    expect(r.freeMinutes).toBe(420);
  });

  it('ignores blocks on other days', () => {
    const r = plan(base([task({ duration: 180 })], { blocks: [lunch], weekday: 6 }));
    expect(r.placed[0].start).toBe(540);
  });

  it('never plans more than the free time, and moves the rest', () => {
    const tasks = Array.from({ length: 9 }, () => task({ duration: 60 }));
    const r = plan(base(tasks, { dayStart: 540, dayEnd: 840 }));
    const placedMinutes = r.placed.length * 60;
    expect(placedMinutes).toBeLessThanOrEqual(r.freeMinutes);
    expect(r.taskMinutes).toBe(540);
    expect(r.overflow.length + r.placed.length).toBe(9);
    expect(r.overflow.length).toBeGreaterThan(0);
  });

  it('keeps tasks with a chosen time where they are and plans around them', () => {
    const fixed = task({ time: 600, duration: 60 });
    const flex = task({ duration: 60 });
    const r = plan(base([fixed, flex]));
    expect(startOf(r, fixed.id)).toBe(600);
    expect(startOf(r, flex.id)).toBe(670);
  });

  it('reports chosen times that overlap a block or each other', () => {
    const a = task({ time: 730 });
    const b = task({ time: 900, duration: 60 });
    const c = task({ time: 930 });
    const r = plan(base([a, b, c], { blocks: [lunch] }));
    expect(r.conflicts.sort()).toEqual([a.id, b.id, c.id].sort());
  });

  it('moves everything flexible when there is no free time left', () => {
    const flex = task();
    const fixed = task({ time: 1100 });
    const r = plan(base([flex, fixed], { from: 1030 }));
    expect(r.freeMinutes).toBe(0);
    expect(r.overflow).toEqual([flex.id]);
    expect(startOf(r, fixed.id)).toBe(1100);
  });

  it('does not plan before the time now', () => {
    const r = plan(base([task()], { from: 845 }));
    expect(r.placed[0].start).toBe(845);
  });

  it('keeps your dragged order even when a later task would fit earlier', () => {
    const big = task({ duration: 150, order: 1 });
    const small = task({ duration: 20, order: 2 });
    const r = plan(base([big, small], { blocks: [lunch], keepOrder: true }));
    expect(startOf(r, big.id)).toBe(540);
    expect(startOf(r, small.id)!).toBeGreaterThan(startOf(r, big.id)!);
  });
});

describe('rollOver', () => {
  const week = [1, 2, 3, 4, 5] as const;
  it('moves unfinished work to the next working day and counts it', () => {
    const t = task({ date: '2026-11-27', start: 600 }); // Friday
    const { tasks, rolled } = rollOver([t], '2026-11-28', [...week]); // Saturday
    expect(tasks[0]).toMatchObject({ date: '2026-11-30', rollovers: 1, start: null });
    expect(rolled).toEqual({ '2026-11-27': 1 });
  });
  it('leaves done tasks and future tasks alone', () => {
    const done = task({ date: '2026-11-27', done: true });
    const later = task({ date: '2026-12-02' });
    expect(rollOver([done, later], '2026-11-30', [...week]).tasks).toEqual([done, later]);
  });
  it('brings a missed repeat round again without counting it as rolled over', () => {
    const t = task({ date: '2026-11-25', recurrence: 'weekly' });
    const { tasks, rolled } = rollOver([t], '2026-11-30', [...week]);
    expect(tasks[0]).toMatchObject({ date: '2026-12-02', rollovers: 0 });
    expect(rolled).toEqual({});
  });
});

describe('topThree', () => {
  it('picks by priority, then rollovers, then order', () => {
    const ts = [
      task(),
      task({ priority: 2 }),
      task({ rollovers: 3 }),
      task(),
      task({ priority: 1 }),
    ];
    expect([...topThree(ts)]).toEqual([ts[1].id, ts[4].id, ts[2].id]);
  });
});

describe('days', () => {
  const tz = process.env.TZ;
  afterEach(() => {
    process.env.TZ = tz;
  });
  it('rolls into a Sunday–Thursday week', () => {
    expect(nextWorkDay('2026-12-03', [0, 1, 2, 3, 4])).toBe('2026-12-06');
  });
  it('clamps monthly repeats to the end of short months', () => {
    expect(nextOccurrence('2027-01-31', 'monthly', [])).toBe('2027-02-28');
  });
  it('steps over a daylight saving change at midnight', () => {
    process.env.TZ = 'America/Havana'; // clocks jump from 00:00 to 01:00
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    process.env.TZ = 'Europe/London';
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });
  it('reads today and the time in another zone', () => {
    const { today, now } = nowIn('Pacific/Kiritimati');
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(now).toBeGreaterThanOrEqual(0);
    expect(now).toBeLessThan(1440);
  });
});
