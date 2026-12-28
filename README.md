# DDL Radar

[Live demo](https://1701509271zhu-design.github.io/ddl-radar/)

**Paste a class notice in English or Chinese, review the suggested tasks and track deadlines by urgency.**

Built for [Cosmo Hacks 2026](https://cosmohacks.devpost.com/) — theme: *Tech for Student & Community Life*.

GitHub Actions tests, builds and deploys the site to GitHub Pages on each push to `main` or when the deployment workflow is run manually.

## The problem

Student deadlines are scattered across course group chats, emails, academic portals and sticky notes. The hard part is not doing the work — it is remembering every deadline and typing each one into a planner by hand. DDL Radar removes the typing: **paste, confirm, done.**

## Features

- **One notice, multiple tasks** — Click **Try 3 tasks** to preview a bilingual feature that splits a list on line breaks or semicolons (； or ;). It skips headings ending in a colon, removes list markers and keeps only the first copy of each identical item. Review each title, deadline and category, then click **Add all**. If a date is missing or invalid, fill it in or remove that item first. Single tasks keep the original confirmation card.
- **Smart notice parsing (English + Chinese)** — Paste a notice and a hand-written, fully on-device rule engine extracts the title, due date/time and category. It removes common submission instructions from titles and understands expressions such as:
  - `Physics homework due next Friday 11:59 PM`
  - `Submit by Dec 30, 11:59 PM`
  - `请大家于12月30日23:59前提交课程报告`
  - `明天下午3点半交实验报告`, `下周五期末考试`
  - **Try an example** and **Try 3 tasks** open editable previews immediately. Review the title, date and category before saving.
- **Urgency radar** — Every task is automatically graded *Overdue / Today / Within 3 days / Next 7 days / Later*, grouped by icon and color, and sorted by due time. “Next 7 days” (未来7天) covers days 4–7 from today, even across a Sunday. Each open task shows a relative time beside its deadline. The responsive dark interface supports keyboard focus indicators and reduced motion.
- **Today focus** — The list shows overdue tasks and tasks due today. The ring counts completed tasks due today against all tasks due today, including those overdue since earlier today. Urgency and focus refresh every minute.
- **Task management** — Add, edit, delete and check off tasks with title, due datetime, category (course / exam / admin / life) and notes. Undo the most recent single deletion within five seconds. Clear completed tasks separately or confirm **Clear all** to remove every task.
- **One-click sample data** — Judges and first-time users can see every urgency band instantly. Loading samples again adds only missing sample entries.
- **Bilingual UI** — English by default, one tap to switch to Chinese.
- **Zero backend** — All data lives in your browser's `localStorage`. No account, no server, tasks stay in this browser and can be edited after the page loads without a connection.

## Screenshots

![Deadlines grouped by urgency](screenshots/01-home-urgency.png)

![Reviewing multiple tasks from one notice](screenshots/02-multi-task-split.png)

![Today focus and progress ring](screenshots/03-today-focus.png)

## Run it locally

Requirements: Node.js 18+ and npm.

```bash
npm install
npm run dev      # start the dev server (Vite prints the local URL)
npm test         # test parsing, urgency groups and relative examples (Vitest)
npm run build    # type-check + production build into dist/
npm run preview  # preview the production build
```

## How it works

| File | What it does |
|---|---|
| `src/parser.ts` | The bilingual notice parser: date/time rule engine, category detection, title extraction |
| `src/parser.test.ts` | Unit tests covering Chinese and English date expressions |
| `src/types.ts` | Task model, urgency grading and sorting |
| `src/App.tsx` | The whole UI: smart paste, confirmation card, today focus, grouped list |
| `src/i18n.ts` | English / Chinese UI strings |
| `src/sample.ts` | Relative-date sample data and example notices |

### Supported formats and limits

- Common inputs include `2027-01-05`, `Dec 30`, `12月30日`, `tomorrow`, `in 3 days`, `下周五`, `23:59`, `11 PM`, `noon` and `下午3点半`. Times use the browser’s local time zone.
- A bare weekday means its next occurrence. `next Friday` means Friday of next week. A month and day that have already passed roll into next year.
- A recognized date without a recognized clock time defaults to **23:59**, marked on the card. Missing or invalid dates, detected invalid times and time ranges require manual entry.
- The parser uses local rules. Unfamiliar wording can be missed, and a notice with several dates can select the first one. Use one deadline per line and check each preview before adding it.

## AI use disclosure

AI coding assistants (**Codex** and **Muse**) were used during development to help generate and review code and draft documentation. The project concept, feature design, parser rules and testing were directed and verified by the author, who can explain how every part of the project works. The app itself calls no AI APIs — parsing is deterministic local rules, so it is instant and private.

## What's next

- Week view and completion streaks
- Import/export and calendar (`.ics`) sync
- Optional AI parsing for especially messy notices
- Browser notification reminders
