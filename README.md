# Overture Team Manager

Internal team-management app for Overture: FRC 7421, FTC 23619 and FLL.
Modular, in the spirit of FRC Gearbox, but built from scratch for our own workflows.

**Changing the project? Start with [context/](context/README.md).** It holds the rules: domain, permissions,
architecture, conventions and how to add a module.

## Run it

```bash
npm install
npm run dev          # API on :3001 and web on :5173
npm run typecheck    # all workspaces
npm test             # domain logic tests
npm run e2e          # browser test of the scheduler (uses its own throwaway servers)
npm run guide        # rebuild the shareable guide for mentors and coaches
npm run lint
npm run build        # production web build (web/dist)
```

The database is `server/data/team-manager.db`, seeded with demo people and one season on first run.
Delete the file to reset.

## What is in it

- **Stack**: TypeScript everywhere. React 19, Vite, Tailwind v4 and our own component library in `web/`.
  Express 5 on Node 24 with built-in SQLite in `server/`. Types, validation and permissions shared from
  `shared/`.
- **Roles**: coaches, mentors and students. Coaches approve, mentors prepare, students view published work.
- **Core**: Roster (with program and area), Seasons (one season, per-program dates) and Events (filed under a
  season and a program).
- **Scheduling module**: spreadsheet-style pit, scouting and general schedules per event. Rows are matches,
  match ranges or time blocks; drag people into cells; clash detection across schedules; publish only when
  complete. Each schedule belongs to one day of its event (one pit and one scouting schedule per day), and
  a finished day can only be changed by a coach. Editing a published schedule never hides it: students keep
  the last published version until a coach publishes the changes. Workload warnings, a no-show history,
  and read-only archived seasons round it out. A Live board per event runs today: set the current match once and every schedule shows who is
  on now and next (time schedules follow the clock), plus no-shows and replacements.
  Full-screen editing and a display view for the pit.
- **Game Day module**: one page per day of an event, for everyone: the day's shirt, meeting time and place,
  what to bring, your own shifts, and who is on now. Mentors and coaches fill in the day info.
- **Light and dark themes**, driven by design tokens.
- **Authentication is not built yet.** Sign-in is a development picker. Do not expose this to the internet
  as is. See [context/architecture.md](context/architecture.md).

A guide for mentors and coaches lives in [guide/Overture-Team-Manager-Guide.html](guide/Overture-Team-Manager-Guide.html):
one self-contained file you can send to people. It is generated from the running app; see `npm run guide`.
