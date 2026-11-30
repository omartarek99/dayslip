import { describe, expect, it } from 'vitest';
import type { ParsedTask } from '../../types';
import { parseDump, parseLine, type ParseContext } from './parser';

// Monday 30 November 2026, 10:00. Work week Monday to Friday.
const ctx: ParseContext = {
  today: '2026-11-30',
  now: 600,
  workDays: [1, 2, 3, 4, 5],
  weekStartsOn: 1,
  dateOrder: 'dmy',
  afterLunch: 810,
};
const T = '2026-11-30';
const TMR = '2026-12-01';

type Case = [string, Partial<ParsedTask>, Partial<ParseContext>?];
const run = (cases: Case[]) =>
  it.each(cases)('%s', (line, want, extra) => {
    expect(parseLine(line, { ...ctx, ...extra })).toMatchObject(want);
  });

describe('English', () => {
  run([
    [
      'finish report tmrw 9am 1h !!',
      { title: 'Finish report', date: TMR, time: 540, duration: 60, priority: 2 },
    ],
    ['call mum', { title: 'Call mum', date: T, time: null, duration: 30, priority: 0, tags: [] }],
    ['gym 6pm #health', { title: 'Gym', date: T, time: 1080, tags: ['health'] }],
    ['pay rent friday', { title: 'Pay rent', date: '2026-12-04' }],
    ['pay rent on friday', { title: 'Pay rent', date: '2026-12-04' }],
    ['dentist next monday at 3', { title: 'Dentist', date: '2026-12-07', time: 900 }],
    ['email Sam in 3 days', { title: 'Email Sam', date: '2026-12-03' }],
    ['plan trip next week', { title: 'Plan trip', date: '2026-12-07' }],
    ['read 30m', { title: 'Read', duration: 30 }],
    ['study for 1.5h', { title: 'Study', duration: 90 }],
    ['workout half an hour', { title: 'Workout', duration: 30 }],
    ['laundry 17:00', { title: 'Laundry', time: 1020, date: T }],
    ['call bank at 9', { title: 'Call bank', time: 540, date: TMR }], // 9:00 has passed
    ['review slides this afternoon', { title: 'Review slides', time: 840 }],
    ['walk the dog after lunch', { title: 'Walk the dog', time: 810 }],
    ['submit form urgent', { title: 'Submit form', priority: 2 }],
    ['buy milk!', { title: 'Buy milk', priority: 1 }],
    ['water plants every day', { title: 'Water plants', recurrence: 'daily', date: T }],
    ['standup every weekday 9:30am', { title: 'Standup', recurrence: 'workdays', time: 570 }],
    ['team sync every thursday', { title: 'Team sync', recurrence: 'weekly', date: '2026-12-03' }],
    ['birthday gift dec 25', { title: 'Birthday gift', date: '2026-12-25' }],
    ['renew passport 3 march', { title: 'Renew passport', date: '2027-03-03' }],
    ['tax return 15/01', { title: 'Tax return', date: '2027-01-15' }],
    ['tax return 01/15', { title: 'Tax return', date: '2027-01-15' }, { dateOrder: 'mdy' }],
    [
      'meeting 2026-12-10 2pm 45m #work',
      { title: 'Meeting', date: '2026-12-10', time: 840, duration: 45, tags: ['work'] },
    ],
    ['1h30 deep work tonight', { title: 'Deep work', duration: 90, time: 1140, date: T }],
    ['sun cream', { title: 'Sun cream', date: T }],
    ['- [ ] write blog post 2 hours', { title: 'Write blog post', duration: 120 }],
    ['call may 5pm', { title: 'Call may', time: 1020 }],
    ['the day after tomorrow dinner with Lina', { title: 'Dinner with Lina', date: '2026-12-02' }],
    ['weekend hike', { title: 'Hike', date: '2026-12-05' }],
    ['check in for the flight', { title: 'Check in for the flight' }],
    ['tomorrow morning at 7 run', { title: 'Run', date: TMR, time: 420 }],
  ]);
});

describe('Arabic', () => {
  run([
    ['بكرة اتصل بالبنك ٣٠ د', { title: 'اتصل بالبنك', date: TMR, duration: 30 }],
    ['اجتماع الساعة ٥ م', { title: 'اجتماع', time: 1020, date: T }],
    ['رياضة ٦ مساءً #صحة', { title: 'رياضة', time: 1080, tags: ['صحة'] }],
    ['ادفع الإيجار يوم الخميس', { title: 'ادفع الإيجار', date: '2026-12-03' }],
    ['زيارة جدتي الجمعة الجاية', { title: 'زيارة جدتي', date: '2026-12-04' }],
    ['مذاكرة ساعتين', { title: 'مذاكرة', duration: 120 }],
    ['قراءة نص ساعة', { title: 'قراءة', duration: 30 }],
    ['مشي ربع ساعة', { title: 'مشي', duration: 15 }],
    ['مشروع التخرج ساعة ونص', { title: 'مشروع التخرج', duration: 90 }],
    ['اتصل بأمي بعد الغدا', { title: 'اتصل بأمي', time: 810, date: T }],
    ['تسليم التقرير عاجل', { title: 'تسليم التقرير', priority: 2 }],
    ['ارسل الفاتورة مهم', { title: 'ارسل الفاتورة', priority: 1 }],
    ['كتابة مهمة جديدة', { title: 'كتابة مهمة جديدة', priority: 0 }],
    ['شرب الماء كل يوم', { title: 'شرب الماء', recurrence: 'daily' }],
    ['اجتماع الفريق كل أسبوع', { title: 'اجتماع الفريق', recurrence: 'weekly' }],
    ['دفع الفاتورة كل شهر', { title: 'دفع الفاتورة', recurrence: 'monthly' }],
    ['درس القرآن كل خميس', { title: 'درس القرآن كل خميس' }], // no "ال": left as plain text
    ['حجز الطيران الأسبوع الجاي', { title: 'حجز الطيران', date: '2026-12-07' }],
    ['تجديد الجواز بعد ٣ أيام', { title: 'تجديد الجواز', date: '2026-12-03' }],
    ['عيد ميلاد سارة ٢٥ ديسمبر', { title: 'عيد ميلاد سارة', date: '2026-12-25' }],
    ['موعد الطبيب ١٠ كانون الثاني', { title: 'موعد الطبيب', date: '2027-01-10' }],
    ['رياضة الصبح', { title: 'رياضة', time: 540, date: TMR }],
    ['اتصل بأحمد ٩ ص', { title: 'اتصل بأحمد', time: 540, date: TMR }],
    ['وبكرة نظف البيت', { title: 'نظف البيت', date: TMR }],
    ['النهاردة اغسل العربية', { title: 'اغسل العربية', date: T }],
    ['بعد بكرة موعد الأسنان', { title: 'موعد الأسنان', date: '2026-12-02' }],
    ['مذاكرة ١٫٥ ساعة', { title: 'مذاكرة', duration: 90 }],
    ['سفر نهاية الأسبوع', { title: 'سفر', date: '2026-12-05' }],
    ['اجتماع ١٠/١٢', { title: 'اجتماع', date: '2026-12-10' }],
    ['مكالمة الساعة ٣', { title: 'مكالمة', time: 900 }],
    ['الليلة فيلم', { title: 'فيلم', time: 1140, date: T }],
    ['مراجعة الدرس العصر', { title: 'مراجعة الدرس', time: 960 }],
    ['غداء مع العائلة', { title: 'غداء مع العائلة', date: T }], // "غداء" is lunch, not "غدًا"
  ]);
});

describe('dump', () => {
  it('skips blank lines and lone bullets, keeps unparseable lines as plain tasks', () => {
    const out = parseDump('\n  \n-\n•  \nsomething vague\nCall Ahmad بكرة 5pm', ctx);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ title: 'Something vague', date: T, time: null, duration: 30 });
    expect(out[1]).toMatchObject({ title: 'Call Ahmad', date: TMR, time: 1020 });
  });
  it('returns nothing for empty input', () => {
    expect(parseDump('', ctx)).toEqual([]);
  });
});
