import { newId, type Task } from './types';
import type { Lang } from './i18n';

/** Sample tasks relative to "now" so the demo always shows every urgency band. */
export function sampleTasks(lang: Lang, now: Date = new Date()): Task[] {
  const at = (addDays: number, h: number, min = 0) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + addDays, h, min);
    return d.toISOString();
  };
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const rows: Array<[string, string, Task['category'], string, boolean]> =
    lang === 'zh'
      ? [
          ['增材制造课程报告', at(-1, 23, 59), 'course', '已逾期示例', false],
          ['ai4am 课程代码练习', endOfToday.toISOString(), 'course', '', false],
          ['长跑打卡', at(0, 15, 20), 'life', '', true],
          ['期末复习计划提交', at(2, 22, 0), 'exam', '', false],
          ['选课系统确认', at(4, 17, 0), 'admin', '', false],
          ['实验室安全培训报名', at(9, 12, 0), 'admin', '', false],
        ]
      : [
          ['Additive manufacturing report', at(-1, 23, 59), 'course', 'Overdue example', false],
          ['AI course coding exercise', endOfToday.toISOString(), 'course', '', false],
          ['Long-run check-in', at(0, 15, 20), 'life', '', true],
          ['Final exam review plan', at(2, 22, 0), 'exam', '', false],
          ['Confirm course selection', at(4, 17, 0), 'admin', '', false],
          ['Lab safety training sign-up', at(9, 12, 0), 'admin', '', false],
        ];
  return rows.map(([title, due, category, note, done], index) => ({
    id: newId(), sampleKey: index, title, due, category, note, done, createdAt: now.toISOString(),
  }));
}

export const EXAMPLE_NOTICES: Record<Lang, string> = {
  en: 'Reminder: Physics homework due tomorrow 11:59 PM, please submit on the course portal.',
  zh: '请大家于明天23:59前提交增材制造课程报告。',
};
