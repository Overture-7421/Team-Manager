# Redesign: decided, not built yet

**Status: first approval, 29 December 2026.** Luis approved a clickable mockup of the whole app as a first
version and is still checking parts of it; another coach is trying it too. Anything here can change, and none
of it is built. On 30 December he chose the UI library, and then the look: light, with little purple, a light side
menu, a few set colours for schedules and projects, and small movements. The mockup shows it on every screen. On
31 December the mockup was reviewed, and what he picked from that review is marked **chosen in the review**. On 2 January
2027 he picked the second part of it, about announcements, and left FLL out for now.

How to use this file:

- **Working on the app today?** Follow the other files. They describe the app as it is now, and they win
  until a screen is rebuilt.
- **Do not start rebuilding screens from this file.** Luis says when that starts.
- **When a screen is rebuilt**, move its rules from here into [domain.md](domain.md),
  [permissions.md](permissions.md) and [conventions.md](conventions.md) in the same pull request, and delete
  them here. When nothing is left, delete this file.
- **Confirmed** means Luis said it directly. **Chosen in the review** means he picked it from the list of the review, so
  it is decided too. **Not confirmed** means it still needs his yes. Everything else is how the mockup draws it:
  approved along with the mockup, but not discussed one by one. If one of those gets in the way or seems wrong, ask
  Luis.
- The mockup is a private design canvas. Ask Luis to see it.

## FLL is left out for now

Decided on 2 January 2027: the redesign shows **FRC and FTC only**, everywhere. FLL is for a lower age, not high school.

- **Not decided: whether FLL comes back.** Ask Luis before building anything that needs it, or that makes it impossible.
- Nothing changes in the app yet. It still has the three programs, and [domain.md](domain.md) describes it as it is.
- **Open: what happens to the FLL people, events and dates the app already has.** Do not delete or change them until Luis
  says so.
- Screens take the programs from the list in `shared/`, never written by hand, so that adding one back stays small.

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
| All, FRC, FTC and FLL buttons on Events | All, FRC and FTC stay. FLL is left out for now (above). Tasks has folders instead |
| Nothing | **Tasks** and **Announcements** (below) |
| Dialogs of several kinds | One form panel that slides in from the right |

Also new: "Fill the empty spots", which puts in students who are going, fit the position and are free then,
fewest shifts first and avoiding more than two in a row; a big view of Live for a TV in the pit; and copying
positions from an earlier schedule, or day info from another day.

The board is only a new way to show the data. In the saved schedule, columns are still positions and rows
are still shifts.

## Home

- **Everyone**: an announcement to read now goes above everything else (see Announcements).
- **Coaches and mentors**: today's event with the match on now, "Needs you" (empty spots, who is going not
  chosen yet, an announcement to approve, one of theirs that was not posted), the Tasks box, announcements, what is
  coming up. On a phone, announcements come right after "Needs you", before Tasks (chosen in the review).
- **Students**: their next shift first, then today's day info, their shifts today, the Tasks box,
  announcements, what is coming up. The order is the same on a phone: shifts before tasks
  (chosen in the review).
- **Tasks are always in a box of their own**, easy to see and clearly separate from schedule things
  (confirmed). Any later module with something to do gets its own box the same way.
- The menu shows how many tasks need you and, next to Home, how many announcements you have to read now. A screen reader
  says what each number is ("1 new announcement", "2 tasks need you"), on a phone too.
- **Announcements on Home are only the ones that matter now** (chosen in the review): the ones waiting for a coach, the
  ones kept at the top (now or later) and anything posted in the last 7 days. **"See all"** opens every one of the
  season, newest first, in a box for each month. Students have "See all" too, with only what was posted for them.
  - Students have the same 7 days for what they already read (confirmed). What they have not read stays until they read
    it, and one with dates stays until it ends.
  - Their "See all" also has the ones they dismissed (confirmed). There is no "put back".

**On a day with no event** (drawn on 31 December because Luis asked to see it; he is still looking at it), Home keeps
the same shape, with the same boxes in the same style:

- **Announcements come first, in one box** (Luis asked for it on 2 January: on a normal day they did not stand out enough).
  See "On a day with no event" under Announcements.
- **Then the next event**, in a white box, with how many days are left ("League Meet is in 4 days", "tomorrow"). For mentors
  and coaches "Needs you" goes before it.
  - Coaches and mentors also see how many of its schedules are published and whether the day info is filled in.
  - A student sees the next event **they** go to.
- **Tasks move up for students**, right after the next event, because that is what there is to do. Next to them, or under
  them on a phone: "Get ready for ..." (shirt, time, where to meet, what to bring) and their own shifts at that event, only
  what is published.
- "Coming up" leaves out the event that already has its own box.
- Live is not in the phone's bar, because there is nothing to run. The student's Schedule shows the next event.
- With no event left, that box says so: "No more events this season", or "No events in this season yet".

## Your account, and light or dark

Chosen in the review:

- **Coaches and mentors open their account from their name**: at the bottom of the menu on a computer, and from a round
  button with their initials at the top right of Home on a phone. Both have the same things: light or dark, Change
  password and Sign out. The phone's also has the season, because its bar has no room for it.
- **Everyone chooses Light, Dark, or Same as the device.** Students have the choice in Me. It changes right away.
  - Each device remembers its own choice, like today (confirmed). It is not saved with the person.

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

**On a phone, their Schedule has the same as on a computer** (chosen in the review): a button for each day of the event,
and every published schedule of that day, also the ones that go by the clock. A day with nothing published says so.

The password needs real sign-in, which is still postponed. The mockup shows email and password, plus a
one-time code from a coach the first time. That is a drawing, not a design for authentication.

## Tasks (new module)

Works like Monday.com or ClickUp, but around projects.

**Projects**

- A task belongs to a **project** ("FRC robot", "Outreach"). A project belongs to a **season**, not to an
  event, and mixes areas (confirmed).
- **Projects are kept in folders, and folders only keep things in order** (confirmed). A folder never decides who sees
  what.
  - A season starts with three: FRC, FTC and Whole team. Mentors and coaches **add their own**, like "Business"
    (confirmed). There is no "Everything" (confirmed), and no FLL folder.
  - A project is in one folder, whichever suits it, and can be moved. A project for FTC can sit in Business.
  - A folder can be renamed. It can be deleted only when it is empty, so nothing is lost by accident. Two folders of a
    season cannot have the same name.
- **Each project says who it is for** (confirmed), and students only see the projects that are for them:
  1. a **program**: FRC, FTC, or the whole team;
  2. **areas**, if it is only for some: a robot project for Software and Mechanical. None chosen means all of them;
  3. **people added by name**, for one person without the rest of their area.

  A student sees a project when their program **and** their area match, or when they were added by name. Mentors and
  coaches see every project.
- **A project can also be only for mentors and coaches** (confirmed), like the season budget. No student sees it, can be
  added to it, or can be given a task in it. It is the fourth choice, next to FRC, FTC and Whole team.
  - A project with a student who still has an open task cannot be changed to this one until someone else has the task.
- The form says in words who will see it before it is saved ("2 students see it. Regina and Mateo.").
- **Whoever has a task in a project sees that project.** Choosing someone from outside for a task says so and adds them
  to the project by name (confirmed). If the project changes and leaves out someone who still has an
  open task there, they stay, added by name.
- Mentors and coaches create and edit projects and tasks. **Only a coach deletes a project** (confirmed),
  because its tasks go with it. In an archived season both are read-only.

**A task**

- Four states: **To do, Doing, In review, Done**. The board has one column for each, and there is a view by
  person.
- It has a title, a project, areas, a due date, the people doing it, what it needs, and (confirmed) a
  **checklist, photos or files, comments, a priority** and **other tasks it waits for**.
- **Students, mentors and coaches can all be given tasks** (confirmed). The form lists the project's
  students first; type a name to find anyone else.
- Priorities are Urgent, Normal and Low.
- A task that waits for another **cannot start** until that one is done. Two tasks can never wait for each
  other.
- Everyone who sees a project sees its tasks and can comment. The people doing it, mentors and coaches tick and add
  checklist steps.
- Anyone who sees a task that nobody has can take it. A student cannot take one that belongs to someone else.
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
it. Deleting a project deletes its tasks. Deleting a person takes them off their open tasks and their projects.
Deleting a season deletes its folders, projects and tasks.

**No search in Tasks** (decided in the review). The folders and My tasks are enough. Do not add one.

## Announcements (new)

- Coaches and mentors write them. **A mentor's announcement needs a coach's approval** (confirmed). A coach's
  goes out at once.
- **A mentor can edit or remove their own, also after it is posted** (confirmed). How much changes decides what happens
  (confirmed):
  - **Up to 3 words different goes out at once.** The button says "Save". Every coach sees the old and the new one on
    Home, and can **put the old one back**.
  - **More than that, or a different audience, waits for a coach.** The button says "Send to a coach", and everyone keeps
    seeing the old one until a coach posts the change.
  - **The words are always counted against what a coach last approved**, not against the last edit. If not, a mentor
    could change the whole text three words at a time.
  - Changing only the dates goes out at once, and the coach sees it too (confirmed).
  - If the coach says no, or puts the old one back, the mentor sees it on their Home, with the reason.
  - The server counts the words and decides, not the screen.
- They go to everyone, one or more programs, or the people going to an event. **Several programs at once** was chosen in
  the review; areas are not there yet.
- **Whoever writes one can keep it at the top of Home between two dates** (confirmed): today, until the event ends, or
  days they choose. **Until the last day ends, students cannot dismiss it.** Practices are not in the app: an
  announcement with dates covers them (confirmed).

**How much one stands out** (chosen in the review). There are three strengths, the same for students, mentors and coaches:

| | Where | Also |
| --- | --- | --- |
| **To read now**: kept at the top, and not read yet | A dark band at the top of Home, above the purple box | A number next to Home, and one line at the top of every other page. "Read" opens it right there |
| **New**: not read, without dates | In the list under the purple box, in bold, with a dot and "New" in colour | Nothing |
| **Read** | The ones with dates stay in the list under the purple box, with until when. The others are in the normal list | Nothing |

- **That line is on every page except Home, for every role** (chosen in the review), also on People, Events, an event's pages
  and Live. Not on "See all", which already lists them with "Got it", and not on the TV view or a printed page.
- Mentors and coaches have no list under the purple box: theirs are all in their Announcements box, marked the same way.
- **"Got it" marks it as read.** It is on Home, on that line, in "See all", on the event and on Live. Mentors and coaches
  press it too.
- With several to read now, the band shows one at a time, the newest first, with arrows ("3 new announcements, 1 of 3").
- A student has at most three rows under the purple box, then "See 4 more", so that today and the shifts stay on the first
  screen of a computer. "Show less" folds them again.
- **No empty box** (chosen in the review). When a student has no other announcements this week, there is no "Other
  announcements" box: "See all announcements" is at the foot of the list under the purple box, or on its own when there is no
  list either.
- There is no megaphone on the rows: it was the same on all of them and said nothing.
- **The colour of the band is not final.** It has its own colours (`loud`, see Colours): nearly black in the light theme and a
  raised grey in the dark one. Luis asked that it is not too much contrast, and a white block on a dark screen was.

**On a day with no event** (Luis asked for it: more than one at a glance, without flooding the page. He saw it
drawn on 2 January and said it is good for now). Everything about announcements is in **one box, first on Home**, the same for students,
mentors and coaches:

- **The dark part is the next one to read**, one at a time: first the ones with dates, then the newest. "Got it" brings the
  next one. Nobody chooses what is there, so dark always means "read this".
- **The others are short lines**, four at most and three on a phone, with "New" or until when. Pressing one opens it right
  there: who wrote it, "Dismiss", and for mentors and coaches Edit and who has read it.
- A mentor's or a coach's own ones that need something ("Waiting for a coach", "Not posted") are the first lines.
- With all of them read, a wide box shows in light the one that ends first. On a phone there is no big part then.
- The dark part goes beside the lines when the box itself is at least 860 wide, and above them when it is not. Opening a
  line never makes the dark part taller.
- On a day with an event nothing of this applies: the band and the list stay as they are above (Luis likes them).

**A long announcement** (Luis asked to see one with several paragraphs and said it is good for now, then chose the
improvements from the review on 2 January)

- **The first paragraph is what people see first**, as the title. Under it come two or three lines of the rest. If the
  first paragraph has more than 140 letters, its first sentence is the title. A sentence ends where the next one starts
  with a capital letter or a number, and never after a short form like "p.m." or "Dr.".
- When that first sentence is also too long, there is no title: all of it is normal text, and it folds like any other. Where
  only a title fits, its first words go there, ending in "…".
- It folds only when a real amount is hidden: when 320 letters or more come after the title. Folded, it shows at most 240,
  ending in "…". A shorter one is always shown whole.
- While it is not read, its button says **"Read more"** first and "Got it" only once all of it is open, so nobody marks as
  read what they did not see (confirmed). Once read, it has "Read more" and "Show less".
- Once open, a quiet **"Show less"** next to "Got it" folds it again without marking it as read. The announcement stays in
  view, also when the person had scrolled down to its end.
- **The whole text is read in size 16**, with room between the lines and at most about 70 letters in each.
- In the lines of a day with no event, the line shows the title. Pressing it opens all of it: right there when the box is
  narrow, and **under the whole box, in two columns, when it is wide**, so no empty space is left under the dark part. One
  with more than 1400 letters is in one column, so nobody scrolls up and down between two.
- **On a phone, folded, it is short**: two lines of the text, who wrote it and when without the audience, and Edit only once
  it is open. Under it there are two lines and not three. That way "Needs you" starts on the first screen.
- If words changed in the part that folds, it opens by itself, so the change is never hidden.
- Where there is little room, only the title shows: the TV, "Needs you", and the line on the other pages. "Read" on that
  line opens all of it.
- There is no separate field for a title. The form says how people will see it once the text is long.

**Dismissing.** One with dates stays until it ends, also when it is read (confirmed). One without dates moves down once it
is read, and there a student can dismiss it. A dismissed one leaves Home and stays in "See all" (confirmed). If it gets
dates later, it is back at the top and cannot be dismissed until they end.

**When the words change** (chosen in the review)

- Whoever had read it gets it again, marked **"Changed"**, not "New".
- The form has a tick for small things: **"Only a typo, don't show it again"**. A coach always has it. A mentor has it for
  up to 3 words; with more, the coach decides when posting the change, and the coach sees that it was marked as a typo.
- **A typo that changes a time, a date or a number asks first** (Luis's rule, 2 January). The tick is never blocked. With it
  on, saving asks: "You changed 6:00 PM to 9:00 PM. Only a typo? People who read it won't be told." The answers are **"Tell
  them it changed"** (the main button) and **"Yes, only a typo"**. It is the same for mentors and coaches, and for a coach who
  posts a mentor's change ("This changes 6:00 PM to 9:00 PM").
- **Afterwards a coach can still tell everyone** (Luis's rule, 2 January). Where a coach looks at a change marked as a typo,
  next to "Put the old one back" and "It's fine" there is **"Tell everyone it changed"**. Whoever had read the old words sees it
  again as "Changed", against the words they had read, even after several typos in a row. So the server keeps which words each
  person read, also when a typo is fixed.
- Where a coach looks at a change, the words that changed are marked: the old ones crossed out, the new ones highlighted.
  Whoever gets it again sees them marked too, counted from the words they had read. If nearly all of it is new, only the new
  text shows.

**When a coach says no** (chosen in the review)

- "Don't post it", "Keep the old one" and **"Put the old one back"** all ask why. The reason can be left empty. The mentor
  reads it on their Home.
- One that was not posted has **"Edit and send again"** next to Remove. **It is also in the mentor's "Needs you"**: "Laura
  Méndez didn't post your announcement". "Open" shows the reason, the form and Remove. It leaves "Needs you" when they send
  it again or remove it.
- Before posting a mentor's, a coach can change the text, the dates and **who it is for**.

**Who has read it** (chosen in the review). Mentors and coaches see "Read by 16 of 22", and pressing it shows the names,
first the ones who have not. **Coaches see it for every announcement, mentors for their own, and a student only knows
about themselves.** The server leaves the rest out.

**On the event** (chosen in the review). One for the people going to an event is also on its Overview, in a line on Live,
and large at the bottom of the TV view. On the Overview and on Live it says "New" or "Changed" and has "Got it", as
everywhere else.

**Dates.** If the first day is later, only mentors and coaches see it, under "Not up yet" with the day it starts. After
the last day it moves down to the normal list.

**Leaving the form** asks one question, the same for Cancel, the X and Escape: "Keep this for later?", with "Throw it away"
and "Keep it". It never posts anything.

**Small rules** (Claude chose them for the mockup; Luis said yes in the review on 2 January)

- "The people going" counts the students who are going and **every** mentor and coach, because nobody marks which of them go.
- "Read by" counts mentors and coaches too, not only students, and leaves out who wrote it.
- While there is a band, the list under the purple box has one row less: two on a computer, and only one on a phone. So on
  a phone, one that is read and still has dates can be behind "See 2 more".
- The TV shows only the newest one, and a long one is smaller, in two lines at most.
- A mentor's small change is not in the coach's band: it is already in "Needs you".
- Only the form for announcements has the "Keep this for later?" question. The others keep their own.
- What a coach types on a mentor's announcement and keeps for later is only that coach's. The mentor does not see it until
  it is posted.
- The number next to Home and the line on the other pages are for mentors and coaches too.
- On a day with no event, the number next to Home counts everything not read, because all of it can be in the dark part. With
  an event it counts only what is kept at the top. The line on the other pages is always only for those.
- On a wide box a short one to read is in size 28. One with a title of more than 90 letters is in 20.

**Not confirmed.** The mockup needed an answer for these, so Claude chose one. Ask Luis:

- If a coach puts the old one back, whoever had already read those words does not have to read them again.
- What counts as a time, a date or a number: also days and months by name, "today", "tonight", "tomorrow", "morning",
  "afternoon", "evening", "noon" and "midnight", and the numbers from two to twelve in words. Written in another way it is the
  same one ("6 pm" and "6:00 PM"), and moving it to another place in the text is not a change. The letter of a door or a room
  is not one, so "door C" to "door D" does not ask.
- On Live, the ones to read now are only in the line at the top, not twice. After "Got it" they go back to their place there.
- When a mentor's **change** is not posted, it is only in their Announcements box, not in "Needs you": the announcement is
  still up and nothing is missing.

**Open, for when it is built:** FRC and FTC together are everyone today, so the two choices reach the same people. They are
kept apart in the data, because that stops being true if there is a third program.

**Later:** a notification on the phone when something is posted. It needs an outside service, and the app uses none yet.

## Who can do what (new actions)

To add to `can()` and to the matrix when they are built. The server enforces all of it, as always.

| | Coach | Mentor | Student |
| --- | :-: | :-: | :-: |
| See projects and their tasks, comment | yes | yes | only the projects for them, never one for mentors and coaches only |
| Create and edit folders and projects; create, edit and delete tasks | yes | yes | no |
| Delete an empty folder | yes | yes | no |
| Delete a project | yes | no | no |
| Take a task nobody has, work on their own | yes | yes | yes |
| Finish their own task | yes, no review | sends it to a coach | sends it for review |
| Approve a student's task or send it back | yes, any | yes, unless someone else was asked | no |
| Approve a mentor's task or send it back | yes | no | no |
| Write an announcement, with or without dates | yes | yes, waits for a coach | no |
| Read announcements that are for them, and say "Got it" | yes | yes | yes |
| See who has read one | yes, any | their own | only whether they did |
| Edit an announcement | yes, any | their own. Once posted, more than 3 words or another audience waits for a coach | no |
| Approve a mentor's change, put the old one back, or tell everyone that a typo was a real change | yes | no | no |
| Remove an announcement | yes, any | their own | no |
| Approve an announcement, or say no with a reason; change who a mentor's is for before posting it | yes | no | no |

**Which projects a student sees is a permission, not a filter on the screen.** The server leaves the rest out of
everything it sends: projects, tasks, names, comments, files and counts. The same goes for an announcement that is not
posted yet, starts later, or is for someone else, for a change that waits for a coach, for why one was not posted, and for
who has read one.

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
- Nothing typed is lost: leaving with changes asks whether to save them. An announcement asks it in its own words (above).
- Deleting is at the bottom and says what will be lost first.

**When something cannot be done, or was done by accident** (chosen in the review)

- **A button that is not ready says why, next to it, and takes you there.** "Not ready to publish" says "1 empty spot in
  Scouting", and pressing it goes to that spot. So does each line of "To look at". When more is missing it says of what:
  "and 1 more schedule".
- **A button that changes many things at once does not ask first. The message after it has Undo**, for 9 seconds or until
  something else changes: "Remove all FRC" in who is going, and "Fill the empty spots".
  - The other buttons of the same row ("Add all FRC", everyone, nobody) have it too. Luis left this one to us.
- Deleting something for good still asks first. Undo is not for that.

**Pieces come from shadcn/ui** (confirmed): buttons, side panels, tables, tabs, calendar, search for people. Use
the version built on Base UI, which is the one Luis compared with two other libraries. Its code is copied into
`web/src/components/ui`, so it is ours to change. When a screen is rebuilt it uses these pieces and the old
hand-written ones go away. Do not add a second UI library, and do not install this one before Luis says the rebuild
starts.

**The menu is on the left and light** (confirmed), dark in the dark theme.

- From top to bottom: the logo, the pages, the events that are on or coming up under Events (today's says "Today"),
  and at the bottom the season and you. It stays in place while the page scrolls.
- The page you are on is a white line with a purple icon.
- One button makes it narrow, with only icons, so a wide schedule gets the space. It starts narrow in windows of
  1100 or less. When narrow, today's event keeps an icon of its own, with its name when the mouse is on it (chosen in the
  review). On a phone it is a bar at the bottom.

**Few colours, and each one means one thing** (confirmed). The team has one main colour, purple **#6b35aa**. The
first version with more colour had too much purple and was tiring to look at, so **purple is only for**: today, what
is on now, what is yours, the main button, links and the tab you are on. At most one purple box on a page: today's
event, a student's next shift, or the match in Live. Red only means wrong, late or urgent. Pages and menus are light
grey, and the things you work with are white boxes on top. The brighter #8338ec in the old logo file is not used.

| Token | What it is for | Light | Dark |
| --- | --- | --- | --- |
| `page` | The page | `#f5f5f7` | `#16161a` |
| `card` | Boxes, panels, fields | `#ffffff` | `#1f1f25` |
| `soft` | Switches, columns of the task board, a quiet mark, a button under the mouse | `#ececf0` | `#2c2c34` |
| `line` | Lines and borders | `#dcdce2` | `#3a3a44` |
| `quiet` | Second line of text | `#595a63` | `#b0b1bb` |
| `ink` | Text | `#17171c` | `#f1f1f3` |
| `menu` | The side menu | `#ececf0` | `#0c0c0e` |
| `menu-on` | The line of the menu you are on | `#ffffff` | `#2e2e37` |
| `menu-hover` | A line of the menu under the mouse | `#dedee5` | `#26262d` |
| `main` | The main button, "Now", and your own shifts, with white text | `#6b35aa` | `#7a45bd` |
| `today` | The one purple box, with white text | `#6b35aa` | `#53298a` |
| `today-quiet` | Second line of text in that box | `#e6d9f7` | `#dccdf0` |
| `link` | Purple text, and the outline of your own task | `#6b35aa` | `#c9abf0` |
| `now` | The column of the shift on now | `#f0f0f3` | `#2a2a32` |
| `bad` | Red text: wrong, late, urgent | `#b42318` | `#ff9d92` |
| `bad-soft` | Behind red text | `#fdebe9` | `#42211f` |
| `flash` | The light on a spot that just changed, for a moment | `#cdb0f2` | `#5b3d88` |
| `loud` | An announcement to read now | `#17171c` | `#41414c` |
| `loud-ink` | Text on it, and behind its "Got it" button | `#ffffff` | `#ffffff` |
| `loud-quiet` | Second line of text on it | `#c4c4c9` | `#cfd0d7` |
| `loud-line` | Its edge | `#17171c` | `#5c5c68` |
| `loud-new` | "New" and "Changed" on it | `#c9abf0` | `#d6bff5` |
| `loud-go` | The words of its "Got it" button | `#17171c` | `#17171c` |

**Each schedule has a colour of its own**, the same everywhere and in both themes: blue `#3b7dd8`, amber `#d98a00`,
teal `#17998b`, slate `#8a94a3`, moss `#7a9a2e`. **A project takes the colour of the program it is for**, in
whichever folder it is (drawn on 31 December, not confirmed): FRC blue, FTC amber, whole team teal, and grey for mentors
and coaches only. That way there are never more than four, however many projects there are. A colour shows in these
ways, always with the name next to it:

- a **dot**, also before each project in Tasks (folders are grey, because they mean nothing by themselves);
- a **pale strip behind the title** of the schedule's box (24% of the colour over `card`, 28% in dark);
- a **small label** with the name, on task cards and in lists (26%, 40% in dark).

It never fills a whole box or colours a person's name.

A colour is never the only sign: a problem also says what is wrong, and the shift on now also says "Now". Text on any
background needs a contrast of at least 4.5 to 1.

**Few sizes** (confirmed that they get standardised; the numbers are how the mockup draws them).

| | Values |
| --- | --- |
| Text | 28 page title and a short announcement to read on a day with no event, 20 the one big thing, 16 box title and the whole text of a long announcement, 14 normal, 13 second line. 40 only for the match on now and a student's next shift |
| Thickness | 400 normal, 500 buttons and what a line is about, 600 titles |
| Space | 4, 8, 12, 16, 24, 32, 48 |
| Corners | 8 buttons and fields, 12 boxes and panels, 4 tick boxes and small pictures, round for marks and dots |
| Things to press | 36 high on a computer, 44 on a phone, when signing in, and for the match buttons in Live. Text you type is 16 on a phone |

Two screens have sizes of their own: the TV view, which is big and always dark, and the printed schedule, which is
always black on white.

In the app all of these are tokens in `web/src/index.css`, never numbers or colours written in a component. The
typeface is Archivo; its files must ship with the app, because it has to work without internet.

**Movement** (confirmed that there is some; the details are how the demo does it). It only explains what just
happened:

- a panel slides in, a list grows from the button you pressed, a finished task folds away, a message comes up;
- a spot that changed lights up once, and publishing draws a small check;
- about a third of a second at most (that light fades slower), and leaving is faster than arriving;
- nothing moves when a page opens, or when you change the day, the view or the person;
- if someone's device asks for less motion, things only fade.

Escape closes a panel or a list and puts you back where you were. The guides used for all this are in
[design-skills.md](design-skills.md).

**How Tasks looks** (redrawn on 30 and 31 December, at Luis's request)

- **A list on the left.** On top, the three ways to add, easy to see (confirmed): New task, the main button, and under
  it New project and New folder. Then **My tasks**, then the folders with their projects under them. Each line says how
  many open tasks it has. Click a folder for all its tasks, or a project for only that one. The arrow closes a folder.
  On a narrow window the list goes on top of the board.
- It opens on My tasks (confirmed): yours, and the ones waiting for your review.
- Under the title of a project it says who it is for ("For FTC Software and Mechanical, plus Regina"), with Edit next
  to it. A folder has Edit in the same place.
- Students only see folders that have a project for them, and the numbers count only what they can see.
- A new task or project starts in the folder that is open.
- One line above the board has the rest: Board or By person, what needs a look ("2 late tasks", "3 to review") and the
  area. They count and filter only what is open on the left. My tasks does not have it.
- On a phone, "Everyone's" has a row of buttons instead, one for each folder you can see. "Mine" has none.
- A card says the title, then the project's label and its marks (Urgent, Sent back, Waiting), then who has it, the
  steps done, the comments and the date. A late date is red and says "Late".
- **Your own tasks have a purple outline and say "You"**, on a white card like the others.

**How Live looks** (redrawn on 30 December at Luis's request)

- One purple box with the match on now, Next match, when the next shift starts, and Show on a TV.
- Each schedule is a box with its colour, who is on now and who is next. "Now Q9–16" opens the choice of another
  shift by hand.
- "Didn't show" is a quiet button on each name. It crosses the name out, says in red that nobody covers yet, and
  offers five students who are going and free right then, fewest shifts that day first. "Someone else" shows
  everyone else who is free, mentors and coaches included. Whoever is marked as not there is never offered.
- Once covered, the name you read is the person who is really there, with "for" and the other name under it.
  Students never get that second line (see Students).

**Logo.** Two files in [logo/](logo/): `overture-purple.png` for light backgrounds, such as the menu and a printed
schedule, and `overture-white.png` for dark ones, such as the dark theme and the TV. The purple one is
the team's logo recoloured to #6b35aa, which Luis accepted. Use them as they are.

**Words.** Short, plain sentences. Say what is wrong and where ("Valeria is in Pit 3 and Blue 2"), not a code
or a count.

## Order of work, once Luis says go

**Before the first screen: agree how the code is written** (Luis asked for it on 2 January 2027; not started). An
architecture and one way of writing that both people and AIs can follow: good comments, clear sections, and the same style
everywhere. It gets a session of its own, once the mockup is settled. The result goes in [architecture.md](architecture.md)
and [conventions.md](conventions.md).

1. **A mockup made from the app's real screens with made-up data, inside this project** (confirmed), so the
   mockup and the app cannot drift apart. New ideas start there and get real data once they are approved.
2. The screens, one at a time, on the server and rules that already exist.
3. Tasks and Announcements, with their own data, permissions and tests.
4. The guide (`npm run guide`), as each screen changes.
