import { useEffect, useMemo, useState } from 'react';
import { parseNotices } from './parser';
import { STRINGS, type Lang } from './i18n';
import { EXAMPLE_NOTICES, sampleTasks } from './sample';
import {
  URGENCY_ORDER, newId, sortTasks, urgencyOf,
  type Category, type Task, type Urgency,
} from './types';

const STORAGE_KEY = 'ddl-radar-tasks-v1';
const LANG_KEY = 'ddl-radar-lang';

interface Draft {
  key: string;
  title: string;
  dueLocal: string; // value for <input type="datetime-local">
  category: Category;
  note: string;
  matchedDateText: string | null;
  timeStatus?: 'default' | 'invalid';
  noDate: boolean;
  editingId: string | null;
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Task[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function ProgressRing({ ratio }: { ratio: number | null }) {
  const label = ratio === null ? '—' : `${Math.round(ratio * 100)}%`;
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ring" width="76" height="76" viewBox="0 0 76 76" role="img"
      aria-label={label}>
      <circle cx="38" cy="38" r={r} className="ring-track" />
      <circle cx="38" cy="38" r={r} className="ring-value"
        strokeDasharray={c} strokeDashoffset={c * (1 - (ratio ?? 0))} />
      <text x="38" y="43" textAnchor="middle" className="ring-text">
        {label}
      </text>
    </svg>
  );
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() =>
    localStorage.getItem(LANG_KEY) === 'zh' ? 'zh' : 'en');
  const t = STRINGS[lang];

  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [deleted, setDeleted] = useState<Task | null>(null);

  useEffect(() => {
    if (!deleted) return;
    const timer = window.setTimeout(() => setDeleted(null), 5000);
    return () => window.clearTimeout(timer);
  }, [deleted]);

  function deleteTask(task: Task) {
    setDeleted(task);
    setTasks(prev => prev.filter(x => x.id !== task.id));
    setDrafts(prev => prev.filter(d => d.editingId !== task.id));
  }

  function clearAll() {
    if (!window.confirm(t.confirmClearAll(tasks.length))) return;
    setDeleted(null);
    setTasks([]);
    setDrafts(prev => prev.filter(d => !d.editingId));
  }

  function loadSamples() {
    const time = new Date();
    const samples = sampleTasks(lang, time);
    setNow(time);
    setView('all');
    setTasks(prev => [...prev, ...samples.filter(sample =>
      !prev.some(task => task.sampleKey === sample.sampleKey))]);
  }

  const [notice, setNotice] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const batch = drafts.length > 1;
  const missingDates = drafts.flatMap((d, i) => d.dueLocal ? [] : [i + 1]);
  const canSubmit = drafts.length > 0 && !missingDates.length && drafts.every(d => d.title.trim());
  const [view, setView] = useState<'all' | 'today'>('all');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }, [tasks]);
  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  const sorted = useMemo(() => sortTasks(tasks), [tasks]);
  const open = sorted.filter((x) => !x.done);
  const stats = useMemo(() => ({
    open: open.length,
    today: open.filter((x) => urgencyOf(new Date(x.due), now) === 'today').length,
    overdue: open.filter((x) => urgencyOf(new Date(x.due), now) === 'overdue').length,
  }), [open, now]);

  const focusTasks = sorted.filter((x) => {
    const u = urgencyOf(new Date(x.due), now);
    return u === 'overdue' || u === 'today';
  });
  const todayTasks = focusTasks.filter((x) => new Date(x.due).toDateString() === now.toDateString());
  const focusDone = todayTasks.filter((x) => x.done).length;
  const focusRatio = todayTasks.length === 0 ? null : focusDone / todayTasks.length;

  const visible = view === 'today' ? focusTasks : sorted;
  const groups = useMemo(() => {
    const map = new Map<Urgency, Task[]>();
    for (const task of visible) {
      if (task.done) continue;
      const key = urgencyOf(new Date(task.due), now);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(task);
    }
    return URGENCY_ORDER.filter((u) => map.has(u)).map((u) => [u, map.get(u)!] as const);
  }, [visible, now]);

  function handleParse(text: string) {
    setDrafts(parseNotices(text).map(result => ({
      key: newId(),
      title: result.title,
      dueLocal: result.due ? toLocalInput(result.due) : '',
      category: result.category,
      note: '',
      timeStatus: result.timeStatus,
      matchedDateText: result.matchedDateText,
      noDate: result.due === null,
      editingId: null,
    })));
  }

  function startManual() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(23, 59, 0, 0);
    setDrafts([{
      key: newId(),
      title: '', dueLocal: toLocalInput(d), category: 'course', note: '',
      matchedDateText: null, noDate: false, editingId: null,
    }]);
  }

  function startEdit(task: Task) {
    setDrafts([{
      key: newId(),
      title: task.title, dueLocal: toLocalInput(new Date(task.due)),
      category: task.category, note: task.note,
      matchedDateText: null, noDate: false, editingId: task.id,
    }]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function submitDrafts() {
    if (!canSubmit) return;
    const first = drafts[0];
    if (first.editingId) {
      setTasks(prev => prev.map(task => task.id === first.editingId
        ? { ...task, title: first.title.trim(), due: new Date(first.dueLocal).toISOString(),
            category: first.category, note: first.note }
        : task));
    } else {
      const createdAt = new Date().toISOString();
      const additions = drafts.map(d => ({
        id: d.key, title: d.title.trim(), due: new Date(d.dueLocal).toISOString(),
        category: d.category, note: d.note, done: false, createdAt,
      }));
      setTasks(prev => [...prev, ...additions]);
      setNotice('');
    }
    setDrafts([]);
  }

  function relativeTime(iso: string) {
    const due = new Date(iso);
    const delta = due.getTime() - now.getTime();
    const minutes = Math.abs(delta) / 60_000;
    if (delta < 0) {
      if (minutes < 60) return t.lateMinutes(Math.max(1, Math.floor(minutes)));
      if (minutes < 1440) return t.lateHours(Math.floor(minutes / 60));
      return t.lateDays(Math.floor(minutes / 1440));
    }
    // Count local calendar days independently of daylight-saving shifts.
    const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    const days = (day(due) - day(now)) / 86_400_000;
    if (days > 1) return t.daysLeft(days);
    if (days === 1) return t.tomorrow;
    if (minutes < 1) return t.dueNow;
    return minutes < 60 ? t.inMinutes(Math.ceil(minutes)) : t.inHours(Math.floor(minutes / 60));
  }

  const fmtDue = (iso: string) =>
    new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', {
      year: new Date(iso).getFullYear() === now.getFullYear() ? undefined : 'numeric',
      month: 'short', day: 'numeric', weekday: 'short',
      hour: 'numeric', minute: '2-digit',
    }).format(new Date(iso));

  return (
    <div className="page">
      <header className="hero">
        <div className="hero-top">
          <div className="logo" aria-hidden="true">
            <span className="logo-dot" />
            <span className="logo-ring r1" />
            <span className="logo-ring r2" />
          </div>
          <button className="lang-toggle" onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}>
            {lang === 'en' ? '中文' : 'EN'}
          </button>
        </div>
        <h1>DDL Radar</h1>
        <p className="tagline">{t.tagline}</p>
        <div className="stats">
          <span><strong>{stats.open}</strong> {t.statsOpen}</span>
          <span><strong>{stats.today}</strong> {t.statsToday}</span>
          <span className={stats.overdue > 0 ? 'stat-alert' : ''}>
            <strong>{stats.overdue}</strong> {t.statsOverdue}
          </span>
        </div>
      </header>

      <main>
        <section className="card paste-card">
          <h2><label htmlFor="notice">{t.pasteTitle}</label></h2>
          <p className="hint">{t.pasteHint}</p>
          <textarea id="notice"
            value={notice}
            onChange={(e) => setNotice(e.target.value)}
            placeholder={t.pastePlaceholder}
            rows={batch ? 4 : 3}
          />
          <div className="row wrap">
            <button className="btn primary" onClick={() => handleParse(notice)} disabled={!notice.trim()}>
              {t.parse}
            </button>
            <button className="btn ghost" onClick={() => { setNotice(EXAMPLE_NOTICES[lang]); handleParse(EXAMPLE_NOTICES[lang]); }}>
              {t.tryExample}
            </button>
            <button className="btn batch-example" aria-describedby="batch-hint" onClick={() => {
              setNotice(t.batchExample);
              handleParse(t.batchExample);
            }}>
              {t.tryBatch}
              <small id="batch-hint" aria-hidden="true">{t.batchHint}</small>
            </button>
            <button className="btn ghost" onClick={startManual}>{t.addManually}</button>
          </div>

          {drafts.length > 0 && (
            <div className="confirm">
              <h3>{batch ? t.reviewBatch(drafts.length) : drafts[0].editingId ? t.editTask : t.confirmTitle}</h3>
              {drafts.map((draft, i) => {
                const setDraft = (updated: Draft) =>
                  setDrafts(prev => prev.map(d => d.key === draft.key ? updated : d));
                return (
                  <div key={draft.key} className={batch ? 'batch-item' : undefined}>
                    {batch && (
                      <div className="batch-heading">
                        <strong>{t.item(i + 1)}</strong>
                        <button className="btn small danger"
                          aria-label={t.delete + ' ' + t.item(i + 1)}
                          onClick={() => setDrafts(prev => prev.filter(d => d.key !== draft.key))}>
                          {t.delete}
                        </button>
                      </div>
                    )}
                    {draft.timeStatus === 'invalid' && <p className="warn">{t.invalidTime}</p>}
                    {draft.timeStatus === 'default' && draft.dueLocal && <p className="matched">{t.defaultTime}</p>}
                    {!batch && draft.noDate && draft.timeStatus !== 'invalid' && <p className="warn">{t.noDate}</p>}
                    {!batch && draft.matchedDateText && (
                      <p className="matched">{t.matched}: “{draft.matchedDateText}”</p>
                    )}
                    <div className={batch ? 'batch-fields' : undefined}>
                      <label>{t.title}
                        <input value={draft.title}
                          onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                      </label>
                      <div className="row wrap">
                        <label className="grow">{t.due}
                          <input type="datetime-local" aria-invalid={draft.noDate} value={draft.dueLocal}
                            onChange={(e) => setDraft({ ...draft, dueLocal: e.target.value, timeStatus: undefined, noDate: !e.target.value })} />
                        </label>
                        <label className="grow">{t.category}
                          <select value={draft.category}
                            onChange={(e) => setDraft({ ...draft, category: e.target.value as Category })}>
                            {(Object.keys(t.categories) as Category[]).map((c) => (
                              <option key={c} value={c}>{t.categories[c]}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                    {!batch && (
                      <label>{t.note}
                        <input value={draft.note}
                          onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
                      </label>
                    )}
                  </div>
                );
              })}
              {batch && missingDates.length > 0 && (
                <p role="status" className="warn">{t.missingDates(missingDates.join(lang === 'zh' ? '、' : ', '))}</p>
              )}
              <div className="row wrap">
                <button className="btn primary" onClick={submitDrafts} disabled={!canSubmit}>
                  {batch ? t.addAll(drafts.length) : drafts[0].editingId ? t.save : t.addTask}
                </button>
                <button className="btn ghost" onClick={() => setDrafts([])}>{t.cancel}</button>
              </div>
            </div>
          )}
        </section>

        <section className="card focus-card">
          <ProgressRing ratio={focusRatio} />
          <div>
            <h2>{t.todayFocus}</h2>
            <p className="hint">{focusRatio === null ? t.noToday : <>{t.todayFocusHint} · {focusDone}/{todayTasks.length} {t.done}</>}</p>
          </div>
          <div className="view-toggle" role="tablist">
            <button className={view === 'all' ? 'active' : ''} onClick={() => setView('all')}>
              {t.allTasks}
            </button>
            <button className={view === 'today' ? 'active' : ''} onClick={() => setView('today')}>
              {t.todayFocus}
            </button>
          </div>
        </section>

        <section className="list-section">
          {visible.length === 0 && (
            <div className="card empty">
              <p>{view === 'today' && tasks.length > 0 ? t.emptyToday : t.empty}</p>
              {tasks.length === 0 && (
                <button className="btn primary"
                  onClick={loadSamples}>
                  {t.loadSamples}
                </button>
              )}
            </div>
          )}

          {groups.map(([urgency, items]) => (
            <div key={urgency} className="group">
              <h3 className={`group-title u-${urgency}`}>
                {t.urgency[urgency]}
                <span className="count">{items.length}</span>
              </h3>
              {items.map((task) => {
                const u = urgencyOf(new Date(task.due), now);
                return (
                  <article key={task.id} className={`task u-${u} ${task.done ? 'is-done' : ''}`}>
                    <button
                      className="check"
                      aria-label={t.toggleTask(task.title)} aria-pressed={task.done}
                      onClick={() => setTasks((prev) =>
                        prev.map((x) => x.id === task.id ? { ...x, done: !x.done } : x))}
                    >
                      {task.done ? '✓' : ''}
                    </button>
                    <div className="task-body">
                      <div className="task-title">{task.title}</div>
                      <div className="task-meta">
                        <span className={`badge cat-${task.category}`}>{t.categories[task.category]}</span>
                        <span className="due-time">{fmtDue(task.due)}</span>
                        <span className="relative-time">{relativeTime(task.due)}</span>
                        {task.note && <span className="note">{task.note}</span>}
                      </div>
                    </div>
                    <div className="task-actions">
                      <button className="btn small ghost" onClick={() => startEdit(task)}>{t.edit}</button>
                      <button className="btn small danger"
                        onClick={() => deleteTask(task)}>
                        {t.delete}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ))}

          {visible.some((x) => x.done) && (
            <div className="group">
              <h3 className="group-title u-done">{t.done}
                <span className="count">{visible.filter((x) => x.done).length}</span>
              </h3>
              {visible.filter((x) => x.done).map((task) => (
                <article key={task.id} className="task is-done">
                  <button className="check" aria-label={t.toggleTask(task.title)} aria-pressed={task.done}
                    onClick={() => setTasks((prev) =>
                      prev.map((x) => x.id === task.id ? { ...x, done: !x.done } : x))}>✓</button>
                  <div className="task-body">
                    <div className="task-title">{task.title}</div>
                    <div className="task-meta">
                      <span className={`badge cat-${task.category}`}>{t.categories[task.category]}</span>
                      <span className="due-time">{fmtDue(task.due)}</span>
                    </div>
                  </div>
                  <div className="task-actions">
                    <button className="btn small danger"
                      onClick={() => deleteTask(task)}>
                      {t.delete}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {tasks.length > 0 && (
            <div className="row footer-actions">
              <button className="btn ghost" onClick={loadSamples}>
                {t.loadSamples}
              </button>
              {tasks.some((x) => x.done) && (
                <button className="btn ghost" onClick={() => setTasks((prev) => prev.filter((x) => !x.done))}>
                  {t.clearDone}
                </button>
              )}
              <button className="btn danger" onClick={clearAll}>{t.clearAll}</button>
            </div>
          )}
        </section>
      </main>

      {deleted && (
        <div className="undo-toast row" role="status">
          <span>{t.deleted}</span>
          <button className="btn small ghost" onClick={() => {
            setTasks(prev => [...prev, deleted]);
            setDeleted(null);
          }}>{t.undo}</button>
        </div>
      )}
      <footer>{t.footer}</footer>
    </div>
  );
}
