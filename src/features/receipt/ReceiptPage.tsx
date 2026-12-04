import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Button, Choice } from '../../components/ui';
import { cx } from '../../lib/cx';
import { LANGS, localeFor } from '../../lib/i18n';
import { downloadBlob } from '../../lib/storage';
import { weekday } from '../../lib/dates';
import { useActiveMode, useClock, useLocale, useStore } from '../../store';
import { plan } from '../planner/schedule';
import { firebaseConfigured, useAccount } from '../../store/account';
import { notify } from '../../store/notice';
import type { Lang } from '../../types';
import {
  buildPlanReceipt,
  buildReceipt,
  PAPERS,
  sampleReceipt,
  type Paper,
  type Period,
} from './buildReceipt';
import { printReceipt, receiptPng, shareOrDownload, type PrintSize } from './export';
import { Receipt } from './Receipt';

// Per-viewer conveniences only; the page works the same without storage.
const pref = {
  get: (k: string) => {
    try {
      return localStorage.getItem(`dayslip:${k}`);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(`dayslip:${k}`, v);
    } catch {
      /* not saved */
    }
  },
};

// The feed: a continuous ease-out that glides the paper to rest, with the same
// opening speed as the old stepped "thermal printer" ease (whose steps read as
// stutter). It runs on the Web Animations API: a `transform` animation with a
// cubic-bezier is played by the compositor, so the receipt mounting on the main
// thread at the same moment cannot make it drop frames.
const FEED_MS = 1200;
const FEED_EASE = 'cubic-bezier(0.25, 1, 0.5, 1)';
const FEED_FRAMES: Keyframe[] = [
  { transform: 'translateY(-100%)' },
  { transform: 'translateY(0)' },
];

const prefersReducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/** The one orchestrated moment: the receipt feeds out of the slot. Tap or press a key to skip. */
function Feed({ replay, children }: { replay: string; children: ReactNode }) {
  const { t } = useTranslation();
  const slip = useRef<HTMLDivElement>(null);
  const feeding = useRef<Animation | null>(null);
  const [running, setRunning] = useState(false);

  // A layout effect starts the feed before the browser paints, so the finished
  // receipt never flashes in place first.
  useLayoutEffect(() => {
    const el = slip.current;
    // No animation support (e.g. tests) or reduced motion: the receipt is simply there.
    if (!el || typeof el.animate !== 'function' || prefersReducedMotion()) return;
    const anim = el.animate(FEED_FRAMES, { duration: FEED_MS, easing: FEED_EASE });
    feeding.current = anim;
    setRunning(true);
    anim.finished.then(
      // Only the current feed may end the busy state: a replay cancels the old one
      // after the new one has already started.
      () => feeding.current === anim && setRunning(false),
      () => {
        /* cancelled by a replay or unmount */
      },
    );
    return () => {
      anim.cancel();
      if (feeding.current === anim) feeding.current = null;
      setRunning(false);
    };
  }, [replay]);

  useEffect(() => {
    if (!running) return;
    // Jump to the end; `finished` then resolves and clears the busy state.
    const skip = () => feeding.current?.finish();
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('pointerdown', skip, { once: true });
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [running]);

  return (
    <div className="overflow-hidden" aria-busy={running}>
      {/* Own layer while feeding, so the receipt's drop shadow is painted once, not every frame */}
      <div ref={slip} style={{ willChange: running ? 'transform' : undefined }}>
        {children}
      </div>
      {running && <span className="sr-only">{t('receipt.skip')}</span>}
    </div>
  );
}

export default function ReceiptPage() {
  const { t } = useTranslation();
  const { today, now } = useClock();
  const { lang, hour12, calendar, weekStartsOn, name } = useLocale();
  const tasks = useStore((s) => s.tasks);
  const firstDay = useStore((s) => s.firstDay);
  const rolled = useStore((s) => s.rolled);
  const [period, setPeriod] = useState<Period>('today');
  const [paper, setPaperState] = useState<Paper>(() =>
    (PAPERS as string[]).includes(pref.get('paper') ?? '')
      ? (pref.get('paper') as Paper)
      : 'greenbar',
  );
  const [rLang, setRLang] = useState<Lang>(lang);
  const [show, setShow] = useState({ name: true, durations: true, rolled: true });
  const [size, setSize] = useState<PrintSize>(() =>
    /-(US|CA|MX|PH)$/i.test(localeFor(lang)) ? 'letter' : 'a4',
  );
  const [sample, setSample] = useState(false);
  const [busy, setBusy] = useState(false);
  const capture = useRef<HTMLDivElement>(null);
  // /receipt/2026-11-28 reprints that day from the tasks as they are now
  const param = useParams().date;
  const day = param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : null;
  // A day still to come prints its plan instead of what was done
  const isPlan = day !== null && day > today;
  const mode = useActiveMode();
  const shownPeriod = day ? 'today' : period;

  const real = useMemo(() => {
    if (!isPlan)
      return buildReceipt(tasks, shownPeriod, day ?? today, weekStartsOn, firstDay, rolled);
    const open = tasks.filter((x) => x.date === day && !x.done && x.start !== null);
    const free = plan({
      tasks: open.map((x) => ({ ...x, time: x.start })),
      blocks: mode.blocks,
      weekday: weekday(day),
      dayStart: mode.dayStart,
      dayEnd: mode.dayEnd,
      from: 0,
      buffer: 0,
    }).freeMinutes;
    return buildPlanReceipt(tasks, day, firstDay, free);
  }, [tasks, shownPeriod, day, today, weekStartsOn, firstDay, rolled, isPlan, mode]);
  // Built from the tasks on every change, so ticking off, editing or adding a task reprints it.
  // The sample steps aside as soon as there is real work to print.
  const hasReal = real.items.length > 0 || real.leftovers.length > 0;
  const showSample = sample && !hasReal;
  const data = showSample
    ? sampleReceipt(
        t('receipt.sampleTasks', { returnObjects: true, lng: rLang }) as string[],
        today,
      )
    : real;
  const setPaper = (p: Paper) => {
    setPaperState(p);
    pref.set('paper', p);
  };

  // The board keeps a copy of the receipt as shown. Saving or sharing adds it quietly when signed in;
  // the button signs in first if needed.
  const toBoard = async (quiet: boolean) => {
    if (!firebaseConfigured || showSample) return;
    try {
      if (!useAccount.getState().user) {
        if (quiet) return;
        await (await import('../../lib/sync')).signIn();
      }
      const { pinReceipt } = await import('../../lib/board');
      await pinReceipt({
        data,
        lang: rLang,
        paper,
        name: show.name ? name : '',
        showDurations: show.durations,
        showRolled: show.rolled,
        hour12,
        calendar,
        printedAt: now,
      });
      if (!quiet) notify(t('board.added'));
    } catch {
      if (!quiet) notify(t('board.error'));
    }
  };

  const image = async (share: boolean) => {
    if (!capture.current) return;
    setBusy(true);
    try {
      const blob = await receiptPng(capture.current);
      const file = `dayslip-${data.to}.png`;
      if (!share) {
        downloadBlob(blob, file);
        notify(t('receipt.saved'));
        void toBoard(true);
      } else {
        const r = await shareOrDownload(blob, file, t('app.name'));
        if (r !== 'cancelled') {
          notify(t(r === 'shared' ? 'receipt.shared' : 'receipt.saved'));
          void toBoard(true);
        }
      }
    } catch {
      notify(t('receipt.error'));
    } finally {
      setBusy(false);
    }
  };

  const heading = (
    <header>
      <h1 className="font-display text-xl">{t('receipt.title')}</h1>
      {/* Related pages in one row under the title: stays tidy from 320 px phones to wide screens */}
      <nav className="-ms-0.5 flex flex-wrap gap-x-4">
        <Link
          to="/receipts"
          className="inline-flex min-h-11 items-center text-sm underline decoration-rule underline-offset-4"
        >
          {day ? t('receipt.allReceipts') : t('receipt.archive')}
        </Link>
        <Link
          to="/memories"
          className="inline-flex min-h-11 items-center text-sm underline decoration-rule underline-offset-4"
        >
          {t('nav.memories')}
        </Link>
        {firebaseConfigured && (
          <Link
            to="/board"
            className="inline-flex min-h-11 items-center text-sm underline decoration-rule underline-offset-4"
          >
            {t('nav.board')}
          </Link>
        )}
      </nav>
    </header>
  );

  if (!hasReal && !showSample)
    return (
      <div className="space-y-4">
        {heading}
        {!day && <PeriodChoice value={period} onChange={setPeriod} />}
        <p className="text-lg">{isPlan ? t('receipt.planEmpty') : t('receipt.empty')}</p>
        {isPlan ? (
          <Link
            to={`/?date=${day}`}
            className="inline-flex min-h-11 items-center rounded bg-graphite px-4 font-semibold text-paper"
          >
            {t('receipt.planAction')}
          </Link>
        ) : (
          <Button variant="primary" onClick={() => setSample(true)}>
            {t('receipt.sample')}
          </Button>
        )}
      </div>
    );

  return (
    <div className="space-y-6">
      {heading}
      {showSample ? (
        <p className="text-graphite-soft">{t('receipt.sampleNote')}</p>
      ) : (
        !day && <PeriodChoice value={period} onChange={setPeriod} />
      )}

      <div className="lg:grid lg:grid-cols-[368px_1fr] lg:items-start lg:gap-8">
        {/* Full-bleed on phones so the paper fits a 375 px screen */}
        <section className="-mx-4 lg:mx-0">
          <Feed replay={`${shownPeriod}-${day}-${showSample}`}>
            <div
              ref={capture}
              data-print-root
              className="flex justify-center bg-paper px-2 pb-6 pt-2"
            >
              <div className="receipt-lift">
                <Receipt
                  data={data}
                  lang={rLang}
                  paper={paper}
                  name={show.name ? name : ''}
                  showDurations={show.durations}
                  showRolled={show.rolled}
                  hour12={hour12}
                  calendar={calendar}
                  printedAt={now}
                />
              </div>
            </div>
          </Feed>
        </section>

        <div className="mt-6 space-y-5 lg:mt-0">
          <fieldset>
            <legend className="mb-1.5 text-sm text-graphite-soft">{t('receipt.paper')}</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {PAPERS.map((p) => (
                <label
                  key={p}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded border border-rule px-2 text-sm has-[:checked]:border-graphite has-[:checked]:font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ballpoint"
                >
                  <input
                    type="radio"
                    name="paper"
                    className="sr-only"
                    checked={paper === p}
                    onChange={() => setPaper(p)}
                  />
                  <span
                    data-paper={p}
                    aria-hidden="true"
                    className="paper-chip grid size-7 place-items-center rounded-sm font-receipt text-xs text-receipt-ink"
                  >
                    A
                  </span>
                  {t(`receipt.papers.${p}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="mb-1 block text-sm text-graphite-soft">{t('receipt.language')}</span>
            <select
              className="field"
              value={rLang}
              onChange={(e) => setRLang(e.target.value as Lang)}
            >
              {(Object.keys(LANGS) as Lang[]).map((l) => (
                <option key={l} value={l} lang={l}>
                  {LANGS[l].name}
                </option>
              ))}
            </select>
          </label>

          <fieldset>
            <legend className="mb-1 text-sm text-graphite-soft">{t('receipt.show')}</legend>
            {(['name', 'durations', 'rolled'] as const).map((k) => (
              <label key={k} className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  className="size-5 accent-graphite"
                  checked={show[k]}
                  disabled={k === 'name' && !name}
                  onChange={() => setShow({ ...show, [k]: !show[k] })}
                />
                <span className={cx(k === 'name' && !name && 'text-graphite-soft')}>
                  {t(`receipt.show${k[0].toUpperCase()}${k.slice(1)}`)}
                </span>
              </label>
            ))}
            {!name && (
              <p className="text-xs text-graphite-soft">
                <Link
                  to="/settings"
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {t('receipt.nameHint')}
                </Link>
              </p>
            )}
          </fieldset>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={busy} onClick={() => void image(false)}>
              {t('receipt.save')}
            </Button>
            <Button disabled={busy} onClick={() => void image(true)}>
              {t('receipt.share')}
            </Button>
            {firebaseConfigured && !showSample && (
              <Button disabled={busy} onClick={() => void toBoard(false)}>
                {t('board.add')}
              </Button>
            )}
          </div>
          <div className="flex items-end gap-2">
            <label className="block flex-1">
              <span className="mb-1 block text-sm text-graphite-soft">
                {t('receipt.printSize')}
              </span>
              <select
                className="field"
                value={size}
                onChange={(e) => setSize(e.target.value as PrintSize)}
              >
                {(['a4', 'letter', 'roll'] as const).map((s) => (
                  <option key={s} value={s}>
                    {t(`receipt.${s}`)}
                  </option>
                ))}
              </select>
            </label>
            <Button
              onClick={() =>
                capture.current &&
                printReceipt(size, capture.current.querySelector('[data-paper]')!)
              }
            >
              {t('receipt.print')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PeriodChoice({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const { t } = useTranslation();
  return (
    <Choice
      name="period"
      legend={t('receipt.period')}
      value={value}
      onChange={onChange}
      options={(['today', 'week', 'month'] as const).map((p) => ({
        value: p,
        label: t(`receipt.${p}`),
      }))}
    />
  );
}

/** 1200 × 630 share card, captured at build time: /receipt?og&lang=ar */
export function ReceiptOg() {
  const { t } = useTranslation();
  const { today } = useClock();
  const lang = (new URLSearchParams(location.search).get('lang') as Lang) || 'en';
  return (
    <div className="flex h-[630px] w-[1200px] items-start justify-center gap-16 overflow-hidden bg-desk pt-12">
      <div
        data-paper="greenbar"
        className="pt-24 text-receipt-paper"
        dir={LANGS[lang].dir}
        lang={lang}
      >
        <p className="font-display text-xl">{t('app.name', { lng: lang })}</p>
        <p className="mt-2 max-w-xs text-[44px] leading-[1.2]">{t('app.tagline', { lng: lang })}</p>
      </div>
      <div className="receipt-lift">
        <Receipt
          data={sampleReceipt(
            t('receipt.sampleTasks', { returnObjects: true, lng: lang }) as string[],
            today,
          )}
          lang={lang}
          paper="greenbar"
          name=""
          showDurations
          showRolled
          hour12={null}
          calendar={null}
          printedAt={1274}
        />
      </div>
    </div>
  );
}
