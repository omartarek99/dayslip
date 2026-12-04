import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { fmtDate, fmtDuration } from '../../lib/dates';
import { useLocale, useStore } from '../../store';
import type { ISODate } from '../../types';

/** Every day you finished something, newest first. Receipts are rebuilt from your tasks,
 *  so editing a past task changes its receipt too. */
export default function Archive() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const tasks = useStore((s) => s.tasks);

  const days = useMemo(() => {
    const byDay = new Map<ISODate, { count: number; minutes: number }>();
    for (const task of tasks) {
      if (!task.done || !task.doneAt) continue;
      const d = byDay.get(task.doneAt) ?? { count: 0, minutes: 0 };
      byDay.set(task.doneAt, { count: d.count + 1, minutes: d.minutes + task.duration });
    }
    return [...byDay].sort(([a], [b]) => b.localeCompare(a));
  }, [tasks]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-xl">{t('receipt.archiveTitle')}</h1>
        <Link
          to="/receipt"
          className="inline-flex min-h-11 items-center text-sm underline decoration-rule underline-offset-4"
        >
          {t('receipt.title')}
        </Link>
      </header>

      {days.length === 0 ? (
        <p className="text-lg">{t('receipt.archiveEmpty')}</p>
      ) : (
        <ol className="divide-y divide-rule border-y border-rule">
          {days.map(([day, { count, minutes }]) => (
            <li key={day}>
              <Link
                to={`/receipt/${day}`}
                className="flex min-h-14 items-center justify-between gap-4 py-2"
              >
                <span>
                  {fmtDate(day, locale, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <span className="tnum text-end text-sm text-graphite-soft">
                  {t('receipt.archiveRow', {
                    tasks: t('receipt.doneCount', { count }),
                    time: fmtDuration(minutes, locale),
                  })}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
