# Redesign: decided, not built yet

**Status: first approval, 29 December 2026.** Luis approved a clickable mockup of the whole app as a first
version and is still checking parts of it; another coach is trying it too. Anything here can change, and none
of it is built. On 30 December he chose the UI library and a calmer look with fewer colours, and the mockup now
shows it. He finds it a little plain, so more colour and some movement are being tried: see "Being tried" below.

How to use this file:

- **Working on the app today?** Follow the other files. They describe the app as it is now, and they win
  until a screen is rebuilt.
- **Do not start rebuilding screens from this file.** Luis says when that starts.
- **When a screen is rebuilt**, move its rules from here into [domain.md](domain.md),
  [permissions.md](permissions.md) and [conventions.md](conventions.md) in the same pull request, and delete
  them here. When nothing is left, delete this file.
- **Confirmed** means Luis said it directly. Everything else is how the mockup draws it: approved along with
  the mockup, but not discussed one by one. If one of those gets in the way or seems wrong, ask Luis.
- The mockup is a private design canvas. Ask Luis to see it.

## Why

One event is split over three menu items today (Events, Game Day, Schedule), each with its own event picker.
The rules and the server are fine. How things are shown and used is what changes. Popular apps are studied for
ideas, but the app keeps **one UI standard of its own** (confirmed), so no part looks like a different app.

## What stays the same

- Every rule in [domain.md](domain.md) and [permissions.md](permissions.md) that is not listed below: seasons,
  events, day info, who is going, what a position asks for, clashes, workload, no-shows, draft and published.
- Coaches publish, mentors prepare. Students only ever receive what is published.
- Plan and Live stay separate jobs, and Live never edits the plan.
- The app must work with no internet. Real sign-in, offline mode and live match feeds are still postponed.
- Light and dark themes both work, and everything works on a computer and on a phone.

If the mockup and `domain.md` disagree about a rule not listed below, `domain.md` is right. Tell Luis.

## What changes from today

| Today | Redesign |
| --- | --- |
| Events, Game Day and Schedule are three menu items | You open an event and it has three tabs: **Overview**, **Schedule**, **Live** |
| Everyone lands on Game Day | Everyone lands on **Home**. Game Day goes away: day info moves to the event's Overview, a person's own shifts to their Home |
| Students see modules only | Students also see the Events list and an event's Overview (day info and notes, not who is going), read-only. No People page, no Live |
| One tab per schedule, positions across the top | **The whole day on one board**: every schedule of the day together, positions down the side, shifts across the top. It can be flipped to one row per person |
| Checks tab with a count | **"To look at"**: each problem as a short sentence above the board. Clicking it goes to the spot |
| Publish one schedule at a time | One button publishes every schedule of the day that is ready, and says which ones |
| No student profile | Students have **Me**: their shifts, the events they are going to, their own missed shifts |
| Nothing | **Tasks** and **Announcements** (below) |
| Dialogs of several kinds | One form panel that slides in from the right |

Also new: "Fill the empty spots", which puts in students who are going, fit the position and are free then,
fewest shifts first and avoiding more than two in a row; a big view of Live for a TV in the pit; and copying
positions from an earlier schedule, or day info from another day.

The board is only a new way to show the data. In the saved schedule, columns are still positions and rows
are still shifts.

## Home

- **Coaches and mentors**: today's event with the match on now, "Needs you" (empty spots, who is going not
  chosen yet, an announcement to approve), the Tasks box, announcements, what is coming up.
- **Students**: their next shift first, then today's day info, their shifts today, the Tasks box,
  announcements, what is coming up.
- **Tasks are always in a box of their own**, easy to see and clearly separate from schedule things
  (confirmed). Any later module with something to do gets its own box the same way.
- The menu shows how many tasks need you.

## Students

- They see everyone's shifts on published schedules, but only their **own** missed shifts (confirmed).
- **When someone is covered, students see only the name of the person covering** (confirmed): no crossed-out
  name, no "covering". The server must leave the rest out, not only the screen: today it sends students every
  no-show of a published schedule (`absences`).
  - If nobody covers yet, students keep seeing the name from the plan.
  - A student who covers sees "covering" on that shift, without whose it was.
- They can change **only their password**, not their name or email (confirmed). Mentors and coaches also only
  change their password from their own menu; names and emails are changed in People.
- They cannot create tasks **for now** (confirmed).

The password needs real sign-in, which is still postponed. The mockup shows email and password, plus a
one-time code from a coach the first time. That is a drawing, not a design for authentication.

## Tasks (new module)

Works like Monday.com or ClickUp, but around projects.

**Projects**

- A task belongs to a **project** ("FRC robot", "Outreach"). A project belongs to a **season**, not to an
  event, and mixes areas (confirmed).
- Mentors and coaches create and edit projects and tasks. **Only a coach deletes a project** (confirmed),
  because its tasks go with it. In an archived season both are read-only.

**A task**

- Four states: **To do, Doing, In review, Done**. The board has one column for each, and there is a view by
  person.
- It has a title, a project, areas, a due date, the people doing it, what it needs, and (confirmed) a
  **checklist, photos or files, comments, a priority** and **other tasks it waits for**.
- **Students, mentors and coaches can all be given tasks** (confirmed). The form lists students first; type a
  name to find a mentor or a coach.
- Priorities are Urgent, Normal and Low.
- A task that waits for another **cannot start** until that one is done. Two tasks can never wait for each
  other.
- Everyone sees every task and can comment. The people doing it, mentors and coaches tick and add checklist
  steps.
- Anyone can take a task that nobody has. A student cannot take one that belongs to someone else.
- Done shows the last finished task first.
- Everything that happens to a task is kept in order, with who and when, under "What happened".

**Review**

Who has the task decides who reviews it (confirmed):

| The task is for | Who marks it as done |
| --- | --- |
| A student | They send it for review. Any mentor or coach approves it, or the one person asked |
| A mentor | They send it for review. Only a coach approves it |
| A coach | They finish it themselves, with no review |

- If one person was asked, it appears only on that person's Home, and other mentors cannot approve it. **A
  coach can always approve it** (confirmed).
- If a mentor shares a task with students, it counts as a mentor's: a coach reviews it. If a coach is on the
  task, the coach can finish it.
- A mentor who was asked to review stops being the reviewer if a mentor is put on the task.
- **A student can ask for a specific reviewer** when sending it, so the same people are not swamped
  (confirmed). Each name shows how many reviews it already has waiting. If a mentor or coach chose the
  reviewer on the task, the student cannot change it.
- **Sending it back needs a note**, and the task returns to Doing, marked "Sent back".
- It can be sent with checklist steps not ticked. The reviewer is told how many.
- If the person asked leaves the team, it goes back to anyone who could review it.
- Students and mentors can take their own task back while it waits for review. A mentor or coach can open a
  done task again.
- Closing the panel never approves or sends anything. It only offers to keep what was typed.

**Photos and files** (confirmed)

- They are **kept as long as we can**. Nothing removes them by age. They go only when someone deletes the task,
  its project or its season.
- They live in a folder on **our own server**, next to the database, which only remembers where each one is. No
  outside storage service, so there is nothing extra to pay for, and photos keep working wherever the app runs
  without internet.
- **Only signed-in people can open one.** The folder is not part of what the website serves to everyone, and the
  server checks who is asking every time. There is never a public link.
- A photo is made smaller when it is added, to about 300 KB, and **its location and other hidden data are
  removed**. Other files can be up to 10 MB. A video is added as a link.
- A backup every week, plus an encrypted copy kept somewhere else. A backup always holds the photos and the
  database together, because one is no use without the other.

This needs real sign-in first: today anyone can pick any name. Do not store real photos before that.

**Deleting.** Deleting a task removes its checklist, comments and files, and frees the tasks that waited for
it. Deleting a project deletes its tasks. Deleting a person takes them off their open tasks. Deleting a season
deletes its projects and tasks.

## Announcements (new)

- Coaches and mentors write them. **A mentor's announcement needs a coach's approval** (confirmed). A coach's
  goes out at once.
- They go to everyone, one program, or the people going to an event.
- A coach can fix the text before posting it. If the coach says no, it stays on the mentor's Home as "Not
  posted", so it does not just disappear.
- Students see only what is posted.
- People remove their own. A coach can remove any.

## Who can do what (new actions)

To add to `can()` and to the matrix when they are built. The server enforces all of it, as always.

| | Coach | Mentor | Student |
| --- | :-: | :-: | :-: |
| See projects and tasks, comment | yes | yes | yes |
| Create and edit projects; create, edit and delete tasks | yes | yes | no |
| Delete a project | yes | no | no |
| Take a task nobody has, work on their own | yes | yes | yes |
| Finish their own task | yes, no review | sends it to a coach | sends it for review |
| Approve a student's task or send it back | yes, any | yes, unless someone else was asked | no |
| Approve a mentor's task or send it back | yes | no | no |
| Write an announcement | yes | yes, waits for a coach | no |
| Approve an announcement | yes | no | no |

## The UI standard

**Every page has the same shape**: the menu, what you are looking at, its parts as tabs, which day or view, one
main button, what needs a look, and then the thing itself, already open.

**Adding a module**: if it is about one event, it is a tab in the event. Otherwise it is one line in the menu.
If it gives people something to do, it gets its own box on Home. Build it from the shared parts; if a part is
missing, add it to the shared parts first.

**Forms**

- Click the thing itself to change it. The word is always "Edit".
- Every form is the same panel from the right, and it fills the screen on a phone.
- The main button says what it does ("Create event", "Approve it").
- Nothing typed is lost: leaving with changes asks whether to save them.
- Deleting is at the bottom and says what will be lost first.

**Pieces come from shadcn/ui** (confirmed): buttons, side panels, tables, tabs, calendar, search for people. Use
the version built on Base UI, which is the one Luis compared with two other libraries. Its code is copied into
`web/src/components/ui`, so it is ours to change. When a screen is rebuilt it uses these pieces and the old
hand-written ones go away. Do not add a second UI library, and do not install this one before Luis says the rebuild
starts.

**Few colours** (confirmed). The team has one main colour, purple **#6b35aa**. Red means something is wrong.
Everything else is black, white or grey. The brighter #8338ec in the old logo file is not used.

| Token | What it is for | Light | Dark |
| --- | --- | --- | --- |
| `page` | The page | `#ffffff` | `#16161a` |
| `card` | Boxes, panels, fields | `#ffffff` | `#1e1e24` |
| `soft` | The shift on now, switches, a row under the mouse | `#f4f4f6` | `#2b2b32` |
| `line` | Lines and borders | `#dedee3` | `#3a3a43` |
| `quiet` | Second line of text | `#5f6068` | `#acadb7` |
| `ink` | Text | `#17171c` | `#f1f1f3` |
| `menu` | The side menu, with white text | `#17171c` | `#0c0c0e` |
| `menu-on` | The line of the menu you are on | `#34343d` | `#2c2c35` |
| `main` | The main button, and the "Now" and "Today" marks, with white text | `#6b35aa` | `#7a45bd` |
| `link` | Purple text | `#6b35aa` | `#c9abf0` |
| `mine` | Behind your own name | `#f3edfb` | `#33244a` |
| `bad` | Red text: wrong, late, urgent | `#b42318` | `#ff9d92` |
| `bad-soft` | Behind red text | `#fdebe9` | `#42211f` |

Each schedule and each project has a colour of its own, the same everywhere, shown **only as a small dot** next to
its name. It never fills a box or colours a person's name. The five dots are the same in light and dark: blue
`#3b7dd8`, amber `#d98a00`, teal `#17998b`, slate `#8a94a3`, moss `#7a9a2e`.

A colour is never the only sign: a problem also says what is wrong, and the shift on now also says "Now".

**Few sizes** (confirmed that they get standardised; the numbers are how the mockup draws them).

| | Values |
| --- | --- |
| Text | 28 page title, 20 the one big thing, 16 box title, 14 normal, 13 second line. 40 only for the match on now and a student's next shift |
| Thickness | 400 normal, 500 buttons and what a line is about, 600 titles |
| Space | 4, 8, 12, 16, 24, 32, 48 |
| Corners | 8 buttons and fields, 12 boxes and panels, 4 tick boxes and small pictures, round for marks and dots |
| Things to press | 36 high on a computer, 44 on a phone, when signing in, and for the match buttons in Live. Text you type is 16 on a phone |

Two screens have sizes of their own: the TV view, which is big and always dark, and the printed schedule, which is
always black on white.

In the app all of these are tokens in `web/src/index.css`, never numbers or colours written in a component. The
typeface is Archivo; its files must ship with the app, because it has to work without internet.

**Being tried: more colour, better order and movement.** Luis asked for some colour back (30 December). Two versions,
some colour and more colour, are drawn for Home and the schedule in a private trial page, next to the look above.
**Nothing is chosen yet**, so until he picks, the rules above stand. What the trial does:

- **Colour.** Today's event, or a student's next shift, sits in a purple box. The title of each schedule has a light
  tint of that schedule's colour, and a project's name is a small label in its colour. The shift on now is a light
  purple column, and your own shifts are solid purple. Red still only means something is wrong, so "Sent back" stops
  being red.
- **Order.** On Home, what was announced comes first, and writing a new one opens from a button.
- **Movement.** It only explains what just happened: a panel slides in, the list of people grows from the spot you
  pressed, a finished task folds away, a spot that changed lights up once, publishing draws a small check. About a
  third of a second at most (that light fades slower), and leaving is faster than arriving. Nothing moves when a page opens or when you change
  day or person. If someone's computer asks for less motion, things only fade.
- **Keyboard.** Escape closes a panel or a list and puts you back where you were.

The guides used for this are in [design-skills.md](design-skills.md).

**Logo.** Two files in [logo/](logo/): `overture-white.png` for dark backgrounds, and `overture-purple.png` for
white ones, such as a printed schedule. The purple one is the team's logo recoloured to #6b35aa, which Luis
accepted. Use them as they are.

**Words.** Short, plain sentences. Say what is wrong and where ("Valeria is in Pit 3 and Blue 2"), not a code
or a count.

## Order of work, once Luis says go

1. **A mockup made from the app's real screens with made-up data, inside this project** (confirmed), so the
   mockup and the app cannot drift apart. New ideas start there and get real data once they are approved.
2. The screens, one at a time, on the server and rules that already exist.
3. Tasks and Announcements, with their own data, permissions and tests.
4. The guide (`npm run guide`), as each screen changes.
