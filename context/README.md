# Project context

Read this folder before changing the project. It holds the rules that are not obvious from the code:
what the team asked for, why things are shaped the way they are, and what must stay true.

| File | Read it when you are... |
| --- | --- |
| [domain.md](domain.md) | touching anything about people, seasons, events or schedules |
| [permissions.md](permissions.md) | adding a feature, a button or an endpoint (who may do it?) |
| [architecture.md](architecture.md) | adding data, endpoints or stores; changing how web and server talk |
| [conventions.md](conventions.md) | writing any code or UI |
| [modules.md](modules.md) | adding a new module |
| [collaboration.md](collaboration.md) | doing anything at all: branches, pull requests, shared files, what never to do |
| [redesign.md](redesign.md) | planning a new screen, a new module or a design change: what the app is going to become |
| [design-skills.md](design-skills.md) | designing or restyling a screen: the design guides our Claudes share, and how to install them |

## The rules that matter most

1. **Core vs modules.** Roster, Seasons and Events are *core*. Everything else is a *module* that plugs into
   the shell and files its data under a season, usually attached to an event. Do not put module logic in core,
   and do not let a module own a core concept.
2. **One permission policy.** Every "who can do this" decision goes through `can()` in
   `shared/src/permissions.ts`. The web app uses it to show or hide UI. The server uses the same function to
   accept or reject the request. Never check `user.role` directly in a component or route, and never rely on
   the UI alone: the server must enforce it.
3. **Students see modules only, and only published things** (for an edited schedule, its last published
   version). No core pages. The API must not send students
   data they should not have (drafts, emails, experience levels).
4. **Coaches approve.** Mentors prepare, coaches publish. Status changes only through the publish and
   unpublish endpoints, never through a normal save.
5. **Tokens, not colors.** UI uses design tokens so light and dark themes both work. No raw palette classes.
6. **Shared types are the contract.** Types, validation schemas and domain logic live in `shared/` and are
   imported by both web and server. Do not redefine a domain type on one side.
7. **Plan and Live are separate.** Building schedules (Plan) and running the day (the Live board: on now, next,
   no-shows) are different views with different endpoints. Live never edits the plan; Plan never records
   the day.
8. **Verify before you say it works.** `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`,
   and `npm run e2e` for scheduler or shared UI changes. Domain logic gets a test in `shared/`.

## Keeping this folder true

When a rule changes, change it here in the same commit as the code. If the code and this folder disagree,
that is a bug in one of them: find out which and fix it, do not leave both.

## Not built yet (decisions already made)

- **The redesign.** New navigation, a Home for everyone, Tasks, Announcements and one UI standard. First
  approval given, may still change, not started: see [redesign.md](redesign.md). Until a screen is rebuilt, the
  other files here are the rules.
- **Authentication.** Deliberately postponed. See "Identity" in [architecture.md](architecture.md) for the
  placeholder and the one place to replace.
- **Hosting.** Probably a DigitalOcean server, not started. Student information is private and must be kept
  secure: read "Hosting and student data" in [architecture.md](architecture.md) first.
- **More modules.** Only Scheduling exists. The module contract in [modules.md](modules.md) is how the next
  ones should be added.
