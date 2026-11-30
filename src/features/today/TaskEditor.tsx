import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Icon } from '../../components/ui';
import { fromHHMM, hhmm } from '../../lib/dates';
import { uid, useStore } from '../../store';
import { notify } from '../../store/notice';
import type { Priority, Recurrence, Task } from '../../types';

const REPEATS = ['none', 'daily', 'workdays', 'weekly', 'monthly'] as const;

/** Edit a task, or break it into steps. A native <dialog>: focus trap, Escape and backdrop come free. */
export function TaskEditor({
  task,
  focusSteps,
  onClose,
}: {
  task: Task;
  focusSteps?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const stepInput = useRef<HTMLInputElement>(null);
  const updateTask = useStore((s) => s.updateTask);
  const deleteTask = useStore((s) => s.deleteTask);
  const [d, setD] = useState({
    title: task.title,
    date: task.date,
    time: task.time === null ? '' : hhmm(task.time),
    duration: String(task.duration),
    priority: task.priority,
    tags: task.tags.join(' '),
    repeat: task.recurrence ?? 'none',
    steps: task.steps,
  });
  const [step, setStep] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    ref.current?.showModal();
    if (focusSteps) stepInput.current?.focus();
  }, [focusSteps]);

  const close = () => ref.current?.close();

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!d.title.trim()) return setError(t('editor.titleRequired'));
    updateTask(task.id, {
      title: d.title.trim(),
      date: d.date || task.date,
      time: fromHHMM(d.time),
      duration: Math.min(720, Math.max(5, Number(d.duration) || 30)),
      priority: d.priority,
      tags: d.tags
        .split(/\s+/)
        .map((x) => x.replace(/^#/, ''))
        .filter(Boolean),
      recurrence: d.repeat === 'none' ? null : (d.repeat as Recurrence),
      steps: d.steps,
    });
    notify(t('editor.saved'));
    close();
  };

  const addStep = () => {
    if (!step.trim()) return;
    setD({ ...d, steps: [...d.steps, { id: uid(), title: step.trim(), done: false }] });
    setStep('');
    stepInput.current?.focus();
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="editor-title"
      className="w-[min(32rem,calc(100%-2rem))] rounded-md bg-paper p-0 text-graphite shadow-sheet backdrop:bg-desk/60"
    >
      <form onSubmit={save} className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 id="editor-title" className="text-lg font-semibold">
            {t('editor.title')}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label={t('editor.cancel')}
            className="grid size-11 place-items-center"
          >
            <Icon name="close" />
          </button>
        </div>
        <Field label={t('editor.what')}>
          <input
            className="field"
            value={d.title}
            onChange={(e) => setD({ ...d, title: e.target.value })}
          />
        </Field>
        {error && <p className="text-sm text-stamp">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('editor.day')}>
            <input
              type="date"
              className="field"
              value={d.date}
              onChange={(e) => setD({ ...d, date: e.target.value })}
            />
          </Field>
          <Field label={t('editor.time')} hint={t('editor.timeHint')}>
            <input
              type="time"
              className="field"
              value={d.time}
              onChange={(e) => setD({ ...d, time: e.target.value })}
            />
          </Field>
          <Field label={t('editor.length')}>
            <input
              type="number"
              inputMode="numeric"
              min={5}
              max={720}
              step={5}
              className="field tnum"
              value={d.duration}
              onChange={(e) => setD({ ...d, duration: e.target.value })}
            />
          </Field>
          <Field label={t('editor.priority')}>
            <select
              className="field"
              value={d.priority}
              onChange={(e) => setD({ ...d, priority: Number(e.target.value) as Priority })}
            >
              {[0, 1, 2].map((p) => (
                <option key={p} value={p}>
                  {t(`editor.p${p}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('editor.tags')} hint={t('editor.tagsHint')}>
            <input
              className="field"
              value={d.tags}
              onChange={(e) => setD({ ...d, tags: e.target.value })}
            />
          </Field>
          <Field label={t('editor.repeat')}>
            <select
              className="field"
              value={d.repeat}
              onChange={(e) => setD({ ...d, repeat: e.target.value as typeof d.repeat })}
            >
              {REPEATS.map((r) => (
                <option key={r} value={r}>
                  {t(`editor.r_${r}`)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <fieldset>
          <legend className="mb-1 text-sm text-graphite-soft">{t('editor.steps')}</legend>
          <ul className="space-y-1">
            {d.steps.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="size-5 accent-graphite"
                  checked={s.done}
                  aria-label={s.title}
                  onChange={() =>
                    setD({
                      ...d,
                      steps: d.steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)),
                    })
                  }
                />
                <span className="flex-1">{s.title}</span>
                <button
                  type="button"
                  className="grid size-11 place-items-center text-graphite-soft"
                  aria-label={t('editor.removeStep', { title: s.title })}
                  onClick={() => setD({ ...d, steps: d.steps.filter((x) => x.id !== s.id) })}
                >
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <input
              ref={stepInput}
              className="field flex-1"
              aria-label={t('editor.stepLabel')}
              value={step}
              onChange={(e) => setStep(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addStep();
                }
              }}
            />
            <Button onClick={addStep}>{t('editor.addStep')}</Button>
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button
            variant="danger"
            onClick={() => {
              deleteTask(task.id);
              notify(t('today.deleted'));
              close();
            }}
          >
            {t('editor.delete')}
          </Button>
          <Button type="submit" variant="primary">
            {t('editor.save')}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
