import { expect, it } from 'vitest';
import { STRINGS } from './i18n';
import { sampleTasks } from './sample';
import { urgencyOf, URGENCY_ORDER } from './types';

for (const lang of ['en', 'zh'] as const) {
  it.each([0, 1, 2, 3, 4, 5, 6])(`${lang} sample groups on weekday %i`, day => {
    // Start on Sunday and cross the year boundary.
    const now = new Date(2026, 11, 27 + day, 23, 59, 59, 999);
    const open = sampleTasks(lang, now).filter(task => !task.done);
    expect(open.map(task => urgencyOf(new Date(task.due), now))).toEqual(URGENCY_ORDER);
  });
}

it.each([4, 7])('labels deadlines %i days away in both languages', days => {
  const now = new Date(2026, 11, 27);
  const group = urgencyOf(new Date(2026, 11, 27 + days), now);
  expect(STRINGS.en.urgency[group]).toBe('Next 7 days');
  expect(STRINGS.zh.urgency[group]).toBe('未来7天');
});
