/** Local calendar day, 'YYYY-MM-DD'. Days are wall-clock: 5 pm stays 5 pm when you travel. */
export type ISODate = string;
/** Minutes from local midnight (0–1439), or a length in minutes. */
export type Minutes = number;
/** JS weekday: 0 = Sunday … 6 = Saturday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** 0 none, 1 high ("!" / "important"), 2 urgent ("!!" / "urgent") */
export type Priority = 0 | 1 | 2;
export type Recurrence = 'daily' | 'workdays' | 'weekly' | 'monthly';
export type Lang = 'en' | 'ar';

export interface SubStep {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  date: ISODate;
  /** A time you chose. The planner works around it instead of moving it. */
  time: Minutes | null;
  duration: Minutes;
  tags: string[];
  priority: Priority;
  recurrence: Recurrence | null;
  steps: SubStep[];
  /** How many times it rolled over unfinished */
  rollovers: number;
  /** Planned start for `date`, set by the planner, by `time`, or by dragging */
  start: Minutes | null;
  /** Your order, used when you drag tasks */
  order: number;
  done: boolean;
  /** Local day it was finished on */
  doneAt: ISODate | null;
  /** Next occurrence created when a recurring task was completed */
  nextId?: string;
  createdAt: string;
}

/** What the brain dump parser reads out of one line */
export interface ParsedTask {
  title: string;
  date: ISODate;
  time: Minutes | null;
  duration: Minutes;
  tags: string[];
  priority: Priority;
  recurrence: Recurrence | null;
}

export interface FixedBlock {
  id: string;
  name: string;
  start: Minutes;
  duration: Minutes;
  days: Weekday[];
}

/** A saved set of working hours and fixed blocks, e.g. "Normal week", "Exam season" */
export interface ScheduleMode {
  id: string;
  name: string;
  dayStart: Minutes;
  dayEnd: Minutes;
  blocks: FixedBlock[];
}

export type SecondaryCalendar = 'islamic-umalqura' | 'hebrew' | 'chinese' | 'persian';
export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  lang: Lang;
  /** IANA zone, or null to follow the device (so travel just works) */
  timeZone: string | null;
  /** null = what the language and region normally use */
  hour12: boolean | null;
  weekStartsOn: Weekday | null;
  workDays: Weekday[];
  secondaryCalendar: SecondaryCalendar | null;
  theme: Theme;
  name: string;
  /** Minutes left free between planned tasks */
  buffer: Minutes;
}

export interface PlanResult {
  placed: { id: string; start: Minutes }[];
  overflow: string[];
  /** Fixed-time tasks that overlap something else */
  conflicts: string[];
  taskMinutes: Minutes;
  freeMinutes: Minutes;
}
