# Permissions

The single source of truth is `can(user, action, target?)` in `shared/src/permissions.ts`.

## Roles in one line each

- **Coach**: everything. The only role that manages seasons and events, changes roles, deletes, and publishes.
- **Mentor**: sees core, manages students in programs they share, builds and edits schedules, records
  attendance. Cannot publish.
- **Student**: modules only, read-only, published content only.

## Matrix

| Action | Coach | Mentor | Student |
| --- | :-: | :-: | :-: |
| `core.view` (Roster, Events pages exist for them) | yes | yes | no |
| `roster.view` (full roster incl. emails, grad years) | yes | yes | no |
| `roster.create` | yes | yes, students only | no |
| `roster.edit` | yes | students in a program they share | no |
| `roster.changeRole` | yes | no | no |
| `roster.delete` | yes, unless the person is on a schedule | no | no |
| `season.manage` | yes | no | no |
| `event.view` (core Events page) | yes | yes | no |
| `event.manage` | yes | no | no |
| `event.editDayInfo` (shirt, meeting time, what to bring, notes) | yes | yes, until the day is over | no |
| `event.editParticipants` (who is going to an event) | yes | yes, until the event is over | no |
| `schedule.viewDrafts` | yes | yes | no |
| `schedule.create` / `schedule.edit` | yes | yes, until the day is over | no |
| `schedule.publish` (publish, publish changes, unpublish) | yes | no | no |
| `schedule.delete` | yes | no | no |
| `schedule.markAttendance` (Live: no-show, replacement) | yes | yes, on the day | no |
| `schedule.setLive` (Live: the event's current match, picking a shift by hand) | yes, on the day | yes, on the day | no |

Notes:

- Mentors can only assign programs they belong to when adding or editing a student.
- Students still receive the events of the active season and the names of people, because the Scheduling
  module needs them to render a schedule. What they do not get is the core *pages*, drafts, emails or
  other people's experience levels.
- Nobody can delete themselves.
- **Students get the published version only.** For a schedule with changes pending, `GET /schedules` sends
  students the kept published version (`studentVersion()`), never the working copy.
- **An archived season is read-only.** `event.manage` and every `schedule.*` write action return false when
  the target says `{ archived: true }`, for every role. On the server `authorizeSchedule()` in
  `server/src/guards.ts` works out `archived` and `dayDone` from stored data; routes use it instead of
  `authorize()` for anything on a schedule or an event's live state.
- **A finished day is coach-only.** Once a schedule's day is before today, `schedule.create`,
  `schedule.edit`, `schedule.markAttendance` and `schedule.setLive` need a coach. Callers pass
  `{ dayDone: true }` as the target of `can()`; on the server `authorizeSchedule()` does it. This is the one place where a permission depends on the date.
- **Running a day needs the day.** Setting the current match, picking a shift by hand and marking a no-show
  are refused (400, for every role) when the day is not today, except that a coach may still correct
  attendance after the day.
- The Live board (and the Plan | Live switch on the event page) exists only for roles with
  `schedule.setLive` or `schedule.markAttendance`. Students see what was recorded there, read-only, on the
  plan. Anyone signed in may read an event's current match, because "on now" on a published schedule
  depends on it.

## Rules for adding a permission

1. Add the action to the `Action` union and decide it in `can()`. Keep the summary comment at the top of that
   file accurate.
2. **Server:** call `authorize(actor, 'your.action', target)` in the route before doing anything.
   A route without an `authorize` or `requireActor` call is a bug.
3. **Web:** use `useAuth().can('your.action')` to show, hide or disable the control. Guard routes in
   `web/src/App.tsx` the same way.
4. If the rule limits what data a role may *read*, filter it on the server (see how `GET /schedules` hides
   drafts and `GET /people` trims fields). Hiding it in the UI is not enough.
5. Update the matrix above.

Never write `user.role === 'coach'` in a component or route to make an access decision. The few places
that do look at the role are not access decisions: the server keeping a coach's edit published (and the
editor warning a mentor that their edit will unpublish), and forms limiting which programs a mentor may pick.
