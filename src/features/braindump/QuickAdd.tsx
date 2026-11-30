import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui';
import { useStore } from '../../store';
import { notify } from '../../store/notice';
import { useParseContext, useWhen } from './hooks';
import { parseDump } from './parser';

/** The add line that is always open. N focuses it. Same parser as the brain dump. */
export function QuickAdd() {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const ctx = useParseContext();
  const when = useWhen();
  const addTasks = useStore((s) => s.addTasks);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseDump(text, ctx);
    if (!parsed.length) return;
    addTasks(parsed);
    setText('');
    notify(
      t('quickAdd.added', { title: parsed[0].title, when: when(parsed[0].date, parsed[0].time) }),
    );
  };

  return (
    <form onSubmit={submit} className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-2">
      <label htmlFor="quick-add" className="sr-only">
        {t('quickAdd.label')}
      </label>
      <input
        id="quick-add"
        className="field field-pen flex-1"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('quickAdd.placeholder')}
        autoComplete="off"
        enterKeyHint="send"
      />
      <Button type="submit">{t('quickAdd.submit')}</Button>
    </form>
  );
}
