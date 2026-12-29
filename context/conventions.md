# Conventions

## TypeScript

- Strict mode everywhere. `erasableSyntaxOnly` is on: no `enum`, no parameter properties. Use
  `as const` arrays with a derived union type (see `ROLES`, `PROGRAMS` in `shared/src/types.ts`).
- `verbatimModuleSyntax` is on: import types with `import type` or `type` inside the braces.
- The server imports its own files with the `.ts` extension. Web uses the `@/` alias for `web/src`.
- Domain types come from `@overture/shared`. Do not redeclare them.
- Dates: calendar days are `YYYY-MM-DD` strings, moments are ISO datetime strings. Use the helpers in
  `web/src/core/dates.ts`; do not parse a `YYYY-MM-DD` with `new Date(string)` (it shifts by timezone).

## UI

This part describes the design as it is today. It is **not fixed**: anyone on the project may change the
look, layout and components, following "Design is open" in [collaboration.md](collaboration.md), and must
update this part in the same pull request so it stays true.

A redesign of the whole app has a first approval but is not started. Read [redesign.md](redesign.md) before a
big design change, so the work goes in the same direction.

### Use our components

Build from `web/src/components/ui` (`Button`, `Field`, `Input`, `Select`, `Checkbox`, `Badge`, `Card`,
`Modal`, `PageBar`, `ScopeButtons`, `Tabs`, `EmptyState`, `LoadingScreen`, icons). If something is missing, add it there so it is
reused, rather than styling a one-off inside a page. Icons are our own SVGs in `icons.tsx`; do not add an icon
library.

### Tokens, never raw colors

Both themes are defined by tokens in `web/src/index.css`: light values in `@theme`, dark values under
`:root[data-theme="dark"]`.

- Use token classes: `bg-surface`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-border`,
  `bg-brand-600`, `bg-brand-50`, `text-brand-ink`, and the status families `danger`, `warning`, `success`,
  `info`, `neutral` (`-soft` background, `-ink` text, `-border` outline).
- **Never** use palette classes like `bg-red-50` or `text-gray-700`. They break dark mode.
- A new token needs a light value and a dark value, and text on it must reach 4.5:1 contrast in both.
- No theme-specific code in components. If you are writing "if dark", the token is wrong.

### Forms

Wrap each control in `Field`. It ties the label to the control by id and attaches the hint or error as its
description, so a control's accessible name is exactly its label. Give icon-only buttons and bare
selects an `aria-label`. This is also what keeps the end-to-end selectors simple (`getByLabel('Kind')`).

### Telling the user things

- **Toasts** (`toast.error/warning/success/info` from `web/src/core/toast.ts`) for things that just happened:
  a failed request, a blocked action, a confirmation.
- **Notices beside the work** for ongoing state the user needs while working: "this is a draft", the list
  of clashes. On the schedule sheet these are in the side panel's Checks tab.
- Do not use `alert()`. `confirm()` is acceptable for destructive actions for now.
- API failures are toasted automatically by the stores. Do not swallow errors silently.

### Page shape: the same five zones on every page

The whole app, core and every module, follows one shape so nothing takes many clicks or a trip "back".
Build pages from `PageBar`, `ScopeButtons` and `Tabs` (`web/src/components/ui/PageBar.tsx`).

1. **Module**: the sidebar. One click from anywhere.
2. **What you are looking at**: the page title. When the page is about one event, the title *is* the
   switcher (`EventSwitcher`): click it to change event.
3. **Scope**: a small set of buttons beside the title, such as the days of an event.
4. **Tabs**: things of the same kind sit side by side (a day's schedules, the roster's programs).
5. **Content**: the thing itself, already open, with one main action at the top right.

A page leaves out the zones it does not need. The order never changes.

Three rules follow from it:

- **Open on the answer.** A module opens on the right event by itself: one happening today, else the one
  this person last looked at in that module, else the next one coming up (`useModuleEvent()` in
  `web/src/core/moduleEvent.ts`). The choice is remembered per module and is **not** shared between modules.
- **Siblings are tabs.** Never a list of cards that each open another page of the same kind.
- **No page whose only job is to pick something.** A list that only leads somewhere else becomes a switcher
  in the page title.

Keeping a page uncluttered:

- **One main button.** A page or a sheet shows the one action people usually want (Publish). Everything
  else goes in a `Menu` ("More"): Full screen, Unpublish, Delete. Destructive actions never sit next to
  the main one.
- **Say it once.** If the tab shows a schedule's name and status, the content under it does not repeat them.
- **Warnings go beside the work, not above it.** The schedule sheet's draft notice, clashes, workload and
  inactive people are in the **Checks tab** of the sheet's side panel. The tab shows the count (red for
  double-bookings). Nothing may push the sheet down the page.
- **Two things in one column take turns.** The sheet's side panel has two tabs, Students and Checks, so a
  long list of one never pushes the other out of sight. It opens on Students.
- **Detail on demand.** Show the line people need and let them open the rest: on the Live board "up next"
  is one line of names; the shift that is on now shows everything.
- **Show each person their part.** Game Day gives a student their own shifts, not every schedule.
- **One column when the amount of content varies.** Side-by-side halves only look right when both hold
  about the same amount. Game Day is one column, most urgent first.

When a new idea seems to need a page of cards, a "back" link or a second level of navigation, stop and fit
it into the five zones instead.

### Layout

- Pages render inside `AppShell` and start with a `PageBar`. Core pages follow the shape too: Roster has
  programs as tabs, Events has Upcoming and Past, Seasons has Current and Archived.
- Everything must work on a phone: tables scroll horizontally, side panels stack.
- Empty lists use `EmptyState` with a sentence about what to do next.

## Server

- Every route starts with `requireActor(req)` and, for anything that is not open to all signed-in users,
  `authorize(actor, action, target)`.
- Validate bodies with a zod schema from `shared` via `parse()`.
- Throw `HttpError` (or `notFound()`, `forbidden()`); the error handler formats the response.
- Never trust server-owned fields from the body. See "API conventions" in [architecture.md](architecture.md).

## Tests and verification

- Pure domain logic in `shared/` has tests (`shared/src/*.test.ts`, run with `npm test -w shared`).
  New rules like "can this be published" or "do these overlap" belong there with a test.
- Before calling something done: `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, and
  `npm run e2e` for anything that touches the scheduler or shared UI components.
- When you change scheduler behaviour, add or update a step in `e2e/scheduler.e2e.mjs`. If a step fails,
  decide first whether the app or the test is wrong; both have happened.
- The end-to-end test and the guide build their events **on today's date**, because Live only exists on a
  day of the event. Do not hard-code dates in them; use the `dayFromNow()` helpers.
- When you change what mentors, coaches or students see or are allowed to do, update
  `guide/guide.template.html` and run `npm run guide`.

### The schedule sheet

- The sheet uses a fixed column layout: positions share the width evenly, long names end in an ellipsis,
  and a minimum width (112px per position) makes it scroll sideways only when there are too many
  positions. A six-position scouting sheet must fit beside the side panel on a 1440px-wide screen without
  scrolling; check the guide's "plan-building" screenshot after touching widths.
- **Every cell is the same size.** A name fills its cell as a block (`PersonChip block`) at one height with
  14px text; an empty cell is a dashed slot of the same size with a plus, so gaps are obvious. Do not go
  back to small inline pills: they made the sheet look uneven and hard to read.
- The shift (match or time) is the largest text in its row; position names are normal-weight headings, not
  small grey capitals.
- **A schedule prints as a document.** "Print or save as PDF" (More menu) prints `PrintSheet`: the event,
  day and schedule name, then a plain table with full names, black on white whatever the theme. Everything
  else is hidden with `print:hidden`. When you add page chrome around a sheet, give it `print:hidden`;
  when you add something to the sheet that people need on paper, add it to `PrintSheet` too. Its fixed
  colours live in the `.print-sheet` rules of `index.css` (paper has no dark mode).
- In the browser test, select the on-screen grid as `[data-sheet] table`: the print copy is a second,
  hidden table on the same page.
- **A position's second line says who it is for.** Under each column name on the sheet: "Anyone", or the
  requirement. For editors it is a button that opens two rows of small `ToggleChips` (areas, levels) in place; it
  is not a dialog.
- **Amber means "look at this", red means "double-booked".** Someone who was placed before a position
  asked for something they do not have is amber, never red. (New placements that do not fit are refused
  with a toast, so they never appear at all.)
- **Choosing several of something uses `ToggleChips`** (the programs in the people list and in the
  "who is going" dialog), not a single-choice dropdown.
- **Two ways to place someone.** Drag a name into a cell, or click a cell and then click a name. Clicking a
  cell marks it as the target (the editor's `pickCell`); a clicked name goes there and the target moves to
  the next empty cell, so a sheet can be filled with clicks alone. Keep both working: dragging is awkward
  on a tablet.
- **The people list's filters are folded** behind one line that says what is applied ("Showing FRC, FTC ·
  students"), so names start near the top of the panel. New filters go inside that fold and into the summary.
- **The people list never hides anyone.** It is split into "Not on this schedule yet" and "Already on"
  (fewest shifts first), each row is one line, and it scrolls inside the panel.
- The read-only and display views show the plan and the day (on now, next, no-shows), not planning
  warnings. Clash colours are for people who can edit.
- The lint warnings about fast refresh on context files and `setState` in `useCollection`'s load effect are
  known and accepted.

## Writing

- Comments explain why, not what. Keep the doc comment at the top of a file accurate when you change it.
- User-facing text is plain and specific: say what happened and what to do ("Can't publish yet: 3 empty
  cells"), not "Error".
