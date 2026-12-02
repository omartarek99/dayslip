import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/ui';
import { cx } from '../../lib/cx';
import { addDays, fmtDate, fmtDuration, weekday, weekStart } from '../../lib/dates';
import { useActiveMode, useClock, useLocale, useStore } from '../../store';

export default function Week() {
  const { t } = useTranslation();
  const { today } = useClock();
  const { locale, weekStartsOn, workDays } = useLocale();
  const tasks = useStore((s) => s.tasks);
  const mode = useActiveMode();
  const [offset, setOffset] = useState(0);
  const start = addDays(weekStart(today, weekStartsOn), offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const range = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).formatRange(new Date(`${days[0]}T12:00:00Z`), new Date(`${days[6]}T12:00:00Z`));

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl">{t('week.title')}</h1>
          <p className="text-sm text-graphite-soft">{range}</p>
        </div>
        <div className="flex">
          <button
            type="button"
            className="grid size-11 place-items-center"
            aria-label={t('week.prev')}
            onClick={() => setOffset(offset - 1)}
          >
            <Icon name="back" />
          </button>
          <button
            type="button"
            className="grid size-11 place-items-center"
            aria-label={t('week.next')}
            onClick={() => setOffset(offset + 1)}
          >
            <Icon name="forward" />
          </button>
        </div>
      </header>

      <ol className="divide-y divide-rule border-y border-rule">
        {days.map((d) => {
          const wd = weekday(d);
          const list = tasks.filter((x) => x.date === d);
          const planned = list.filter((x) => !x.done).reduce((m, x) => m + x.duration, 0);
          const blocked = mode.blocks
            .filter((b) => b.days.includes(wd))
            .reduce((m, b) => m + b.duration, 0);
          const free = Math.max(0, mode.dayEnd - mode.dayStart - blocked);
          const load = free ? planned / free : planned ? 2 : 0;
          const level = load > 1 ? 'overloaded' : load >= 0.5 ? 'balanced' : 'light';
          const label = !list.length
            ? workDays.includes(wd)
              ? t('week.nothing')
              : t('week.off')
            : t(`week.${level}`);
          return (
            <li key={d}>
              <details>
                <summary className="grid min-h-14 cursor-pointer grid-cols-[6.5rem_1fr_auto] items-center gap-3 py-2">
                  <span className={cx('text-sm', d === today && 'font-semibold')}>
                    {fmtDate(d, locale, { weekday: 'short', day: 'numeric' })}
                  </span>
                  <span className="relative h-2 rounded-full bg-rule/50" aria-hidden="true">
                    <span
                      className={cx(
                        'absolute inset-y-0 start-0 rounded-full',
                        level === 'overloaded' ? 'bg-stamp' : 'bg-graphite',
                      )}
                      style={{ width: `${Math.min(1, load) * 100}%` }}
                    />
                  </span>
                  <span
                    className={cx(
                      'text-end text-sm',
                      level === 'overloaded' && list.length ? 'text-stamp' : 'text-graphite-soft',
                    )}
                  >
                    {label}
                    {list.length > 0 && (
                      <span className="block text-xs text-graphite-soft">
                        {t('week.load', {
                          planned: fmtDuration(planned, locale),
                          free: fmtDuration(free, locale),
                        })}
                      </span>
                    )}
                  </span>
                </summary>
                {list.length > 0 && (
                  <ul className="space-y-1 pb-3 ps-[7.25rem] text-sm">
                    {list.map((x) => (
                      <li
                        key={x.id}
                        className={cx('strike w-fit', x.done && 'text-graphite-soft')}
                        data-done={x.done}
                      >
                        {x.title}
                      </li>
                    ))}
                  </ul>
                )}
                {d >= today && (
                  <Link
                    to={d === today ? '/' : `/?date=${d}`}
                    className="mb-3 ms-[7.25rem] inline-flex min-h-11 items-center text-sm underline decoration-rule underline-offset-4"
                  >
                    {t('week.planDay')}
                  </Link>
                )}
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
