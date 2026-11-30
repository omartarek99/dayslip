import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui';
import { fromHHMM, hhmm } from '../../lib/dates';
import { useStore } from '../../store';
import { notify } from '../../store/notice';
import type { ParsedTask, Priority } from '../../types';
import { useParseContext } from './hooks';
import { parseDump } from './parser';

export default function BrainDump() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const ctx = useParseContext();
  const addTasks = useStore((s) => s.addTasks);
  const [text, setText] = useState('');
  const [rows, setRows] = useState<ParsedTask[] | null>(null);
  const [error, setError] = useState('');

  const organize = () => {
    const parsed = parseDump(text, ctx);
    if (!parsed.length) return setError(t('dump.empty'));
    setError('');
    setRows(parsed);
  };
  const edit = (i: number, patch: Partial<ParsedTask>) =>
    setRows((r) => r && r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const save = () => {
    const keep = (rows ?? []).filter((r) => r.title.trim());
    addTasks(keep);
    notify(t('dump.saved', { count: keep.length }));
    navigate('/');
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-xl">{t('dump.title')}</h1>
        <p className="max-w-measure text-graphite-soft">{t('dump.intro')}</p>
      </header>

      {!rows ? (
        <>
          <label htmlFor="dump" className="sr-only">
            {t('dump.label')}
          </label>
          <textarea
            id="dump"
            className="ruled field field-pen min-h-[50dvh] resize-y"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('dump.placeholder')}
            aria-describedby="dump-help"
            spellCheck
          />
          <p id="dump-help" className="max-w-measure text-sm text-graphite-soft">
            {t('dump.help')}
          </p>
          {error && (
            <p role="alert" className="text-sm text-stamp">
              {error}
            </p>
          )}
          <Button variant="primary" onClick={organize}>
            {t('dump.organize')}
          </Button>
        </>
      ) : (
        <>
          <p aria-live="polite">{t('dump.found', { count: rows.length })}</p>
          <ul className="divide-y divide-rule border-y border-rule">
            {rows.map((r, i) => (
              <li key={i} className="space-y-2 py-3">
                <div className="flex items-center gap-2">
                  <input
                    className="field flex-1 font-semibold"
                    aria-label={t('editor.what')}
                    value={r.title}
                    onChange={(e) => edit(i, { title: e.target.value })}
                  />
                  <Button
                    variant="danger"
                    aria-label={t('dump.removeLabel', { title: r.title })}
                    onClick={() => setRows(rows.filter((_, j) => j !== i))}
                  >
                    {t('dump.remove')}
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="text-xs text-graphite-soft">
                    {t('editor.day')}
                    <input
                      type="date"
                      className="field mt-0.5"
                      value={r.date}
                      onChange={(e) => edit(i, { date: e.target.value || r.date })}
                    />
                  </label>
                  <label className="text-xs text-graphite-soft">
                    {t('editor.time')}
                    <input
                      type="time"
                      className="field mt-0.5"
                      value={r.time === null ? '' : hhmm(r.time)}
                      title={r.time === null ? t('dump.anyTime') : undefined}
                      onChange={(e) => edit(i, { time: fromHHMM(e.target.value) })}
                    />
                  </label>
                  <label className="text-xs text-graphite-soft">
                    {t('editor.length')}
                    <input
                      type="number"
                      inputMode="numeric"
                      min={5}
                      max={720}
                      step={5}
                      className="field tnum mt-0.5"
                      value={r.duration}
                      onChange={(e) =>
                        edit(i, {
                          duration: Math.min(720, Math.max(5, Number(e.target.value) || 30)),
                        })
                      }
                    />
                  </label>
                  <label className="text-xs text-graphite-soft">
                    {t('editor.priority')}
                    <select
                      className="field mt-0.5"
                      value={r.priority}
                      onChange={(e) => edit(i, { priority: Number(e.target.value) as Priority })}
                    >
                      {[0, 1, 2].map((p) => (
                        <option key={p} value={p}>
                          {t(`editor.p${p}`)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {(r.tags.length > 0 || r.recurrence) && (
                  <p className="flex flex-wrap gap-x-3 text-xs text-graphite-soft">
                    {r.tags.map((tag) => (
                      <span key={tag}>#{tag}</span>
                    ))}
                    {r.recurrence && <span>{t(`editor.r_${r.recurrence}`)}</span>}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={save} disabled={!rows.length}>
              {t('dump.save', { count: rows.length })}
            </Button>
            <Button onClick={() => setRows(null)}>{t('dump.edit')}</Button>
          </div>
        </>
      )}
    </div>
  );
}
