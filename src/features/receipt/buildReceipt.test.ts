import { describe, expect, it } from 'vitest';
import type { Task } from '../../types';
import { buildPlanReceipt, buildReceipt } from './buildReceipt';

const task = (p: Partial<Task>): Task => ({
  id: Math.random().toString(36),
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
  order: 0,
  done: false,
  doneAt: null,
  createdAt: '',
  ...p,
});

describe('buildReceipt', () => {
  const tasks = [
    task({
      title: 'Report',
      done: true,
      doneAt: '2026-11-30',
      duration: 45,
      priority: 2,
      steps: [{ id: 's', title: 'a', done: true }],
    }),
    task({ title: 'Old', done: true, doneAt: '2026-11-29', date: '2026-11-29' }),
    task({ title: 'Older', done: true, doneAt: '2026-11-28', date: '2026-11-28' }),
    task({ title: 'Later', priority: 1 }),
  ];

  it('prints today’s finished tasks, focus time, priorities and what is left', () => {
    const r = buildReceipt(tasks, 'today', '2026-11-30', 1, '2026-11-01', {});
    expect(r.items).toEqual([{ title: 'Report', qty: 1, minutes: 45 }]);
    expect(r).toMatchObject({
      focus: 45,
      prioritiesDone: 1,
      prioritiesTotal: 2,
      leftovers: ['Later'],
      rolled: 1,
      number: '0030',
    });
    expect(r.streak).toBe(3);
  });

  it('counts the whole week, including rollovers from earlier days', () => {
    const r = buildReceipt(tasks, 'week', '2026-11-30', 0, '2026-11-01', { '2026-11-29': 2 });
    expect(r.from).toBe('2026-11-29');
    expect(r.items.map((i) => i.title)).toEqual(['Old', 'Report']);
    expect(r.rolled).toBe(3);
    expect(r.priorities).toEqual([]);
  });
});

describe('buildPlanReceipt', () => {
  it('lists a future day in time order, unscheduled last, with its free time', () => {
    const day = '2026-12-24';
    const tasks = [
      task({ title: 'Wrap gifts', date: day, start: null, duration: 60 }),
      task({ title: 'Call grandma', date: day, start: 1020, priority: 1 }),
      task({ title: 'Bake', date: day, start: 600, duration: 90 }),
      task({ title: 'Other day', date: '2026-12-25' }),
    ];
    const r = buildPlanReceipt(tasks, day, '2026-11-01', 300);
    expect(r.items.map((i) => i.title)).toEqual(['Bake', 'Call grandma', 'Wrap gifts']);
    expect(r).toMatchObject({
      focus: 180,
      plan: { free: 300 },
      number: '0054',
      prioritiesTotal: 3,
    });
    expect(r.priorities[0]).toEqual({ title: 'Call grandma', done: false });
  });
});
