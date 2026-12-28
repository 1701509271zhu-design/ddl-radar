/**
 * DDL Radar notice parser.
 *
 * A hand-written, fully on-device rule engine that extracts a task title,
 * due date/time and category from a pasted class/club notice in English
 * or Chinese. It never guesses a date: when no recognizable date
 * expression is found, `due` is null and the UI asks the user to fill
 * it in manually.
 */
import type { Category } from './types';

export interface ParseResult {
  title: string;
  /** Parsed due datetime, or null when no date could be recognized. */
  due: Date | null;
  timeStatus?: 'default' | 'invalid';
  category: Category;
  /** The exact substring that produced the date (for transparency in UI). */
  matchedDateText: string | null;
}

const CN_NUM: Record<string, number> = {
  一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
  十一: 11, 十二: 12, 十三: 13, 十四: 14, 十五: 15, 二十: 20, 三十: 30,
};

function cnNum(s: string): number | null {
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  if (s in CN_NUM) return CN_NUM[s];
  // e.g. 二十三
  const m = s.match(/^([一二三四五六七八九])十([一二三四五六七八九])?$/);
  if (m) return CN_NUM[m[1]] * 10 + (m[2] ? CN_NUM[m[2]] : 0);
  return null;
}

const CN_WEEKDAY: Record<string, number> = {
  日: 0, 天: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6,
};

const EN_MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7,
  sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10,
  dec: 11, december: 11,
};

const EN_WEEKDAY: Record<string, number> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3, thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5, saturday: 6, sat: 6,
};

function atDay(base: Date, addDays: number): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() + addDays);
  return d;
}

/** Date of `weekday` (0=Sun) in the current Mon–Sun week. */
function thisWeekWeekday(now: Date, weekday: number): Date {
  const dow = now.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = atDay(now, mondayOffset);
  const targetOffset = weekday === 0 ? 6 : weekday - 1;
  return atDay(monday, targetOffset);
}

/** Next occurrence of `weekday`, today included. */
function nextWeekday(now: Date, weekday: number): Date {
  const diff = (weekday - now.getDay() + 7) % 7;
  return atDay(now, diff);
}

interface DateHit {
  date: Date; // calendar day (time set later)
  text: string;
  index: number;
}

function findDate(text: string, now: Date): DateHit | null {
  const hits: DateHit[] = [];
  const push = (date: Date, m: RegExpMatchArray) =>
    hits.push({ date, text: m[0], index: m.index ?? 0 });

  let m: RegExpMatchArray | null;

  // Resolve the intended year before checking for JavaScript Date overflow.
  function addCalendarDate(match: RegExpMatchArray, month: number, day: number, year?: string) {
    let y = year ? Number(year) : now.getFullYear();
    if (!year && (month < now.getMonth() || (month === now.getMonth() && day < now.getDate()))) {
      y++;
    }
    const date = new Date(y, month, day);
    if (date.getFullYear() !== y || date.getMonth() !== month || date.getDate() !== day) {
      return false;
    }
    push(date, match);
    return true;
  }

  // 2026-12-30 / 2026/12/30
  if ((m = text.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?!\d)/))) {
    if (!addCalendarDate(m, +m[2] - 1, +m[3], m[1])) return null;
  }
  // 2026年12月30日 / 12月30日
  if ((m = text.match(/(?<!\d)(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/))) {
    if (!addCalendarDate(m, +m[2] - 1, +m[3], m[1])) return null;
  }
  // 12/30 or 12-30
  if ((m = text.match(/(?<![\d/-])(\d{1,2})[/-](\d{1,2})(?![\d/-])/))) {
    if (!addCalendarDate(m, +m[1] - 1, +m[2])) return null;
  }
  // Dec 30 / December 30th, 2026
  const monthNames = Object.keys(EN_MONTHS).sort((a, b) => b.length - a.length).join('|');
  const reMonthDay = new RegExp(
    `\\b(${monthNames})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,?\\s*(\\d{4}))?\\b`, 'i');
  if ((m = text.match(reMonthDay))) {
    const month = EN_MONTHS[m[1].toLowerCase()];
    if (!addCalendarDate(m, month, +m[2], m[3])) return null;
  }
  // 30 Dec / 30th December
  const reDayMonth = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${monthNames})\\.?(?:\\s*,?\\s*(\\d{4}))?\\b`, 'i');
  if ((m = text.match(reDayMonth))) {
    const month = EN_MONTHS[m[2].toLowerCase()];
    if (!addCalendarDate(m, month, +m[1], m[3])) return null;
  }

  // Chinese relative days (longest first so 大后天 wins over 后天)
  const cnRelative: Array<[RegExp, number]> = [
    [/大后天/, 3],
    [/后天/, 2],
    [/明天|明日/, 1],
    [/今天|今日|今晚/, 0],
  ];
  for (const [re, add] of cnRelative) {
    if ((m = text.match(re))) { push(atDay(now, add), m); break; }
  }
  // N天后 / N天内
  if ((m = text.match(/(\d+|[一二两三四五六七八九十]+)\s*天[后内]/))) {
    const n = cnNum(m[1]);
    if (n !== null) push(atDay(now, n), m);
  }
  // 下下周X / 下周X / 本周X / 这周X / 周X / 星期X
  if ((m = text.match(/(下下|下|本|这)?(?:周|星期|礼拜)([一二三四五六日天])/))) {
    const wd = CN_WEEKDAY[m[2]];
    let d: Date;
    if (m[1] === '下下') d = atDay(thisWeekWeekday(now, wd), 14);
    else if (m[1] === '下') d = atDay(thisWeekWeekday(now, wd), 7);
    else if (m[1] === '本' || m[1] === '这') d = thisWeekWeekday(now, wd);
    else d = nextWeekday(now, wd);
    push(d, m);
  }

  // English relative days
  const lower = text;
  const enRelative: Array<[RegExp, number]> = [
    [/\bday after tomorrow\b/i, 2],
    [/\btomorrow\b/i, 1],
    [/\btoday\b|\btonight\b/i, 0],
  ];
  for (const [re, add] of enRelative) {
    if ((m = lower.match(re))) { push(atDay(now, add), m); break; }
  }
  if ((m = lower.match(/\bin\s+(\d+)\s+days?\b/i))) {
    push(atDay(now, +m[1]), m);
  }
  // (this|next) Friday / on Friday / Friday
  const wdNames = Object.keys(EN_WEEKDAY).sort((a, b) => b.length - a.length).join('|');
  const reWeekday = new RegExp(`\\b(this|next)?\\s*(${wdNames})\\b`, 'i');
  if ((m = lower.match(reWeekday))) {
    const wd = EN_WEEKDAY[m[2].toLowerCase()];
    let d: Date;
    if (m[1] === 'next') d = atDay(thisWeekWeekday(now, wd), 7);
    else if (m[1] === 'this') d = thisWeekWeekday(now, wd);
    else d = nextWeekday(now, wd);
    push(d, m);
  }

  if (hits.length === 0) return null;
  // Prefer the earliest-mentioned date in the notice; on ties, the longest match
  // (so "2026年12月30日" beats the inner "12月30日").
  hits.sort((a, b) => a.index - b.index || b.text.length - a.text.length);
  return hits[0];
}

// Read all clock expressions before choosing a deadline. A range or
// multiple clocks needs review, even when one endpoint looks valid.
function readTime(text: string) {
  const clock = /(?<!\d)\d+[:：]\d+(?:[:：]\d+)?(?:\s*[ap]m\b)?|(?<!\d)\d+\s*[ap]m\b|\bnoon\b|(?:上午|早上|中午|下午|晚上|夜里)?\s*(?:\d+|[一二两三四五六七八九十]+)点(?:半|\d+\s*分?)?/gi;
  // Include a bare endpoint only beside a clock, so month-day dates stay intact.
  const separator = String.raw`\s*(?:[-–—~至到]|\bto\b)\s*`;
  const endpoint = String.raw`(?:${clock.source})`;
  const range = new RegExp(
    `${endpoint}${separator}(?:${endpoint}|\\d{1,2}(?!\\d))|(?<!\\d)\\d{1,2}${separator}${endpoint}`, 'i');
  const interval = text.match(range);
  if (interval) return { spans: [interval[0]], status: 'invalid' as const };
  const spans = text.match(clock) ?? [];
  if (spans.length === 0) return { spans, status: 'default' as const };
  const time = spans.length === 1 ? parseClock(spans[0].trim()) : null;
  return time ? { spans, time } : { spans, status: 'invalid' as const };
}

function parseClock(token: string) {
  if (/^noon$/i.test(token)) return { hours: 12, minutes: 0 };
  const numeric = token.match(/^(\d{1,2})(?:[:：](\d{2}))?\s*([ap]m)?$/i);
  if (numeric) {
    let hours = Number(numeric[1]);
    const minutes = Number(numeric[2] ?? 0);
    if (hours > 23 || minutes > 59) return null;
    if (numeric[3]) {
      if (hours < 1 || hours > 12) return null;
      hours = hours % 12 + (numeric[3].toLowerCase() === 'pm' ? 12 : 0);
    }
    return { hours, minutes };
  }
  const zh = token.match(/^(上午|早上|中午|下午|晚上|夜里)?(.+?)点(半|(\d{1,2})\s*分?)?$/);
  if (!zh) return null;
  let hours = cnNum(zh[2]);
  const minutes = zh[3] === '半' ? 30 : Number(zh[4] ?? 0);
  if (hours === null || hours > 23 || minutes > 59) return null;
  if (['下午', '晚上', '夜里'].includes(zh[1]) && hours < 12) hours += 12;
  if (zh[1] === '中午' && hours < 11) hours += 12;
  return { hours, minutes };
}

const CATEGORY_KEYWORDS: Array<[Category, RegExp]> = [
  ['exam', /考试|测验|期中|期末|小测|quiz|exam|midterm|final exam|test\b/i],
  ['admin', /报名|注册|缴费|交费|申请|材料|手续|选课|registration|register|application|apply|form|fee|payment|sign[- ]?up/i],
  ['life', /宿舍|快递|聚餐|团建|体检|dorm|package|dinner|party|club meeting|社团活动/i],
  ['course', /作业|课程|实验|报告|论文|homework|assignment|lab|report|essay|project|reading/i],
];

function detectCategory(text: string): Category {
  for (const [cat, re] of CATEGORY_KEYWORDS) {
    if (re.test(text)) return cat;
  }
  return 'course';
}

function extractTitle(text: string, removeSpans: string[]): string {
  let t = text;
  for (const span of removeSpans) {
    if (span) t = t.split(span).join(' ');
  }
  // Drop common notice filler in both languages.
  t = t
    .replace(/【[^】]*】/g, ' ')
    .replace(/(?:请)?(?:发送到|发到|发至|发送至)(?:老师|指定)?邮箱[。！!\s]*$/, ' ')
    .replace(/\b(?:please\s+)?(?:submit|send|turn in|hand in)\s+(?:via|by|to|on)\s+(?:(?:my|the|your)\s+)?(?:e-?mail|inbox|course portal)[.!\s]*$/i, ' ')
    .replace(/请(大家|同学们|各位)?(于|在)?/g, ' ')
    .replace(/(?:截止|之前|\s前(?!端|沿|景|言|期))(?:提交|完成|上交|交(?!给|通|流|易))?/g, ' ')
    .replace(/交给老师[。！!\s]*$/, ' ')
    .replace(/^\s*(?:提交|上交|交(?=论文|作业|报告|实验))/, ' ')
    .replace(/\b(due|deadline|submit|by|before|please|reminder|note)\b[:：]?/gi, ' ')
    .replace(/[，。；：、,.!?！？;:\n\r\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  t = t.replace(/\s+(?:提交|上交|交|at|hand in|turn in)$/i, '');
  // Prefer the first meaningful chunk; keep it short enough for a card.
  if (t.length > 60) t = t.slice(0, 60).trim();
  return t;
}

export function parseNotice(text: string, now: Date = new Date()): ParseResult {
  const clean = text.trim();
  const category = detectCategory(clean);
  if (!clean) return { title: '', due: null, category, matchedDateText: null };

  const { spans, status, time } = readTime(clean);
  // A range such as 9:00-11 contains a misleading month-day fragment.
  const dateText = status === 'invalid'
    ? spans.reduce((rest, span) => rest.replace(span, ' '), clean)
    : clean;
  const dateHit = findDate(dateText, now);

  let due: Date | null = null;
  if (dateHit && status !== 'invalid') {
    due = new Date(dateHit.date);
    // Default to end-of-day when the notice gives a date but no time.
    due.setHours(time?.hours ?? 23, time?.minutes ?? 59, 0, 0);
  }

  const title = extractTitle(clean, [dateHit?.text ?? '', ...spans]);
  return { title, due, category, timeStatus: status, matchedDateText: dateHit?.text ?? null };
}

/** Split a list before parsing so dates and categories stay local to each item. */
export function parseNotices(text: string, now: Date = new Date()): ParseResult[] {
  const items = new Set<string>();
  for (const segment of text.split(/[\r\n;；]/)) {
    const item = segment.trim()
      .replace(/^(?:\d+[.、](?!\d)|[（(]\d+[）)]|[-*•])\s*/, '')
      .trim();
    if (!item || /[:：]$/.test(item)) continue;
    items.add(item);
  }
  return Array.from(items, (item) => parseNotice(item, now));
}
