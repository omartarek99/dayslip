import JsBarcode from 'jsbarcode';
import { useEffect, useRef, type ReactNode } from 'react';
import { SITE } from '../../config';
import { daysBetween, fmtDate, fmtTime } from '../../lib/dates';
import i18n, { LANGS, localeFor } from '../../lib/i18n';
import type { Lang, SecondaryCalendar } from '../../types';
import type { Paper, ReceiptData } from './buildReceipt';

export interface ReceiptProps {
  data: ReceiptData;
  lang: Lang;
  paper: Paper;
  name: string;
  showDurations: boolean;
  showRolled: boolean;
  hour12: boolean | null;
  calendar: SecondaryCalendar | null;
  printedAt: number;
}

function Barcode({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (ref.current)
      JsBarcode(ref.current, value, {
        format: 'CODE128',
        displayValue: false,
        margin: 0,
        height: 54,
        width: 2,
        lineColor: 'currentColor',
        background: 'transparent',
      });
  }, [value]);
  return <svg ref={ref} aria-hidden="true" className="mx-auto block" />;
}

const Row = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <div className="flex justify-between gap-4">
    <dt>{label}:</dt>
    <dd className="tnum text-end">{children}</dd>
  </div>
);
const Rule = () => <hr className="my-2 border-0 border-t border-dashed border-current" />;

/** A till slip on crumpled paper: all caps, quantity / task / time columns, dashed rules.
 *  Printed in its own language and direction, whatever the app is set to. */
export function Receipt({
  data,
  lang,
  paper,
  name,
  showDurations,
  showRolled,
  hour12,
  calendar,
  printedAt,
}: ReceiptProps) {
  const t = i18n.getFixedT(lang);
  const locale = localeFor(lang);
  const nf = new Intl.NumberFormat(locale);
  const nf2 = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });
  // Times read like a till's amounts: 0:45, 1:30
  const clock = (min: number) => `${nf.format(Math.floor(min / 60))}:${nf2.format(min % 60)}`;
  const day = { day: 'numeric', month: 'long', year: 'numeric' } as const;
  const date =
    data.from === data.to
      ? fmtDate(data.to, locale, { weekday: 'long', ...day })
      : new Intl.DateTimeFormat(locale, { ...day, timeZone: 'UTC' }).formatRange(
          new Date(`${data.from}T12:00:00Z`),
          new Date(`${data.to}T12:00:00Z`),
        );
  const closing = t('receipt.closing', { returnObjects: true }) as string[];
  const plan = data.plan;
  const line = plan
    ? t('receipt.planClosing')
    : closing[Math.abs(daysBetween('2026-01-01', data.to)) % closing.length];
  // A plan lists start times in the first column, so it needs room for "10:30 AM"
  // Whole class names so Tailwind can see them (it cannot read names built from variables)
  const cols = plan
    ? showDurations
      ? 'grid grid-cols-[5.4rem_1fr_auto] gap-x-3'
      : 'grid grid-cols-[5.4rem_1fr] gap-x-3'
    : showDurations
      ? 'grid grid-cols-[3.2rem_1fr_auto] gap-x-3'
      : 'grid grid-cols-[3.2rem_1fr] gap-x-3';

  return (
    <article
      data-paper={paper}
      lang={lang}
      dir={LANGS[lang].dir}
      className="receipt-paper w-[min(352px,calc(100vw-16px))] px-6 pb-7 pt-8 font-receipt text-r-sm uppercase text-receipt-ink"
    >
      <header className="text-center">
        <p className="font-receipt-head text-r-lg font-bold tracking-tight" dir="ltr">
          {t('app.name')}
        </p>
        <p className="mt-1 text-r-md">{t(`receipt.kind.${plan ? 'plan' : data.period}`)}</p>
      </header>

      <div className="mt-7">
        <p>
          {name ? t('receipt.for', { n: data.number, name }) : t('receipt.no', { n: data.number })}
        </p>
        <p>{date}</p>
        {calendar && <p>{fmtDate(data.to, locale, day, calendar)}</p>}
        <p>
          {t('receipt.printed')}: {fmtTime(printedAt, locale, hour12)}
        </p>
      </div>

      <Rule />
      <div className={cols}>
        <span>{t(plan ? 'receipt.at' : 'receipt.qty')}</span>
        <span>{t('receipt.item')}</span>
        {showDurations && <span className="text-end">{t('receipt.amt')}</span>}
      </div>
      <Rule />
      <ol className="space-y-1">
        {data.items.map((item, i) => (
          <li key={i} className={cols}>
            <span className="tnum">
              {plan
                ? item.start != null
                  ? fmtTime(item.start, locale, hour12)
                  : t('receipt.anyTime')
                : nf2.format(Math.max(1, item.qty))}
            </span>
            <span className="min-w-0 break-words">{item.title}</span>
            {showDurations && <span className="tnum text-end">{clock(item.minutes)}</span>}
          </li>
        ))}
      </ol>
      <Rule />

      {plan ? (
        <dl>
          <Row label={t('receipt.planned')}>{nf.format(data.items.length)}</Row>
          {showDurations && <Row label={t('receipt.plannedTime')}>{clock(data.focus)}</Row>}
          {showDurations && <Row label={t('receipt.freeTime')}>{clock(plan.free)}</Row>}
        </dl>
      ) : (
        <dl>
          <Row label={t('receipt.done')}>{nf.format(data.items.length)}</Row>
          {showDurations && <Row label={t('receipt.focus')}>{clock(data.focus)}</Row>}
          <Row label={t('receipt.priorities')}>
            {t('receipt.of', { done: data.prioritiesDone, total: data.prioritiesTotal })}
          </Row>
          {showRolled && (
            <Row
              label={t(data.period === 'today' ? 'receipt.rolledToday' : 'receipt.rolledPeriod')}
            >
              {nf.format(data.rolled)}
            </Row>
          )}
          <Row label={t('receipt.streak')}>{t('receipt.days', { count: data.streak })}</Row>
        </dl>
      )}

      {data.priorities.length > 0 && (
        <>
          <Rule />
          <ul>
            {data.priorities.map((p, i) => (
              <li key={i} className="flex gap-2">
                <span className="shrink-0" dir="ltr">
                  {p.done ? '[x]' : '[ ]'}
                </span>
                <span>{p.title}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {showRolled && data.period === 'today' && data.leftovers.length > 0 && (
        <>
          <Rule />
          <p>{t('receipt.leftovers')}:</p>
          <ul>
            {data.leftovers.map((l, i) => (
              <li key={i} className="ps-[3.95rem]">
                {l}
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="mt-7 text-center text-r-md">{line}</p>
      <div className="mt-4">
        <Barcode value={`${data.to.replace(/-/g, '')}${data.number}`} />
      </div>
      <p className="mt-1 text-center normal-case" dir="ltr">
        {SITE}
        {lang === 'ar' ? '/ar' : ''}
      </p>
    </article>
  );
}
