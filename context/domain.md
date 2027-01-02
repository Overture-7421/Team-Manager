# Domain rules

Overture runs three programs: **FRC** (team 7421), **FTC** (team 23619) and **FLL**. This app manages the
people and the work across all three. The inspiration is FRC Gearbox's idea of modules, not its features.

> **Open (2 January 2027):** the redesign leaves FLL out for now, and whether it comes back is not decided. The app still has
> it, so the rules below apply as they are. See [redesign.md](redesign.md#fll-is-left-out-for-now).

Types live in `shared/src/types.ts` and `shared/src/scheduling.ts`. Validation lives in `shared/src/schemas.ts`.

## People (core: Roster)

- Three roles: **coach**, **mentor**, **student**. See [permissions.md](permissions.md).
- A person belongs to **one or more programs**. Programs are a category, not a wall: a student from FTC can
  be scheduled at an FRC event.
- A person has an **area**: Software, Mechanical, Marketing or Business. Required for students, optional for
  mentors and coaches.
- Students have an optional **experience level**: 1, 2 or 3, where 1 is new to the team and 3 is the most
  experienced. Not set means nobody has said yet. Mentors and coaches have no level. (It replaced the
  graduation year, which is gone.)
- People are deactivated (`active: false`) rather than deleted when they leave, so history stays intact.
  Only coaches can delete, and **nobody who appears on a schedule can be deleted at all** (assigned,
  covering as a replacement, in the working copy or the published version). The server answers 409.
- **Inactive people cannot be given new shifts** or chosen as replacements. Shifts they already had stay,
  and the editor flags them.
- Emails are unique.

## Seasons (core)

- A season is the **top-level folder** for everything a module stores. It is not tied to a calendar year.
- **One season covers all programs.** Each program has its own start and end dates inside the season, because
  FRC, FTC and FLL run on different calendars. A program can be left out of a season.
- Only coaches create, edit, archive or delete seasons. At least one season must always exist.
- **An archived season is read-only for everyone**, coaches included: its events cannot be changed or
  deleted, its schedules cannot be edited, published, run live or have attendance marked. Un-archiving the
  season on the Seasons page is the only change allowed.
- The app is always scoped to one **active season**, chosen in the sidebar.
- Deleting a season deletes its events and everything attached to them.

## Events (core)

- An event is a competition, scrimmage, outreach day or any other dated occasion.
- An event belongs to a season **under exactly one program category**. That program must be part of the
  season. The category is for organisation only and does not restrict who takes part.
- Events are core, not part of Scheduling, because other modules will attach data to them too
  (travel, attendance, scouting data...). Modules reference an event by `eventId`.
- Only coaches create, edit or delete events. Deleting an event deletes what is attached to it.

### Day info (core, on the event)

- Each day of an event can carry **day info**: `shirt`, `arriveBy` (a clock time), `meetAt`, `bring` and
  `notes`. All optional; an empty field is not shown. Stored on the event as `days[YYYY-MM-DD]`.
- It is core, not module data, because any module may want to show the day's shirt or meeting time.
- **Mentors and coaches can edit it**, even though the rest of an event is coach-only. It has its own
  permission (`event.editDayInfo`) and endpoint (`PUT /events/:id/days/:day`); a normal event save never
  touches it.
- **Everyone sees it at once.** There is no draft or approval for day info: a shirt colour is not an
  assignment.
- Shirt is free text. The form suggests shirts used before so the same shirt keeps one spelling.
- The same locks as schedules apply: a finished day is coach-only, an archived season is read-only.
- Changing an event's dates drops the info of days that are no longer part of it.

### Who is going (core, on the event)

- An event can carry a list of **who is going** (`participants`, person ids). Not everyone travels to an
  away event or is free for a local one.
- **No list means everyone.** An empty or missing list is "no list was made", never "nobody is going".
- It is a **filter, not a rule**. When building the event's schedules, the student list and the cell
  picker offer only the people going (the list can be switched off with "Include people who are not
  going"). Nobody is ever removed from a schedule because of it, and the server does not reject assigning
  someone who is not going; the Checks tab points them out instead.
- **Programs that go together.** Wherever people are picked for an event, the starting programs are FRC
  and FTC together for an FRC or FTC event, and FLL alone for an FLL event (`defaultProgramsFor()`). FLL is
  a separate group and is not mixed in unless someone switches it on. Any combination can be chosen.
- Mentors and coaches edit it (`event.editParticipants`, `PUT /events/:id/participants`), from the Events
  page or from the student list of a sheet. Once the event is over, only a coach can.
- Deleting a person takes them off every event's list.

## Schedules (module: Scheduling)

An event has any number of schedules, each **attached to one day of the event** (see "Days" below).
A schedule is a **spreadsheet**:

- **Columns are positions** ("Pit 1", "Red 1", "Booth lead"). Editable, addable, removable. A new pit
  schedule starts with Pit 1 to Pit 5, a scouting one with Red 1–3 and Blue 1–3.
- **Rows are shifts.** A schedule is either **by match** or **by time**, chosen at creation:
  - by match: a single match ("Q12") or a **range** ("Q5" to "Q12"). Match names are free text; a trailing
    number is what makes ranges and auto-increment work. **A bare number is a qualification match: "14",
    "q14" and "Qual 14" are all Q14.** They compare as equal everywhere and are stored and shown as "Q14"
    (`normalizeMatch()` in `shared/src/clashes.ts`). Other names ("SF2", "Finals") are kept as typed.
  - by time: a start and end time on the schedule's day.
  - every row can carry an optional short note.
- **Each cell holds one person.** Anyone active can be assigned, from any program.

### Kinds

`pit`, `scouting` and `general`. Kind is a label plus default positions; it does not change behaviour.
Use **general** for events that are not competitions (outreach, demos, fundraisers).

### What a position asks for

- A position (column) can carry a **requirement**: one or more **areas**, one or more **experience
  levels**, or both (`ScheduleColumn.requires = { areas?, levels? }`). It shows as a second line under the
  position's name, e.g. "Software, Mechanical · Level 2+". No requirement reads "Anyone".
- A student fits when their area is **one of** the areas **and** their level is **one of** the levels. A
  part with nothing chosen asks nothing; choosing every area (or every level) is the same as choosing
  none, and is stored as no requirement (`cleanRequirement()`).
- Levels are a set, not a minimum, so a position can be kept for beginners ("Level 1") as well as for
  experienced students ("Level 2+").
- It is a **rule, not advice** (unlike clashes and workload, which only warn):
  - **A student who does not fit cannot be put in the position.** The sheet refuses it with a toast
    (dragging, clicking a name, swapping) and the cell picker greys the name out. The server refuses it
    too: `PUT /schedules/:id` answers 400 for any cell whose person changed and does not fit.
  - **A requirement can be tightened after people were placed** (or a student's area or level can change).
    Those people stay where they are, show in amber, and are listed in the Checks tab.
  - **A schedule cannot be published while anyone on it does not fit.** `POST /publish` answers 400, and an
    edit that leaves a published schedule in that state becomes a pending revision, exactly like an edit
    that leaves it incomplete.
  - **The exception is a replacement.** Whoever covers for a no-show on the day (`/attendance`) can be any
    active person: what the position asks for does not apply to them.
- When a cell is clicked, the student list puts the people who fit first and fades the rest; nobody is
  hidden.
- **Requirements are about students.** Mentors and coaches always fit.
- **A student with no level set does not meet a level requirement**, so missing information shows up
  instead of passing silently.
- Fit is planning information: read-only viewers (students, the display view) see what a position asks
  for, but never who does not fit.
- The logic is `requirementGap()`, `findMisfits()` and `requirementLabel()` in `shared/src/scheduling.ts`.

### Who appears when assigning

The roster panel lists **students only** by default. Mentors and coaches are rarely scheduled, so they are
hidden behind "Show mentors & coaches" but always remain assignable (they also appear in a separate group in
the cell picker).

### Days

- Every schedule has a `day` (YYYY-MM-DD) that is one of its event's days. Time rows are on that day;
  the day is chosen when the schedule is created and the UI does not offer to move it afterwards (the day
  buttons at the top of the page say which day you are on; a second day control on the sheet was confusing).
  To put a schedule on another day, create it there.
- **A day holds at most one pit schedule and one scouting schedule**, so there is never a question of which
  one is running. General schedules are unlimited. (`daySlotConflict()` in `shared/src/scheduling.ts`; the
  server answers 409, the forms grey the taken kind or day out.)
- An event's dates cannot be changed so that a schedule falls outside them. Move or delete it first.
- Clashes are only looked for between schedules of the same day.
- A day has three phases against today (`dayPhase()`):
  - **upcoming**: it can be planned, not run. No current match, no "on now", no no-shows.
  - **today**: it can be planned and run.
  - **done**: it is a record. **Only a coach can change anything on it**: content, attendance, adding a
    schedule to it. Mentors can read it and are told why it is locked.
- "Today" is the local date of whoever asks: the browser for what the UI offers, the server for what it
  enforces. They agree as long as the server runs in the team's timezone; revisit if it is ever hosted
  elsewhere.

### Plan and Live: two separate jobs

Building schedules and running them on the day are different activities, so an **event** has two views.

- **Plan** is the builder: the event's list of schedules and each schedule's editor (rows, positions,
  assigning people, clash warnings, publishing). It never records what happened on the day; it only
  *shows* it (read-only).
- **Live** is the day-of **board for the event**, for mentors and coaches only: **today's** schedules side
  by side, each with what is on now and up next. Other days are never mixed in. It is where the current
  match is set and no-shows and replacements are recorded. It never changes the plan. Drafts are on the
  board too, flagged.
- **Live exists only on a day of the event.** You cannot run a day that is not today: the Live tab is
  disabled, `?view=live` falls back to Plan, and the server refuses the calls.
- **Nobody chooses a view up front.** Schedule opens on an event by itself (see "Page shape" in
  [conventions.md](conventions.md)). It opens in Live while the event is happening (a schedule for today is
  published) and in Plan otherwise (`defaultView()` in `web/src/modules/scheduling/view.tsx`). The
  Plan | Live switch at the top right overrides that, and the override lives in the URL
  (`?view=plan` or `?view=live`).
- A URL that names a schedule is always its sheet (Plan). Live is the event's board and has no sheet.
- Students never get Live. They see the read-only plan with the day-of information shown on it.

### Draft, published, and changes pending

Students never lose a published schedule because someone edited it.

- A schedule starts as a **draft**. Coaches and mentors see drafts. Students never do.
- Only a **coach publishes**. Publishing is what makes it visible to students.
- A schedule can be published **only when it is complete**: at least one row, at least one position, and
  every cell filled. If a position is not needed, remove the column rather than leaving cells empty.
  (`scheduleCompleteness()` in `shared/src/scheduling.ts`; the server refuses otherwise.)
- **Published always means complete**, and **a mentor's change always needs a coach**. So when a mentor
  edits a published schedule, or anyone's edit leaves an empty cell, the edit becomes **changes pending**:
  - the working copy holds the edit and its status is `draft`;
  - the content as it was published is kept in `schedule.published`;
  - **students keep receiving that published version** (`studentVersion()`), with no sign that an edit exists.
- A coach's edit that keeps the schedule complete goes out straight away.
- From changes pending: a coach **publishes the changes** (the working copy becomes the published version),
  or anyone who may edit **discards** them (back to the published version, `POST /schedules/:id/discard`).
- **Unpublish** is the only thing that takes a schedule away from students. It also drops the kept version.
- The three states are told apart with `hasPendingChanges()` and `visibleToStudents()`; the UI shows
  Published, Changes pending or Draft (`StatusBadge`).
- Mentors and coaches always work on the working copy, on the Live board too. Attendance is written to both
  the working copy and the kept published version, so a pending change never hides a no-show from students.

### Clashes

- Within one schedule, the same person in two positions of the same row is flagged.
- Across schedules of the **same event**, a person booked at overlapping matches or times is flagged
  (for example pit crew during Q3–Q8 and scouting Q5). `findClashes()` in `shared/src/clashes.ts`.
- Match ranges are inclusive. Time blocks are half-open: 9–10 and 10–11 do not clash.
- A by-match schedule cannot be compared with a by-time schedule (a match has no clock time). The UI says so
  instead of guessing.
- Clashes are **warnings, not blocks**. Mentors decide.

### Workload

- A person with **more than 2 shifts in a row without a break** is flagged (`MAX_SHIFTS_IN_A_ROW`,
  `findStreaks()` in `shared/src/workload.ts`). Shifts are counted across all the schedules of the day, so
  pit Q1–Q4, scouting Q5–Q8, pit Q9–Q12 is three in a row.
- Back to back means the next shift starts at the match right after the previous one ends, or at the same
  clock time the previous block ends. Schedules by match and by time are counted separately.
- People marked absent do not count; their replacements do.
- Like clashes, it is a **warning, not a block**.

### On now and up next (Live)

"On now" is **derived**, not pressed schedule by schedule. One input drives each kind of schedule
(`liveRows()` in `shared/src/live.ts`):

- **A schedule only runs on its own day.** Before it nothing is on; after it every shift is done.
- **Schedules by match follow the event's current match.** It is set once on the Live board ("Start at Q1",
  "Next match", or type one) and stored per event. The shift on now is the row whose match or match range
  covers it. Between shifts nothing is on now and "up next" is the first row that starts later.
- **Schedules by time follow the clock.** The shift on now is the block containing the present moment
  (half-open, like clashes); "up next" is the next block to start.
- **Up next** is the row after the current one in the order the schedule lists them.
- **A shift can still be picked by hand** on one schedule ("Mark on now"), for rows the automatic source
  cannot know about (a "Lunch" row, running late). A pick holds only until the automatic source moves on:
  for a schedule by match, until the event's current match is set again (the server clears the pick); for a
  schedule by time, until the next shift is due to start. "Back to automatic" clears it at once.
- None of this is part of the plan: it **never changes draft or published status** and has its own
  endpoints. A pick survives plan edits as long as its row still exists.
- **The current match is set by hand, on purpose.** The app must work with no connection at a venue.
  Planned for later, not built: reading it from a live source (FIRST's event API, The Blue Alliance or
  Nexus), with the manual buttons kept as the fallback. Do not make Live depend on the network.
- Everyone who can see the schedule sees it: students on their read-only view, the full-screen display view,
  and the event's schedule cards ("On now: Q1 · next Q2–Q6"). Open pages refresh every 20 seconds, and the
  clock is re-read every 15, so this reaches phones and pit displays without reloading.

### Attendance (Live)

- Mentors and coaches can mark a cell as **failed to attend** and optionally name a **replacement**.
  This is done on the Live board only.
- This records what happened; it is not an edit to the plan. It **never changes draft or published status**
  and goes through its own endpoint.
- The original assignment stays visible (struck through) with the replacement under it.
- For clash purposes an absent person is not booked, and their replacement is.
- If the cell is reassigned to someone else, the absence mark is dropped: it was about the previous person.
- After the day, only a coach can correct attendance. The Live board is today-only, so that is done on the
  schedule page itself ("Attendance for this day").
- **No-show history** (in a sheet's More menu, `/schedule/:eventId/history`, mentors and coaches): per person for the season, how many
  shifts they missed, which ones, and who covered. It is computed from the attendance marks; nothing extra
  is stored.

## Game Day (module)

"What do I need to know today?", for everyone including students. Students land here.

- One read-only page per day of an event (`/game-day/:eventId?day=`). The module opens straight on an event
  (the one happening today, else the next), on today while it is happening, otherwise on its first day. Other
  events are reached from the page title, which is the event switcher.
- **One column, most urgent first**, the same on a phone and a computer: (1) "you are on now" and "your
  next shift" in large type, (2) the **day info** as a row of tiles, (3) **My day**, every shift the
  signed-in person has (including ones they cover as a replacement, and ones they were marked absent
  from), (4) for mentors and coaches, **Who is on**, one line per schedule. A two-column version was tried
  and dropped: the two sides never balanced, because how much each holds varies from day to day.
- **Students see only their own part.** The schedule-by-schedule "Who is on" summaries are for mentors and
  coaches; a student gets a link to the full schedules instead.
- **Everyone lands on Game Day** when they open the app, coaches and mentors included.
- **It stores nothing.** Day info is core; schedules come from the Scheduling module's store, so students
  automatically get published versions only. Game Day never edits a schedule.
- The only thing edited here is day info, by mentors and coaches.
- The Live board stays the tool for running the day. Game Day only shows.

## Planned, not built

- **Live match sources**: reading the current match from an outside feed. See the note under "On now".
- **Truly offline devices**: caching schedules on a phone and queuing no-shows and match changes until the
  connection returns. Today "offline" means only that the app needs nothing but its own server. Do not add
  features that need the internet to work.
- **More on Game Day**: it is meant to grow into the place for everything a student needs about an event.
  Add to it rather than creating a separate student page. (In the redesign, Home and the event's Overview
  replace Game Day: see [redesign.md](redesign.md). Until then this stands.)
