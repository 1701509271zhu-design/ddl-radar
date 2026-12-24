export type Category = 'course' | 'exam' | 'admin' | 'life';

export interface Task {
  id: string;
  title: string;
  /** ISO 8601 datetime string */
  due: string;
  category: Category;
  note: string;
  done: boolean;
  createdAt: string;
}

export type Urgency = 'overdue' | 'today' | 'within3days' | 'thisweek' | 'later';

export const URGENCY_ORDER: Urgency[] = ['overdue', 'today', 'within3days', 'thisweek', 'later'];

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

/** Grade a due date relative to `now` (calendar-day based). */
export function urgencyOf(due: Date, now: Date = new Date()): Urgency {
  const today = startOfDay(now);
  const dueDay = startOfDay(due);
  const diffDays = Math.round((dueDay.getTime() - today.getTime()) / 86_400_000);
  if (due.getTime() < now.getTime() && diffDays < 0) return 'overdue';
  if (diffDays < 0) return 'overdue';
  if (diffDays === 0) return due.getTime() < now.getTime() ? 'overdue' : 'today';
  if (diffDays <= 3) return 'within3days';
  // "this week" = up to and including the coming Sunday
  const dow = today.getDay(); // 0 = Sunday
  const daysToSunday = dow === 0 ? 0 : 7 - dow;
  if (diffDays <= Math.max(daysToSunday, 3)) return 'thisweek';
  return 'later';
}

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return new Date(a.due).getTime() - new Date(b.due).getTime();
  });
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}
