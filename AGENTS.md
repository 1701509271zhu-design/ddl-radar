# DDL Radar — Agent Instructions

This file is shared context for AI coding assistants (Codex, Muse) working on this repo. Read it before making changes.

## Project

- **What**: DDL Radar, a student deadline manager for Cosmo Hacks 2026 (student hackathon, theme: Tech for Student & Community Life).
- **Core idea**: Paste a class/club notice (English or Chinese) → parse title, due date/time, category → confirm → task joins an urgency-graded list. "Paste, don't type."
- **Deadline**: Submit by 2027-01-18 16:00 CST (UTC-6). Internal target: 2027-01-17.
- **Submission needs**: public GitHub repo, 2-3 minute demo video, AI use disclosed.

## Stack & constraints

- Vite + React + TypeScript, single-page app, **no backend**. Data in localStorage only.
- Notice parser (`src/parser.ts`) is a local rule engine for EN/ZH date expressions. **No paid APIs, no API keys** — demo must work offline and free.
- UI bilingual EN/ZH, default English. All user-facing strings go through `src/i18n.ts`.
- Keep it simple and robust over clever. Judges value a working demo over feature count.

## Roles

- **Owner (human)**: decides features, tests on their machine, commits and pushes, records demo video.
- **Codex**: main implementation work in this repo on the owner's machine.
- **Muse （大肥鱼）**: project plan, parser rules & test cases, README/Devpost copy, reviewing diffs/screenshots the owner shares.

## Working rules for agents

1. Before coding, state a short plan; after coding, run `npm test` and `npm run build` and report results honestly.
2. Parser changes must come with new test cases in `src/parser.test.ts`. Never make the parser guess a date silently — if unsure, surface it in the confirmation card for manual entry.
3. Small, focused commits with clear English messages, e.g. `Add week view`, `Fix next-Friday parsing`.
4. Do not commit `node_modules/`, `dist/`, `.env`, or secrets. `.gitignore` already covers these.
5. Do not remove the AI-use disclosure from README.
6. If a change affects user-facing behavior, update README and note it for the Devpost page.

## Current status / next tasks

- [x] MVP: task CRUD + check-off, urgency tiers, today focus + progress ring, EN/ZH notice parser with confirmation card, sample data, bilingual UI
- [ ] Owner verifies locally (`npm install && npm run dev`)
- [ ] Week view (7-day overview)
- [ ] Completion stats (this week done, streak)
- [ ] Import/export JSON
- [ ] Deploy to GitHub Pages, add demo link to README + Devpost
- [ ] Screenshots for Devpost gallery
- [ ] Demo video script + recording (owner)
