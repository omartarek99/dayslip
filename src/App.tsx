import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Notice } from './components/ui';
import { cx } from './lib/cx';
import { QuickAdd } from './features/braindump/QuickAdd';
import { nowIn } from './lib/dates';
import { applyDocument } from './lib/i18n';
import { useClock, useStore } from './store';
import { firebaseConfigured } from './store/account';

const ReceiptOg = lazy(() =>
  import('./features/receipt/ReceiptPage').then((m) => ({ default: m.ReceiptOg })),
);

function Nav({ rail }: { rail?: boolean }) {
  const { t } = useTranslation();
  const links = [
    ['/', 'today'],
    ['/week', 'week'],
    ['/dump', 'dump'],
    ['/receipt', 'receipt'],
    ...(rail
      ? [
          ['/receipts', 'archive'],
          ['/memories', 'memories'],
          ...(firebaseConfigured ? ([['/board', 'board']] as const) : []),
          ['/settings', 'settings'],
        ]
      : []),
  ] as const;
  return (
    <nav aria-label={t('nav.label')} className={rail ? 'flex flex-col gap-1' : 'grid grid-cols-4'}>
      {links.map(([to, key]) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            cx(
              'flex min-h-12 items-center text-sm',
              rail ? 'border-s-2 ps-3' : 'justify-center border-t-2 text-center',
              isActive
                ? 'border-graphite font-semibold text-graphite'
                : 'border-transparent text-graphite-soft',
            )
          }
        >
          {t(`nav.${key}`)}
        </NavLink>
      ))}
    </nav>
  );
}

export default function App() {
  const { t } = useTranslation();
  const { lang, theme, timeZone } = useStore((s) => s.settings);
  const og = new URLSearchParams(useLocation().search).has('og');

  useEffect(() => applyDocument(lang, theme), [lang, theme]);

  // The clock: keeps "today" right across midnight, sleep, time zone changes and DST.
  useEffect(() => {
    const tick = () => {
      const c = nowIn(timeZone);
      const cur = useClock.getState();
      if (c.today !== cur.today || c.now !== cur.now) useClock.setState(c);
      // Only write when the day turns: persist() saves on every set, even a no-op one.
      if (useStore.getState().lastSeen !== c.today) useStore.getState().newDay(c.today);
    };
    tick();
    const id = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [timeZone]);

  // Accounts: the Firebase SDK loads after the app is up, and only when it is configured.
  useEffect(() => {
    if (firebaseConfigured) void import('./lib/sync').then((m) => m.startSync());
  }, []);

  // N opens the add line from anywhere you are not already typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (
        el.closest('input, textarea, select, [contenteditable="true"]') ||
        document.querySelector('dialog[open]')
      )
        return;
      e.preventDefault();
      document.getElementById('quick-add')?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (og)
    return (
      <Suspense>
        <ReceiptOg />
      </Suspense>
    );

  return (
    <>
      <div aria-hidden="true" className="stripe" />
      <div className="lg:flex">
        <aside className="hidden w-56 shrink-0 px-6 pt-10 lg:block">
          <p className="font-display text-lg">{t('app.name')}</p>
          <p className="mb-8 text-sm text-graphite-soft">{t('app.tagline')}</p>
          <Nav rail />
        </aside>
        <main id="main" className="mx-auto w-full max-w-2xl px-4 pb-48 pt-6 lg:pb-32 lg:pt-10">
          <Suspense>
            <Outlet />
          </Suspense>
        </main>
        <div className="fixed start-0 end-0 bottom-0 z-20 border-t border-rule bg-paper pb-[env(safe-area-inset-bottom)] lg:start-56">
          <Notice />
          <QuickAdd />
          <div className="lg:hidden">
            <Nav />
          </div>
        </div>
      </div>
    </>
  );
}
