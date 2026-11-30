import { useTranslation } from 'react-i18next';
import { addDays, fmtDate, fmtTime, localeDateOrder } from '../../lib/dates';
import { useActiveMode, useClock, useLocale } from '../../store';
import type { ISODate, Minutes } from '../../types';
import type { ParseContext } from './parser';

const LUNCH = /lunch|غداء|غدا/iu;

export function useParseContext(): ParseContext {
  const { today, now } = useClock();
  const { locale, workDays, weekStartsOn } = useLocale();
  const mode = useActiveMode();
  const lunch = mode.blocks.find((b) => LUNCH.test(b.name));
  return {
    today,
    now,
    workDays,
    weekStartsOn,
    dateOrder: localeDateOrder(locale),
    afterLunch: lunch ? lunch.start + lunch.duration : 810,
  };
}

/** "Today", "Tomorrow at 6:00 PM", "Fri 4 Dec" */
export function useWhen() {
  const { t } = useTranslation();
  const { today } = useClock();
  const { locale, hour12 } = useLocale();
  return (date: ISODate, time: Minutes | null = null) => {
    const day =
      date === today
        ? t('day.today')
        : date === addDays(today, 1)
          ? t('day.tomorrow')
          : fmtDate(date, locale, { weekday: 'short', day: 'numeric', month: 'short' });
    return time === null ? day : t('day.at', { day, time: fmtTime(time, locale, hour12) });
  };
}
