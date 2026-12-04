import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMemo, useState, type KeyboardEventHandler, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Icon } from '../../components/ui';
import { cx } from '../../lib/cx';
import { addDays, fmtDate, fmtDuration, fmtTime, weekday } from '../../lib/dates';
import { useActiveMode, useClock, useLocale, useStore } from '../../store';
import { notify } from '../../store/notice';
import type { FixedBlock, Task } from '../../types';
import { plan, topThree } from '../planner/schedule';
import { TaskEditor } from './TaskEditor';

/** When the last drag ended, so the click that ends a drag doesn't tick the task off */
let lastDragEnd = 0;
const PX_PER_MIN = 1.2;
const height = (min: number) => Math.max(52, min * PX_PER_MIN);

type Entry =
  | { kind: 'task'; task: Task; start: number; end: number }
  | { kind: 'block'; block: FixedBlock; start: number; end: number };

export default function Today() {
  const { t } = useTranslation();
  const { today, now } = useClock();
  // ?date=2026-12-24 opens and plans a future day; anything else shows today.
  const asked = useSearchParams()[0].get('date');
  const date = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked > today ? asked : today;
  const isToday = date === today;
  const navigate = useNavigate();
  const goTo = (d: string) => navigate(d <= today ? '/' : `/?date=${d}`);
  const { locale, hour12, calendar } = useLocale();
  const tasks = useStore((s) => s.tasks);
  const lastPlan = useStore((s) => s.lastPlan);
  const planDay = useStore((s) => s.planDay);
  const reorder = useStore((s) => s.reorder);
  const mode = useActiveMode();
  const [editing, setEditing] = useState<{ task: Task; steps?: boolean } | null>(null);
  const [showMoved, setShowMoved] = useState(false);
  // After you drag unplanned tasks, planning keeps your order instead of sorting by priority
  const [ownOrder, setOwnOrder] = useState(false);
  const sensors = useSensors(
    // The whole task drags: a mouse after a few pixels (so a click still ticks it off),
    // a finger after a short hold (so a swipe still scrolls the page).
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const day = useMemo(() => tasks.filter((x) => x.date === date), [tasks, date]);
  const top = useMemo(() => topThree(day), [day]);
  const scheduled = day.filter((x) => x.start !== null);
  const unplanned = day.filter((x) => x.start === null).sort((a, b) => a.order - b.order);
  const unplannedIds = unplanned.filter((x) => !x.done).map((x) => x.id);
  const openScheduled = scheduled.filter((x) => !x.done);
  const wd = weekday(date);
  const blocks = mode.blocks.filter((b) => b.days.includes(wd));

  const free = plan({
    tasks: openScheduled.map((x) => ({ ...x, time: x.start })),
    blocks: mode.blocks,
    weekday: wd,
    dayStart: mode.dayStart,
    dayEnd: mode.dayEnd,
    from: isToday ? now : 0,
    buffer: 0,
  }).freeMinutes;

  const entries: Entry[] = [
    ...scheduled.map((task): Entry => ({
      kind: 'task',
      task,
      start: task.start!,
      end: task.start! + task.duration,
    })),
    ...(scheduled.length ? blocks : []).map((block): Entry => ({
      kind: 'block',
      block,
      start: block.start,
      end: block.start + block.duration,
    })),
  ].sort((a, b) => a.start - b.start);
  // In the order they appear on the timeline, so a drop lands where it looks like it will
  const draggable = scheduled
    .filter((x) => !x.done && x.time === null)
    .sort((a, b) => a.start! - b.start!)
    .map((x) => x.id);
  const titleOf = (id: unknown) => tasks.find((x) => x.id === id)?.title ?? '';

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    lastDragEnd = Date.now();
    if (!over || active.id === over.id) return;
    // A planned task re-plans the day in the new order; an unplanned one just takes its new place,
    // and "Plan my day" then follows that order.
    for (const [list, replan] of [
      [draggable, true],
      [unplannedIds, false],
    ] as const) {
      const from = list.indexOf(String(active.id));
      const to = list.indexOf(String(over.id));
      if (from >= 0 && to >= 0) {
        reorder(arrayMove([...list], from, to), date, replan);
        if (!replan) setOwnOrder(true);
        return;
      }
    }
  };

  const time = (m: number) => fmtTime(m, locale, hour12);
  const moveDay =
    lastPlan &&
    (lastPlan.movedTo === addDays(today, 1)
      ? t('day.toTomorrow')
      : fmtDate(lastPlan.movedTo, locale, { weekday: 'long' }));
  const allDone = day.length > 0 && day.every((x) => x.done);

  // Timeline rows: tasks and fixed blocks in time order, free stretches between them, and the now line.
  const rows: ReactNode[] = [];
  let prevEnd: number | null = null;
  let nowShown =
    !isToday || now < mode.dayStart || now > Math.max(mode.dayEnd, entries.at(-1)?.end ?? 0);
  entries.forEach((e) => {
    if (!nowShown && e.start > now) {
      rows.push(<NowLine key="now" label={t('today.now')} />);
      nowShown = true;
    }
    if (prevEnd !== null && e.start - prevEnd >= 20)
      rows.push(
        <li
          key={`gap-${e.start}`}
          className="grid grid-cols-[4.5rem_1fr] gap-3"
          style={{ height: Math.min(80, (e.start - prevEnd) * 0.6) }}
        >
          <span />
          <span className="self-center text-xs text-graphite-soft">
            {t('today.gap', { time: fmtDuration(e.start - prevEnd, locale, 'long') })}
          </span>
        </li>,
      );
    rows.push(
      e.kind === 'task' ? (
        <TaskRow
          key={e.task.id}
          task={e.task}
          top={top.has(e.task.id)}
          draggable={draggable.includes(e.task.id)}
          label={time(e.start)}
          onEdit={(steps) => setEditing({ task: e.task, steps })}
        />
      ) : (
        <li key={e.block.id} className="grid grid-cols-[4.5rem_1fr] gap-3 border-t border-rule">
          <time className="tnum pt-2 text-xs text-graphite-soft">{time(e.start)}</time>
          <div
            className="mt-1 rounded-sm bg-hatch px-3 py-2 text-sm text-graphite-soft"
            style={{ minHeight: height(e.block.duration) }}
          >
            <span className="bg-paper px-1">
              {e.block.name}, {time(e.start)}–{time(e.end)}
            </span>
          </div>
        </li>
      ),
    );
    prevEnd = Math.max(prevEnd ?? 0, e.end);
  });
  if (!nowShown && now <= mode.dayEnd) rows.push(<NowLine key="now" label={t('today.now')} />);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      onDragCancel={() => (lastDragEnd = Date.now())}
      accessibility={{
        screenReaderInstructions: { draggable: t('dnd.instructions') },
        announcements: {
          onDragStart: ({ active }) => t('dnd.start', { title: titleOf(active.id) }),
          onDragOver: ({ active, over }) =>
            over
              ? t('dnd.over', {
                  title: titleOf(active.id),
                  pos: draggable.indexOf(String(over.id)) + 1,
                })
              : undefined,
          onDragEnd: ({ active }) => t('dnd.end', { title: titleOf(active.id) }),
          onDragCancel: ({ active }) => t('dnd.cancel', { title: titleOf(active.id) }),
        },
      }}
    >
      <div className="space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-xl">
              {fmtDate(date, locale, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                ...(isToday ? {} : { year: 'numeric' }),
              })}
            </h1>
            {calendar && (
              <p className="text-sm text-graphite-soft">
                {fmtDate(
                  date,
                  locale,
                  { day: 'numeric', month: 'long', year: 'numeric' },
                  calendar,
                )}
              </p>
            )}
            {day.length > 0 && (
              <p className="text-sm text-graphite-soft">
                {t('today.summary', {
                  planned: t('today.planned', { count: openScheduled.length }),
                  free:
                    free > 0
                      ? t('today.free', { time: fmtDuration(free, locale, 'long') })
                      : t('today.noFree'),
                })}
              </p>
            )}
          </div>
          <Link
            to="/settings"
            aria-label={t('today.settings')}
            className="grid size-11 place-items-center text-graphite-soft lg:hidden"
          >
            <Icon name="gear" />
          </Link>
        </header>

        <nav
          aria-label={t('today.days')}
          className="-mt-3 flex flex-wrap items-center gap-x-1 gap-y-2 text-sm"
        >
          <button
            type="button"
            disabled={isToday}
            onClick={() => goTo(addDays(date, -1))}
            aria-label={t('today.prevDay')}
            className="grid size-11 place-items-center disabled:opacity-30"
          >
            <Icon name="back" />
          </button>
          <button
            type="button"
            onClick={() => goTo(addDays(date, 1))}
            aria-label={t('today.nextDay')}
            className="grid size-11 place-items-center"
          >
            <Icon name="forward" />
          </button>
          <label className="flex items-center gap-2">
            <span className="sr-only">{t('today.pickDay')}</span>
            <input
              type="date"
              className="field min-h-11 w-auto py-1"
              min={today}
              value={date}
              onChange={(e) => e.target.value && goTo(e.target.value)}
            />
          </label>
          {!isToday && (
            <Link
              to="/"
              className="inline-flex min-h-11 items-center px-2 underline decoration-rule underline-offset-4"
            >
              {t('today.backToday')}
            </Link>
          )}
          {!isToday && day.length > 0 && (
            <Link
              to={`/receipt/${date}`}
              className="inline-flex min-h-11 items-center px-2 underline decoration-rule underline-offset-4"
            >
              {t('today.printPlan')}
            </Link>
          )}
        </nav>

        {lastPlan?.date === date && (
          <section
            aria-live="polite"
            className="max-w-measure border-s-2 border-graphite ps-3 text-sm"
          >
            <p>
              {t('today.result', {
                tasks: fmtDuration(lastPlan.taskMinutes, locale, 'long'),
                free: fmtDuration(lastPlan.freeMinutes, locale, 'long'),
              })}{' '}
              {lastPlan.moved.length
                ? t('today.moved', { count: lastPlan.moved.length, day: moveDay })
                : t('today.fits')}{' '}
              {lastPlan.conflicts > 0 && t('today.conflict', { count: lastPlan.conflicts })}
            </p>
            {lastPlan.moved.length > 0 && (
              <>
                <Button
                  className="-ms-2"
                  aria-expanded={showMoved}
                  onClick={() => setShowMoved(!showMoved)}
                >
                  {showMoved ? t('today.hideMoved') : t('today.seeMoved')}
                </Button>
                {showMoved && (
                  <ul className="list-inside list-disc text-graphite-soft">
                    {lastPlan.moved.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        )}

        {day.length === 0 && (
          <section className="space-y-3 py-8">
            <p className="text-lg">{isToday ? t('today.empty') : t('today.emptyFuture')}</p>
            <Link
              to="/dump"
              className="inline-flex min-h-11 items-center rounded bg-graphite px-4 font-semibold text-paper"
            >
              {t('today.emptyAction')}
            </Link>
          </section>
        )}

        {allDone && (
          <section className="space-y-3">
            <p className="text-lg">{t('today.allDone')}</p>
            <Link
              to="/receipt"
              className="inline-flex min-h-11 items-center rounded bg-graphite px-4 font-semibold text-paper"
            >
              {t('today.allDoneAction')}
            </Link>
          </section>
        )}

        {unplanned.some((x) => !x.done) && (
          <section className="space-y-3">
            <p>{t('today.unplanned', { count: unplanned.filter((x) => !x.done).length })}</p>
            <Button variant="primary" onClick={() => planDay(ownOrder, date)}>
              {isToday ? t('today.plan') : t('today.planThis')}
            </Button>
          </section>
        )}

        {unplanned.length > 0 && (
          <SortableContext items={unplannedIds} strategy={verticalListSortingStrategy}>
            <ul className="space-y-2">
              {unplanned.map((x) => (
                <TaskRow
                  key={x.id}
                  task={x}
                  top={top.has(x.id)}
                  draggable={unplannedIds.includes(x.id)}
                  onEdit={(steps) => setEditing({ task: x, steps })}
                />
              ))}
            </ul>
          </SortableContext>
        )}

        {entries.length > 0 && (
          <SortableContext items={draggable} strategy={verticalListSortingStrategy}>
            <ol aria-label={t('today.timeline')} className="border-b border-rule">
              {rows}
            </ol>
          </SortableContext>
        )}

        {editing && (
          <TaskEditor
            task={tasks.find((x) => x.id === editing.task.id) ?? editing.task}
            focusSteps={editing.steps}
            onClose={() => setEditing(null)}
          />
        )}
      </div>
    </DndContext>
  );
}

function NowLine({ label }: { label: string }) {
  return (
    <li aria-hidden="true" className="grid grid-cols-[4.5rem_1fr] items-center gap-3 py-1">
      <span className="text-xs font-semibold text-stamp">{label}</span>
      <span className="h-0.5 bg-stamp" />
    </li>
  );
}

function TaskRow({
  task,
  top,
  draggable = false,
  label,
  onEdit,
}: {
  task: Task;
  top: boolean;
  draggable?: boolean;
  /** The start time, shown in the gutter on the timeline */
  label?: string;
  onEdit: (steps?: boolean) => void;
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { today } = useClock();
  const toggleDone = useStore((s) => s.toggleDone);
  const updateTask = useStore((s) => s.updateTask);
  const deleteTask = useStore((s) => s.deleteTask);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !draggable,
  });
  // Pointer and touch start a drag anywhere on the block; the keyboard only from the grip,
  // so Enter and Space on the task itself still tick it off.
  const { onKeyDown: dragKeys, ...dragPointer } = (draggable ? listeners : undefined) ?? {};
  const stepsDone = task.steps.filter((s) => s.done).length;
  const meta = top ? 'text-sticky-ink' : 'text-graphite-soft';

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx(
        label !== undefined && 'grid grid-cols-[4.5rem_1fr] gap-3 border-t border-rule',
        'relative',
        isDragging && 'z-10',
      )}
    >
      {label !== undefined && (
        // A time you chose is in your ink; a time the planner chose is printed.
        <time
          className={cx(
            'tnum pt-2 text-xs',
            task.time !== null ? 'text-ballpoint' : 'text-graphite-soft',
          )}
        >
          {label}
        </time>
      )}
      <div className="py-1">
        <div
          className={cx(
            'flex rounded-sm',
            top ? 'border-2 border-sticky bg-sticky text-sticky-ink' : 'border-2 border-graphite',
            draggable && 'cursor-grab select-none active:cursor-grabbing',
            isDragging && 'shadow-lift',
          )}
          style={{ minHeight: label === undefined ? 52 : height(task.duration) }}
          {...dragPointer}
        >
          <button
            type="button"
            aria-pressed={task.done}
            // A drag ends with a click on the same block; don't count that as ticking it off
            onClick={() => Date.now() - lastDragEnd > 300 && toggleDone(task.id)}
            className="flex min-w-0 flex-1 flex-col items-start gap-0.5 px-3 py-2 text-start"
          >
            <span
              className={cx(
                'strike',
                top && 'font-semibold',
                task.done && !top && 'text-graphite-soft',
              )}
              data-done={task.done}
            >
              {task.title}
            </span>
            <span className={cx('flex flex-wrap gap-x-3 text-xs', meta)}>
              <span>{fmtDuration(task.duration, locale)}</span>
              {task.tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
              {task.rollovers > 0 && <span>{t('today.rolled', { count: task.rollovers })}</span>}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onEdit()}
            aria-label={t('today.edit', { title: task.title })}
            className={cx('grid w-11 place-items-center', meta)}
          >
            <Icon name="more" />
          </button>
          {draggable && (
            <button
              type="button"
              {...attributes}
              onKeyDown={dragKeys as KeyboardEventHandler<HTMLButtonElement> | undefined}
              aria-label={t('today.drag', { title: task.title })}
              className={cx('grid w-11 cursor-grab touch-none place-items-center', meta)}
            >
              <Icon name="grip" />
            </button>
          )}
        </div>

        {task.steps.length > 0 && (
          <details className="ps-3 text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center text-graphite-soft">
              {t('today.steps', { done: stepsDone, total: task.steps.length })}
            </summary>
            <ul className="space-y-1 pb-2">
              {task.steps.map((s) => (
                <li key={s.id}>
                  <label className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      className="size-5 accent-graphite"
                      checked={s.done}
                      onChange={() =>
                        updateTask(task.id, {
                          steps: task.steps.map((x) =>
                            x.id === s.id ? { ...x, done: !x.done } : x,
                          ),
                        })
                      }
                    />
                    <span className="strike" data-done={s.done}>
                      {s.title}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        )}

        {task.rollovers >= 3 && !task.done && (
          <div className="flex flex-wrap items-center gap-x-2 ps-3 pt-1 text-sm">
            <p className="me-1">{t('today.offer', { count: task.rollovers })}</p>
            <Button onClick={() => updateTask(task.id, { date: today, priority: 2, rollovers: 0 })}>
              {t('today.doToday')}
            </Button>
            <Button
              onClick={() => {
                updateTask(task.id, { rollovers: 0 });
                onEdit(true);
              }}
            >
              {t('today.breakDown')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                deleteTask(task.id);
                notify(t('today.deleted'));
              }}
            >
              {t('today.delete')}
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
