import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { plan, rollOver } from '../features/planner/schedule';
import { detectLang, localeFor } from '../lib/i18n';
import { localeWeekStart, nextOccurrence, nextWorkDay, nowIn, weekday } from '../lib/dates';
import { storage } from '../lib/storage';
import type { ISODate, Minutes, ParsedTask, ScheduleMode, Settings, Task, Weekday } from '../types';

export const uid = () =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Today and the minute now. Not saved; ticks while the app is open. */
export const useClock = create<{ today: ISODate; now: Minutes }>(() => nowIn());

export interface LastPlan {
  date: ISODate;
  taskMinutes: Minutes;
  freeMinutes: Minutes;
  movedTo: ISODate;
  moved: string[];
  conflicts: number;
}

interface Data {
  tasks: Task[];
  settings: Settings;
  modes: ScheduleMode[];
  activeModeId: string;
  /** First day the app was used: receipt numbers count from here */
  firstDay: ISODate;
  lastSeen: ISODate;
  /** How many tasks rolled over from each day */
  rolled: Record<ISODate, number>;
  lastPlan: LastPlan | null;
}

interface Actions {
  addTasks: (parsed: ParsedTask[]) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  toggleDone: (id: string) => void;
  deleteTask: (id: string) => void;
  /** Plans `date` (today when omitted). Today starts from now; a future day from its first hour. */
  planDay: (keepOrder?: boolean, date?: ISODate) => void;
  /** Sets your order; re-plans the day unless `replan` is false (tasks not planned yet). */
  reorder: (ids: string[], date?: ISODate, replan?: boolean) => void;
  newDay: (today: ISODate) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setMode: (mode: ScheduleMode) => void;
  addMode: (name: string) => void;
  deleteMode: (id: string) => void;
  setActiveMode: (id: string) => void;
  importData: (json: string) => boolean;
}

const roundUp5 = (m: Minutes) => Math.ceil(m / 5) * 5;

function seed(): Data {
  const lang = detectLang();
  const { today } = nowIn();
  const names =
    lang === 'ar'
      ? { normal: 'أسبوع عادي', holiday: 'إجازة', lunch: 'الغداء' }
      : { normal: 'Normal week', holiday: 'Holiday', lunch: 'Lunch' };
  const workDays: Weekday[] = [1, 2, 3, 4, 5];
  const normal: ScheduleMode = {
    id: uid(),
    name: names.normal,
    dayStart: 540,
    dayEnd: 1080,
    blocks: [{ id: uid(), name: names.lunch, start: 750, duration: 60, days: workDays }],
  };
  return {
    tasks: [],
    settings: {
      lang,
      timeZone: null,
      hour12: null,
      weekStartsOn: null,
      workDays,
      secondaryCalendar: null,
      theme: 'system',
      name: '',
      buffer: 10,
    },
    modes: [normal, { id: uid(), name: names.holiday, dayStart: 600, dayEnd: 960, blocks: [] }],
    activeModeId: normal.id,
    firstDay: today,
    lastSeen: today,
    rolled: {},
    lastPlan: null,
  };
}

export const useStore = create<Data & Actions>()(
  persist(
    (set, get) => ({
      ...seed(),

      addTasks: (parsed) =>
        set((s) => {
          const order = s.tasks.reduce((m, t) => Math.max(m, t.order), 0);
          const created = new Date().toISOString();
          return {
            tasks: [
              ...s.tasks,
              ...parsed.map((p, i): Task => ({
                ...p,
                id: uid(),
                steps: [],
                rollovers: 0,
                start: p.time,
                order: order + i + 1,
                done: false,
                doneAt: null,
                createdAt: created,
              })),
            ],
          };
        }),

      updateTask: (id, patch) =>
        set((s) => ({
          tasks: s.tasks.map((t) => {
            if (t.id !== id) return t;
            const next = { ...t, ...patch };
            // A time you set pins the start; clearing it, or moving the day, frees it for the planner.
            if ('time' in patch) next.start = patch.time ?? null;
            if (patch.date && patch.date !== t.date) next.start = next.time;
            return next;
          }),
        })),

      toggleDone: (id) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === id);
          if (!t) return s;
          if (t.done) {
            // Undo: also take back the next repeat it created, if that is still untouched.
            const tasks = s.tasks.filter((x) => !(x.id === t.nextId && !x.done));
            return {
              tasks: tasks.map((x) =>
                x.id === id ? { ...x, done: false, doneAt: null, nextId: undefined } : x,
              ),
            };
          }
          const { today } = useClock.getState();
          const repeat: Task | null = t.recurrence
            ? {
                ...t,
                id: uid(),
                date: nextOccurrence(
                  t.date < today ? today : t.date,
                  t.recurrence,
                  s.settings.workDays,
                ),
                start: t.time,
                steps: t.steps.map((st) => ({ ...st, done: false })),
                rollovers: 0,
                createdAt: new Date().toISOString(),
              }
            : null;
          return {
            tasks: [
              ...s.tasks.map((x) =>
                x.id === id ? { ...x, done: true, doneAt: today, nextId: repeat?.id } : x,
              ),
              ...(repeat ? [repeat] : []),
            ],
          };
        }),

      deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),

      planDay: (keepOrder = false, date) => {
        const s = get();
        const { today: now0, now } = useClock.getState();
        const today = date && date > now0 ? date : now0;
        const mode = s.modes.find((m) => m.id === s.activeModeId) ?? s.modes[0];
        const open = s.tasks.filter((t) => t.date === today && !t.done);
        const r = plan({
          tasks: open,
          blocks: mode.blocks,
          weekday: weekday(today),
          dayStart: mode.dayStart,
          dayEnd: mode.dayEnd,
          from: today === now0 ? roundUp5(now) : 0,
          buffer: s.settings.buffer,
          keepOrder,
        });
        const movedTo = nextWorkDay(today, s.settings.workDays);
        const starts = new Map(r.placed.map((p) => [p.id, p.start]));
        const rank = new Map(
          [...r.placed].sort((a, b) => a.start - b.start).map((p, i) => [p.id, i]),
        );
        const overflow = new Set(r.overflow);
        set({
          tasks: s.tasks.map((t) =>
            starts.has(t.id)
              ? { ...t, start: starts.get(t.id)!, order: rank.get(t.id)! }
              : overflow.has(t.id)
                ? { ...t, date: movedTo, start: null }
                : t,
          ),
          lastPlan: {
            date: today,
            taskMinutes: r.taskMinutes,
            freeMinutes: r.freeMinutes,
            movedTo,
            moved: open.filter((t) => overflow.has(t.id)).map((t) => t.title),
            conflicts: r.conflicts.length,
          },
        });
      },

      reorder: (ids, date, replan = true) => {
        const index = new Map(ids.map((id, i) => [id, i]));
        set((s) => ({
          tasks: s.tasks.map((t) => (index.has(t.id) ? { ...t, order: index.get(t.id)! } : t)),
        }));
        if (replan) get().planDay(true, date);
      },

      newDay: (today) =>
        set((s) => {
          if (s.lastSeen === today) return s;
          const { tasks, rolled } = rollOver(s.tasks, today, s.settings.workDays);
          const merged = { ...s.rolled };
          for (const [d, n] of Object.entries(rolled)) merged[d] = (merged[d] ?? 0) + n;
          return { tasks, rolled: merged, lastSeen: today, lastPlan: null };
        }),

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setMode: (mode) => set((s) => ({ modes: s.modes.map((m) => (m.id === mode.id ? mode : m)) })),
      addMode: (name) =>
        set((s) => {
          const base = s.modes.find((m) => m.id === s.activeModeId) ?? s.modes[0];
          const mode = {
            ...base,
            id: uid(),
            name,
            blocks: base.blocks.map((b) => ({ ...b, id: uid() })),
          };
          return { modes: [...s.modes, mode], activeModeId: mode.id };
        }),
      deleteMode: (id) =>
        set((s) => {
          if (s.modes.length < 2) return s;
          const modes = s.modes.filter((m) => m.id !== id);
          return { modes, activeModeId: s.activeModeId === id ? modes[0].id : s.activeModeId };
        }),
      setActiveMode: (id) => set({ activeModeId: id }),

      importData: (json) => {
        try {
          const d = JSON.parse(json) as Partial<Data> & { app?: string };
          const valid =
            d.app === 'dayslip' &&
            Array.isArray(d.tasks) &&
            d.tasks.every(
              (t) =>
                typeof t?.id === 'string' &&
                typeof t.title === 'string' &&
                /^\d{4}-\d{2}-\d{2}$/.test(t.date),
            ) &&
            Array.isArray(d.modes) &&
            d.modes.length > 0 &&
            typeof d.settings === 'object';
          if (!valid) return false;
          set({
            tasks: d.tasks!,
            modes: d.modes!,
            settings: { ...get().settings, ...d.settings },
            activeModeId: d.modes!.some((m) => m.id === d.activeModeId)
              ? d.activeModeId!
              : d.modes![0].id,
            firstDay: d.firstDay ?? get().firstDay,
            rolled: d.rolled ?? {},
            lastPlan: null,
          });
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'dayslip',
      version: 1,
      storage: createJSONStorage(() => storage),
      partialize: (s) => {
        const { tasks, settings, modes, activeModeId, firstDay, lastSeen, rolled, lastPlan } = s;
        return { tasks, settings, modes, activeModeId, firstDay, lastSeen, rolled, lastPlan };
      },
    },
  ),
);

export const exportData = () => {
  const { tasks, settings, modes, activeModeId, firstDay, rolled } = useStore.getState();
  return JSON.stringify(
    { app: 'dayslip', version: 1, tasks, settings, modes, activeModeId, firstDay, rolled },
    null,
    2,
  );
};

export const useActiveMode = () =>
  useStore((s) => s.modes.find((m) => m.id === s.activeModeId) ?? s.modes[0]);

/** Everything formatting needs, resolved from settings and the browser. */
export function useLocale() {
  const s = useStore(
    useShallow((st) => ({
      lang: st.settings.lang,
      hour12: st.settings.hour12,
      calendar: st.settings.secondaryCalendar,
      weekStartsOn: st.settings.weekStartsOn,
      workDays: st.settings.workDays,
      name: st.settings.name,
    })),
  );
  const locale = localeFor(s.lang);
  return { ...s, locale, weekStartsOn: s.weekStartsOn ?? localeWeekStart(locale) };
}
