import { describe, expect, it } from 'vitest';
import { parseNotice, parseNotices } from './parser';

// Thursday, 2026-12-24 10:00 local time — fixed "now" for all cases.
const NOW = new Date(2026, 11, 24, 10, 0, 0);

function due(text: string): Date | null {
  return parseNotice(text, NOW).due;
}

function expectDue(text: string, y: number, mo: number, d: number, h = 23, min = 59) {
  const got = due(text);
  expect(got, text).not.toBeNull();
  expect(
    [got!.getFullYear(), got!.getMonth() + 1, got!.getDate(), got!.getHours(), got!.getMinutes()],
    text,
  ).toEqual([y, mo, d, h, min]);
}

describe('Chinese date expressions', () => {
  it('今天', () => expectDue('今天交实验报告', 2026, 12, 24));
  it('明天', () => expectDue('明天交作业', 2026, 12, 25));
  it('后天', () => expectDue('后天考试', 2026, 12, 26));
  it('大后天', () => expectDue('大后天提交材料', 2026, 12, 27));
  it('3天后', () => expectDue('3天后交论文', 2026, 12, 27));
  it('三天后 (Chinese numeral)', () => expectDue('三天后交论文', 2026, 12, 27));
  it('本周五', () => expectDue('本周五交作业', 2026, 12, 25));
  it('下周五', () => expectDue('下周五交作业', 2027, 1, 1));
  it('下周一', () => expectDue('下周一上课交报告', 2026, 12, 28));
  it('周六 (bare weekday = next occurrence)', () => expectDue('周六团建', 2026, 12, 26));
  it('星期日', () => expectDue('星期日交周报', 2026, 12, 27));
  it('12月30日', () => expectDue('12月30日截止', 2026, 12, 30));
  it('12月30日23:59', () => expectDue('作业12月30日23:59截止', 2026, 12, 30, 23, 59));
  it('2027年1月5日', () => expectDue('2027年1月5日考试', 2027, 1, 5));
  it('1月5日 rolls to next year when past', () => expectDue('1月5日交作业', 2027, 1, 5));
  it('明天下午3点半', () => expectDue('明天下午3点半开会交材料', 2026, 12, 25, 15, 30));
  it('明天晚上8点', () => expectDue('明天晚上8点交作业', 2026, 12, 25, 20, 0));
  it('12/30', () => expectDue('12/30 前提交', 2026, 12, 30));
});

describe('English date expressions', () => {
  it('today', () => expectDue('Homework due today', 2026, 12, 24));
  it('tomorrow', () => expectDue('Submit the lab report tomorrow', 2026, 12, 25));
  it('day after tomorrow', () => expectDue('Quiz day after tomorrow', 2026, 12, 26));
  it('in 5 days', () => expectDue('Essay due in 5 days', 2026, 12, 29));
  it('this Friday', () => expectDue('Assignment due this Friday', 2026, 12, 25));
  it('next Friday', () => expectDue('Assignment due next Friday', 2027, 1, 1));
  it('next Monday', () => expectDue('Reading due next Monday', 2026, 12, 28));
  it('Dec 30', () => expectDue('Project due Dec 30', 2026, 12, 30));
  it('December 30th, 2026', () => expectDue('Due December 30th, 2026', 2026, 12, 30));
  it('30 Dec', () => expectDue('Due 30 Dec', 2026, 12, 30));
  it('Jan 5 rolls to next year', () => expectDue('Exam on Jan 5', 2027, 1, 5));
  it('Dec 30, 11:59 PM', () => expectDue('Submit by Dec 30, 11:59 PM', 2026, 12, 30, 23, 59));
  it('tomorrow 11pm', () => expectDue('Homework tomorrow 11pm', 2026, 12, 25, 23, 0));
  it('2026-12-30 18:00', () => expectDue('Deadline 2026-12-30 18:00', 2026, 12, 30, 18, 0));
});

describe('no date / category / title', () => {
  it('returns null due instead of guessing', () => {
    const r = parseNotice('记得复习一下上周的内容', NOW);
    expect(r.due).toBeNull();
    expect(r.matchedDateText).toBeNull();
  });
  it('empty input', () => {
    expect(parseNotice('   ', NOW).due).toBeNull();
  });
  it('detects exam category (Chinese)', () => {
    expect(parseNotice('下周五期末考试', NOW).category).toBe('exam');
  });
  it('detects admin category (English)', () => {
    expect(parseNotice('Course registration closes Dec 30', NOW).category).toBe('admin');
  });
  it('detects life category', () => {
    expect(parseNotice('明天宿舍聚餐', NOW).category).toBe('life');
  });
  it('defaults to course', () => {
    expect(parseNotice('明天交作业', NOW).category).toBe('course');
  });
  it('extracts a usable title without the date phrase', () => {
    const r = parseNotice('请大家于12月30日23:59前提交增材制造课程报告', NOW);
    expect(r.title).toContain('增材制造课程报告');
    expect(r.title).not.toContain('12月30日');
  });
  it('extracts English title', () => {
    const r = parseNotice('Physics homework due tomorrow', NOW);
    expect(r.title.toLowerCase()).toContain('physics homework');
  });
});

describe('Calendar validation', () => {
  it.each([
    '2月30日', '13月1日', '2027年2月29日', '2026-04-31', '2026/00/01',
    '2/30', '12-00', 'Feb 29', '31 April 2027',
  ])('leaves the deadline blank for %s', (text) => {
    expect(parseNotice(text, NOW)).toMatchObject({ due: null, matchedDateText: null });
  });

  it('accepts a real leap day', () => {
    expectDue('2028年2月29日', 2028, 2, 29);
  });
});

describe('parseNotices', () => {
  it('splits numbered Chinese assignments and parses each deadline independently', () => {
    const results = parseNotices([
      '1. 高数作业下周五23:59前提交',
      '2、英语演讲稿12月30日18:00前发到邮箱',
      '（3）实验报告明天晚上8点前交',
    ].join('\n'), NOW);
    expect(results.map(r => r.due)).toEqual([
      new Date(2027, 0, 1, 23, 59), new Date(2026, 11, 30, 18), new Date(2026, 11, 25, 20),
    ]);
    expect(results.map(r => r.title)).toEqual(['高数作业', '英语演讲稿', '实验报告']);
  });

  it('strips English bullets and keeps categories separate', () => {
    const results = parseNotices('- Math exam tomorrow\r\n- Course registration closes Dec 30', NOW);
    expect(results.map(r => r.category)).toEqual(['exam', 'admin']);
    expect(results[0].title).toBe('Math exam');
  });

  it.each(['；', ';'])('splits inline items at %s', separator => {
    expect(parseNotices('今天作业' + separator + '明天考试', NOW))
      .toEqual(['今天作业', '明天考试'].map(item => parseNotice(item, NOW)));
  });

  it('preserves the single notice result', () => {
    const text = 'Reminder: Physics homework due next Friday 11:59 PM';
    expect(parseNotices(text, NOW)).toEqual([parseNotice(text, NOW)]);
  });

  it('keeps undated and invalid items without borrowing a date', () => {
    const results = parseNotices('明天交作业；实验报告；2月30日考试', NOW);
    expect(results.map(r => r.due)).toEqual([new Date(2026, 11, 25, 23, 59), null, null]);
    expect(results[1].title).toBe('实验报告');
  });

  it('deduplicates exact items after removing markers', () => {
    expect(parseNotices('* Math tomorrow\n• Math tomorrow\nMath today', NOW))
      .toEqual(['Math tomorrow', 'Math today'].map(item => parseNotice(item, NOW)));
  });

  it('skips headings and empty lines', () => {
    expect(parseNotices('本周作业安排：\n\n今天作业\nAssignments:\n- Essay tomorrow', NOW))
      .toEqual(['今天作业', 'Essay tomorrow'].map(item => parseNotice(item, NOW)));
  });
});

describe('submission instructions', () => {
  it.each([
    ['英语演讲稿12月30日18:00前发到邮箱', '英语演讲稿'],
    ['英语演讲稿明天提交', '英语演讲稿'],
    ['实验报告明天交', '实验报告'],
    ['Speech draft due tomorrow, please send to my email', 'Speech draft'],
    ['Speech draft due tomorrow, submit via email', 'Speech draft'],
    ['Physics homework due next Friday 11:59 PM, please submit on the course portal.', 'Physics homework'],
    ['Email etiquette due tomorrow', 'Email etiquette'],
  ])('%s', (text, title) => {
    expect(parseNotice(text, NOW).title).toBe(title);
  });
  it('preserves the deadline', () => {
    expectDue('英语演讲稿12月30日18:00前发到邮箱', 2026, 12, 30, 18, 0);
  });
});

describe('clock validation', () => {
  it.each(['25:00', '12:60', '00:30 PM', '13pm', '9:99 AM', '25点', '下午3点70分',
    '9:00–11:00', '9-11 PM', '9点到11点', '9 AM or noon', '9:00 and 25:00',
  ])('asks for review of %s', clock => {
    const result = parseNotice('Report tomorrow ' + clock, NOW);
    expect(result.due).toBeNull();
    expect(result.timeStatus).toBe('invalid');
  });

  it('recognizes noon', () => expectDue('Report tomorrow at noon', 2026, 12, 25, 12, 0));
  it('marks only implicit end of day', () => {
    expect(parseNotice('Report tomorrow', NOW).timeStatus).toBe('default');
    expect(parseNotice('Report tomorrow 23:59', NOW).timeStatus).toBeUndefined();
  });
});

it.each([
  ['前端开发作业明天交', '前端开发作业'],
  ['周五下午3点交论文', '论文'],
  ['数学作业明天交给老师', '数学作业'],
  ['Essay due Jan 5, 2028 at 9:30 AM', 'Essay'],
  ['明天前提交前端开发', '前端开发'],
  ['明天社交实践', '社交实践'],
])('keeps the task title in %s', (notice, title) => {
  expect(parseNotice(notice, NOW).title).toBe(title);
});

it.each(['9:00–11:00', '9:00-11', '9-11 PM', '上午9点至下午3点'])(
  'removes the whole range %s and requires a deadline', range => {
    const result = parseNotice('报告明天' + range, NOW);
    expect(result.title).toBe('报告');
    expect(result.due).toBeNull();
    expect(result.timeStatus).toBe('invalid');
  },
);
