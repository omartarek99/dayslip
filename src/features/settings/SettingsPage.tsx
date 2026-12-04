import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Choice, Field } from '../../components/ui';
import { addDays, fmtDate, fromHHMM, hhmm } from '../../lib/dates';
import { LANGS } from '../../lib/i18n';
import { downloadBlob } from '../../lib/storage';
import { exportData, uid, useActiveMode, useLocale, useStore } from '../../store';
import { firebaseConfigured, useAccount } from '../../store/account';
import { notify } from '../../store/notice';
import type { Lang, SecondaryCalendar, Theme, Weekday } from '../../types';

const CALENDARS: SecondaryCalendar[] = ['islamic-umalqura', 'hebrew', 'chinese', 'persian'];
const WEEK: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const SUNDAY = '2026-11-29';

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <section className="space-y-4 border-t border-rule pt-5">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint && <p className="max-w-measure text-sm text-graphite-soft">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Days({
  value,
  onChange,
  label,
}: {
  value: Weekday[];
  onChange: (d: Weekday[]) => void;
  label: string;
}) {
  const { locale } = useLocale();
  return (
    <fieldset>
      <legend className="mb-1 text-sm text-graphite-soft">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {WEEK.map((d) => (
          <label
            key={d}
            className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded border border-rule px-2 text-sm has-[:checked]:border-graphite has-[:checked]:bg-graphite has-[:checked]:text-paper has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ballpoint"
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={value.includes(d)}
              onChange={() =>
                onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort())
              }
            />
            {fmtDate(addDays(SUNDAY, d), locale, { weekday: 'short' })}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Account() {
  const { t } = useTranslation();
  const { user, status } = useAccount();
  if (!firebaseConfigured) return null;
  const run = (action: 'signIn' | 'signOut') =>
    import('../../lib/sync').then((m) => m[action]()).catch(() => notify(t('account.signInError')));
  return (
    <Section title={t('account.title')} hint={user ? undefined : t('account.hint')}>
      {user ? (
        <div className="flex flex-wrap items-center gap-3">
          {user.photo && (
            <img
              src={user.photo}
              alt=""
              referrerPolicy="no-referrer"
              className="size-10 rounded-full"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate">{t('account.signedIn', { email: user.email })}</p>
            <p
              role="status"
              className={status === 'error' ? 'text-sm text-stamp' : 'text-sm text-graphite-soft'}
            >
              {status !== 'idle' && t(`account.${status}`)}
            </p>
          </div>
          <Link
            to="/board"
            className="min-h-11 content-center px-2 underline decoration-rule underline-offset-4"
          >
            {t('nav.board')}
          </Link>
          <Button onClick={() => void run('signOut')}>{t('account.signOut')}</Button>
        </div>
      ) : (
        <Button variant="primary" onClick={() => void run('signIn')}>
          {t('account.signIn')}
        </Button>
      )}
    </Section>
  );
}

export default function SettingsPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const settings = useStore((s) => s.settings);
  const set = useStore((s) => s.setSettings);
  const modes = useStore((s) => s.modes);
  const activeModeId = useStore((s) => s.activeModeId);
  const { setMode, addMode, deleteMode, setActiveMode, importData } = useStore.getState();
  const mode = useActiveMode();
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const weekday = (d: Weekday) => fmtDate(addDays(SUNDAY, d), locale, { weekday: 'long' });

  const load = async (file: File | undefined) => {
    if (!file) return;
    notify(importData(await file.text()) ? t('settings.imported') : t('settings.importError'));
  };

  return (
    <div className="space-y-6 pb-8">
      <h1 className="font-display text-xl">{t('settings.title')}</h1>

      <Account />

      <Section title={t('settings.general')}>
        <Field label={t('settings.language')}>
          <select
            className="field"
            value={settings.lang}
            onChange={(e) => set({ lang: e.target.value as Lang })}
          >
            {(Object.keys(LANGS) as Lang[]).map((l) => (
              <option key={l} value={l} lang={l}>
                {LANGS[l].name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('settings.name')} hint={t('settings.nameHint')}>
          <input
            className="field"
            value={settings.name}
            autoComplete="given-name"
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>
        <Choice
          name="theme"
          legend={t('settings.theme')}
          value={settings.theme}
          onChange={(theme: Theme) => set({ theme })}
          options={[
            { value: 'system', label: t('settings.themeSystem') },
            { value: 'light', label: t('settings.themeLight') },
            { value: 'dark', label: t('settings.themeDark') },
          ]}
        />
      </Section>

      <Section title={t('settings.dateTime')}>
        <Field label={t('settings.timeZone')}>
          <select
            className="field"
            value={settings.timeZone ?? ''}
            onChange={(e) => set({ timeZone: e.target.value || null })}
          >
            <option value="">{t('settings.tzAuto', { zone: deviceZone })}</option>
            {Intl.supportedValuesOf('timeZone').map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('settings.clock')}>
          <select
            className="field"
            value={settings.hour12 === null ? '' : settings.hour12 ? '12' : '24'}
            onChange={(e) =>
              set({ hour12: e.target.value === '' ? null : e.target.value === '12' })
            }
          >
            <option value="">{t('settings.usual')}</option>
            <option value="12">{t('settings.clock12')}</option>
            <option value="24">{t('settings.clock24')}</option>
          </select>
        </Field>
        <Field label={t('settings.weekStart')}>
          <select
            className="field"
            value={settings.weekStartsOn ?? ''}
            onChange={(e) =>
              set({
                weekStartsOn: e.target.value === '' ? null : (Number(e.target.value) as Weekday),
              })
            }
          >
            <option value="">{t('settings.usual')}</option>
            {WEEK.map((d) => (
              <option key={d} value={d}>
                {weekday(d)}
              </option>
            ))}
          </select>
        </Field>
        <Days
          label={t('settings.workDays')}
          value={settings.workDays}
          onChange={(workDays) => set({ workDays })}
        />
        <p className="-mt-2 text-xs text-graphite-soft">{t('settings.workDaysHint')}</p>
        <Field label={t('settings.calendar')}>
          <select
            className="field"
            value={settings.secondaryCalendar ?? ''}
            onChange={(e) =>
              set({ secondaryCalendar: (e.target.value || null) as SecondaryCalendar | null })
            }
          >
            <option value="">{t('settings.calNone')}</option>
            {CALENDARS.map((c) => (
              <option key={c} value={c}>
                {t(`settings.cal.${c}`)}
              </option>
            ))}
          </select>
        </Field>
      </Section>

      <Section title={t('settings.schedule')} hint={t('settings.modeHint')}>
        <Choice
          name="mode"
          legend={t('settings.mode')}
          value={activeModeId}
          onChange={setActiveMode}
          options={modes.map((m) => ({ value: m.id, label: m.name }))}
        />
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Field label={t('settings.modeName')}>
              <input
                className="field"
                value={mode.name}
                onChange={(e) => setMode({ ...mode, name: e.target.value })}
              />
            </Field>
          </div>
          <Field label={t('settings.dayStart')}>
            <input
              type="time"
              className="field"
              value={hhmm(mode.dayStart)}
              onChange={(e) => {
                const v = fromHHMM(e.target.value);
                if (v !== null && v < mode.dayEnd) setMode({ ...mode, dayStart: v });
              }}
            />
          </Field>
          <Field label={t('settings.dayEnd')}>
            <input
              type="time"
              className="field"
              value={hhmm(mode.dayEnd)}
              onChange={(e) => {
                const v = fromHHMM(e.target.value);
                if (v !== null && v > mode.dayStart) setMode({ ...mode, dayEnd: v });
              }}
            />
          </Field>
          <Field label={t('settings.buffer')}>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={60}
              step={5}
              className="field tnum"
              value={settings.buffer}
              onChange={(e) =>
                set({ buffer: Math.min(60, Math.max(0, Number(e.target.value) || 0)) })
              }
            />
          </Field>
        </div>

        <div className="space-y-3">
          <div>
            <h3 className="font-semibold">{t('settings.blocks')}</h3>
            <p className="max-w-measure text-sm text-graphite-soft">{t('settings.blocksHint')}</p>
          </div>
          {mode.blocks.map((b) => {
            const edit = (patch: Partial<typeof b>) =>
              setMode({
                ...mode,
                blocks: mode.blocks.map((x) => (x.id === b.id ? { ...x, ...patch } : x)),
              });
            return (
              <div key={b.id} className="space-y-3 border-s-2 border-rule ps-3">
                <div className="grid grid-cols-[1fr_7rem_5.5rem] gap-2">
                  <Field label={t('settings.blockName')}>
                    <input
                      className="field"
                      value={b.name}
                      onChange={(e) => edit({ name: e.target.value })}
                    />
                  </Field>
                  <Field label={t('settings.blockStart')}>
                    <input
                      type="time"
                      className="field"
                      value={hhmm(b.start)}
                      onChange={(e) => {
                        const v = fromHHMM(e.target.value);
                        if (v !== null) edit({ start: v });
                      }}
                    />
                  </Field>
                  <Field label={t('settings.blockLength')}>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={5}
                      max={720}
                      step={5}
                      className="field tnum"
                      value={b.duration}
                      onChange={(e) =>
                        edit({ duration: Math.min(720, Math.max(5, Number(e.target.value) || 5)) })
                      }
                    />
                  </Field>
                </div>
                <Days
                  label={t('settings.blockDays')}
                  value={b.days}
                  onChange={(days) => edit({ days })}
                />
                <Button
                  variant="danger"
                  className="-ms-2"
                  onClick={() =>
                    setMode({ ...mode, blocks: mode.blocks.filter((x) => x.id !== b.id) })
                  }
                >
                  {t('settings.removeBlock', { name: b.name })}
                </Button>
              </div>
            );
          })}
          <Button
            className="-ms-2"
            onClick={() =>
              setMode({
                ...mode,
                blocks: [
                  ...mode.blocks,
                  {
                    id: uid(),
                    name: t('settings.newBlock'),
                    start: 1020,
                    duration: 30,
                    days: settings.workDays,
                  },
                ],
              })
            }
          >
            {t('settings.addBlock')}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="-ms-2" onClick={() => addMode(t('settings.newMode'))}>
            {t('settings.addMode')}
          </Button>
          {modes.length > 1 && (
            <Button variant="danger" onClick={() => deleteMode(mode.id)}>
              {t('settings.deleteMode')}
            </Button>
          )}
        </div>
      </Section>

      <Section title={t('settings.data')} hint={t('settings.dataHint')}>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="-ms-2"
            onClick={() => {
              downloadBlob(
                new Blob([exportData()], { type: 'application/json' }),
                `dayslip-backup-${new Date().toISOString().slice(0, 10)}.json`,
              );
              notify(t('settings.exported'));
            }}
          >
            {t('settings.export')}
          </Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center px-2 underline decoration-rule underline-offset-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ballpoint">
            {t('settings.import')}
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                void load(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </Section>

      {/* PRO PLACEHOLDER: the upgrade entry point. Wire billing and sync here; nothing is sold yet. */}
      <Section title={t('settings.pro')} hint={t('settings.proText')} />
    </div>
  );
}
