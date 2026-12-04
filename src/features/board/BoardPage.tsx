import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { FadeUpStagger } from '../../../animations';
import { Button, Icon } from '../../components/ui';
import { fmtDate } from '../../lib/dates';
import type { Board, BoardMemories, BoardReceipt } from '../../lib/board';
import { useLocale } from '../../store';
import { firebaseConfigured, useAccount } from '../../store/account';
import { notify } from '../../store/notice';
import { MemoryShow } from '../memories/Showcase';
import { Receipt } from '../receipt/Receipt';

type State =
  | { status: 'loading' | 'signed-out' | 'private' | 'error' }
  | { status: 'ready'; board: Board; receipts: BoardReceipt[]; memories: BoardMemories[] };

const slip = (r: BoardReceipt) => (
  <Receipt
    data={r.data}
    lang={r.lang}
    paper={r.paper}
    name={r.name}
    showDurations={r.showDurations}
    showRolled={r.showRolled}
    hour12={r.hour12}
    calendar={r.calendar}
    printedAt={r.printedAt}
  />
);

/** A showcase in two parts, receipts and memories. /board is yours (signed in); /board/<id> is
 *  anyone's they made public. */
export default function BoardPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { user } = useAccount();
  const param = useParams().uid;
  const owner = param ?? user?.uid;
  const mine = !!user && owner === user.uid;
  const [state, setState] = useState<State>({ status: 'loading' });
  const [open, setOpen] = useState<BoardReceipt | null>(null);
  const [name, setName] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!firebaseConfigured) return;
    if (!owner) return setState({ status: 'signed-out' });
    let live = true;
    setState({ status: 'loading' });
    import('../../lib/board')
      .then((m) => m.loadBoard(owner))
      .then(({ board, receipts, memories }) => {
        if (!live) return;
        setState({ status: 'ready', board, receipts, memories });
        setName(board.name || user?.name.split(' ')[0] || '');
      })
      .catch(
        (e: { code?: string }) =>
          live && setState({ status: e.code === 'permission-denied' ? 'private' : 'error' }),
      );
    return () => {
      live = false;
    };
  }, [owner, user]);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  if (!firebaseConfigured) return <p className="text-lg">{t('board.error')}</p>;

  const board = state.status === 'ready' ? state.board : null;
  const receipts = state.status === 'ready' ? state.receipts : [];
  const memories = state.status === 'ready' ? state.memories : [];
  const shareUrl = owner ? `${location.origin}/board/${owner}` : '';

  const saveBoard = async (patch: Partial<Board>) => {
    if (!board) return;
    const next = { ...board, name, ...patch };
    try {
      await (await import('../../lib/board')).setBoard(next);
      setState((s) => (s.status === 'ready' ? { ...s, board: next } : s));
    } catch {
      notify(t('board.error'));
    }
  };
  const remove = async (r: BoardReceipt) => {
    try {
      await (await import('../../lib/board')).unpinReceipt(r.id);
      setState((s) =>
        s.status === 'ready' ? { ...s, receipts: s.receipts.filter((x) => x.id !== r.id) } : s,
      );
      notify(t('board.removed'));
    } catch {
      notify(t('board.error'));
    }
  };

  const removeDay = async (m: BoardMemories) => {
    try {
      await (await import('../../lib/board')).unpinMemories(m.date);
      setState((s) =>
        s.status === 'ready' ? { ...s, memories: s.memories.filter((x) => x.id !== m.id) } : s,
      );
      notify(t('board.removed'));
    } catch {
      notify(t('board.error'));
    }
  };

  const title =
    mine || !param
      ? t('board.title')
      : board?.name
        ? t('board.theirs', { name: board.name })
        : t('board.theirsNoName');

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-display text-xl">{title}</h1>
        {state.status === 'ready' && (
          <p className="text-sm text-graphite-soft">
            {t('board.count', { count: receipts.length })} ·{' '}
            {t('board.memCount', { count: memories.length })}
          </p>
        )}
      </header>

      {state.status === 'loading' && <p className="text-graphite-soft">{t('board.loading')}</p>}
      {state.status === 'error' && <p role="alert">{t('board.error')}</p>}
      {state.status === 'private' && <p className="text-lg">{t('board.private')}</p>}
      {state.status === 'signed-out' && (
        <section className="space-y-3">
          <p className="max-w-measure text-lg">{t('board.signIn')}</p>
          <Button
            variant="primary"
            onClick={() =>
              void import('../../lib/sync')
                .then((m) => m.signIn())
                .catch(() => notify(t('account.signInError')))
            }
          >
            {t('account.signIn')}
          </Button>
        </section>
      )}

      {mine && board && (
        <section className="space-y-3 border-y border-rule py-4">
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              className="size-5 accent-graphite"
              checked={board.public}
              onChange={(e) => void saveBoard({ public: e.target.checked })}
            />
            <span>{t('board.public')}</span>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-graphite-soft">{t('board.nameLabel')}</span>
            <input
              className="field"
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => void saveBoard({})}
            />
          </label>
          {board.public && (
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-sm border border-rule px-2 py-2 text-xs">
                {shareUrl}
              </code>
              <Button
                onClick={() =>
                  void navigator.clipboard.writeText(shareUrl).then(
                    () => notify(t('board.copied')),
                    () => notify(t('board.error')),
                  )
                }
              >
                {t('board.copy')}
              </Button>
            </div>
          )}
        </section>
      )}

      {state.status === 'ready' && <h2 className="font-display text-lg">{t('board.receipts')}</h2>}
      {state.status === 'ready' && receipts.length === 0 && (
        <p className="max-w-measure">{mine ? t('board.empty') : t('board.emptyTheirs')}</p>
      )}

      {receipts.length > 0 && (
        <FadeUpStagger
          key={receipts.length}
          className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3"
          trigger="mount"
          y={24}
          stagger={0.07}
        >
          {receipts.map((r, i) => (
            <div key={r.id} className="space-y-1">
              <button
                type="button"
                onClick={() => setOpen(r)}
                aria-label={t('board.open', {
                  date: fmtDate(r.data.to, locale, {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  }),
                })}
                className="receipt-lift block w-full transition-transform duration-300 hover:-translate-y-1"
                style={{ rotate: `${[-1.5, 1, -0.6, 1.4][i % 4]}deg` }}
              >
                {/* A miniature of the real slip; zoom keeps its fonts and layout exactly */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none flex justify-center overflow-hidden"
                  style={{ zoom: 0.44 }}
                >
                  {slip(r)}
                </div>
              </button>
              <div className="flex items-center justify-between gap-2 text-xs text-graphite-soft">
                <span>{fmtDate(r.data.to, locale, { day: 'numeric', month: 'short' })}</span>
                {mine && (
                  <button
                    type="button"
                    onClick={() => void remove(r)}
                    className="min-h-11 px-1 text-stamp underline underline-offset-4"
                  >
                    {t('board.remove')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </FadeUpStagger>
      )}

      {state.status === 'ready' && (
        <section className="space-y-6 border-t border-rule pt-6">
          <h2 className="font-display text-lg">{t('board.memories')}</h2>
          {memories.length === 0 && (
            <p className="max-w-measure">
              {mine ? t('board.emptyMemories') : t('board.emptyMemoriesTheirs')}
            </p>
          )}
          {memories.map((m) => (
            <article key={m.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">
                  {fmtDate(m.date, locale, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </h3>
                {mine && (
                  <button
                    type="button"
                    onClick={() => void removeDay(m)}
                    className="min-h-11 px-1 text-xs text-stamp underline underline-offset-4"
                  >
                    {t('board.remove')}
                  </button>
                )}
              </div>
              <MemoryShow
                style={m.style}
                photos={m.photos.map((p, i) => ({
                  id: `${m.id}-${i}`,
                  url: p.src,
                  caption: p.caption,
                }))}
              />
            </article>
          ))}
        </section>
      )}

      {param && !mine && (
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded bg-graphite px-4 font-semibold text-paper"
        >
          {t('board.makeOwn')}
        </Link>
      )}

      {open && (
        <dialog
          ref={dialog}
          onClose={() => setOpen(null)}
          className="max-h-[92dvh] w-fit max-w-[calc(100%-1rem)] overflow-auto rounded-md bg-paper p-3 shadow-sheet backdrop:bg-desk/60"
        >
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label={t('board.close')}
              className="grid size-11 place-items-center"
            >
              <Icon name="close" />
            </button>
          </div>
          {slip(open)}
        </dialog>
      )}
    </div>
  );
}
