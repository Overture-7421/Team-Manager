/**
 * Run with:  npm test -w shared
 * Plain script (no test framework yet): exits non-zero if any case fails.
 */
import { findClashes, normalizeMatch } from './clashes'
import { liveRows, nextMatch, rowCoversMatch } from './live'
import { can } from './permissions'
import { findStreaks } from './workload'
import { defaultProgramsFor, hasParticipantList, isGoing } from './types'
import { cleanRequirement, findMisfits, requirementGap, requirementLabel, dayPhase, daySlotConflict, hasPendingChanges, peopleReferenced, scheduleCompleteness, snapshotOf, studentVersion, visibleToStudents, type Schedule, type ScheduleRow } from './scheduling'

const base = { kind: 'pit', day: '2027-03-12', status: 'draft', columns: [{ id: 'c', label: 'x' }], createdBy: 'u', createdAt: '', updatedAt: '' }

function mk(id: string, mode: 'match' | 'time', rows: Partial<ScheduleRow>[], eventId = 'e'): Schedule {
  return { ...base, eventId, id, mode, rows: rows.map((r, i) => ({ id: `${id}-r${i}`, assignments: {}, ...r })) } as unknown as Schedule
}
const who = (p: string) => ({ assignments: { c: p } })
const count = (s: Schedule, o: Schedule[]) => findClashes(s, o).clashes.length
const absent = (replacementId?: string) => ({ absences: { c: { replacementId, markedBy: 'm', markedAt: '' } } })

let failed = 0
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`)
}

const T = (h: string) => `2027-03-12T${h}:00Z`

/* ---- clashes between schedules ---- */
check('range contains a single match', count(mk('p', 'match', [{ matchFrom: 'Q3', matchTo: 'Q8', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'Q5', ...who('ana') }])]), 1)
check('adjacent ranges do not clash', count(mk('p', 'match', [{ matchFrom: 'Q1', matchTo: 'Q4', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'Q5', matchTo: 'Q9', ...who('ana') }])]), 0)
check('range edges are inclusive', count(mk('p', 'match', [{ matchFrom: 'Q1', matchTo: 'Q5', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'Q5', matchTo: 'Q9', ...who('ana') }])]), 1)
check('different person: no clash', count(mk('p', 'match', [{ matchFrom: 'Q5', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'Q5', ...who('luis') }])]), 0)
check('different prefix: Q3 vs SF3', count(mk('p', 'match', [{ matchFrom: 'Q3', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'SF3', ...who('ana') }])]), 0)
check('case and spaces ignored', count(mk('p', 'match', [{ matchFrom: 'q5', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: ' Q5 ', ...who('ana') }])]), 1)
check('reversed range still works', count(mk('p', 'match', [{ matchFrom: 'Q8', matchTo: 'Q3', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'Q4', ...who('ana') }])]), 1)
check('legacy label-only row', count(mk('p', 'match', [{ label: 'Q2', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'Q1', matchTo: 'Q3', ...who('ana') }])]), 1)
check('non-numeric exact name', count(mk('p', 'match', [{ matchFrom: 'Finals', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'finals', ...who('ana') }])]), 1)
check('time blocks overlap', count(mk('p', 'time', [{ start: T('09:00'), end: T('11:00'), ...who('ana') }]), [mk('s', 'time', [{ start: T('10:30'), end: T('12:00'), ...who('ana') }])]), 1)
check('back-to-back time blocks do not clash', count(mk('p', 'time', [{ start: T('09:00'), end: T('10:00'), ...who('ana') }]), [mk('s', 'time', [{ start: T('10:00'), end: T('11:00'), ...who('ana') }])]), 0)
check('other event ignored', count(mk('p', 'match', [{ matchFrom: 'Q5', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'Q5', ...who('ana') }], 'other')]), 0)
check('same schedule ignored', count(mk('p', 'match', [{ matchFrom: 'Q5', ...who('ana') }]), [mk('p', 'match', [{ matchFrom: 'Q5', ...who('ana') }])]), 0)
check('two overlapping rows give two clashes', count(mk('p', 'match', [{ matchFrom: 'Q1', matchTo: 'Q10', ...who('ana') }]), [mk('s', 'match', [{ matchFrom: 'Q2', ...who('ana') }, { matchFrom: 'Q7', ...who('ana') }])]), 2)

const mixed = findClashes(mk('p', 'match', [{ matchFrom: 'Q5', ...who('ana') }]), [mk('s', 'time', [{ start: T('09:00'), end: T('10:00'), ...who('ana') }])])
check('mixed modes: no clash, reported as uncomparable', [mixed.clashes.length, mixed.uncomparable.map((s) => s.id)], [0, ['s']])

/* ---- attendance changes who is really booked ---- */
check('absent person is not double-booked', count(mk('p', 'match', [{ matchFrom: 'Q5', ...who('ana'), ...absent() }]), [mk('s', 'match', [{ matchFrom: 'Q5', ...who('ana') }])]), 0)
check('replacement is booked instead', count(mk('p', 'match', [{ matchFrom: 'Q5', ...who('ana'), ...absent('luis') }]), [mk('s', 'match', [{ matchFrom: 'Q5', ...who('luis') }])]), 1)

/* ---- completeness (required to publish) ---- */
const twoCols = (rows: Partial<ScheduleRow>[]) => ({ columns: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], rows: rows.map((r, i) => ({ id: `r${i}`, assignments: {}, ...r })) })
check('complete when every cell is filled', scheduleCompleteness(twoCols([{ assignments: { a: 'x', b: 'y' } }])).complete, true)
check('incomplete: counts empty cells', scheduleCompleteness(twoCols([{ assignments: { a: 'x' } }, { assignments: {} }])).emptyCells, 3)
check('incomplete: no rows', scheduleCompleteness(twoCols([])).complete, false)
check('incomplete: no positions', scheduleCompleteness({ columns: [], rows: [{ id: 'r', assignments: {} }] }).complete, false)

/* ---- one pit and one scouting schedule per day ---- */
const slot = (id: string, kind: 'pit' | 'scouting' | 'general', day = '2027-03-12', eventId = 'e') => ({ id, kind, day, eventId })
const taken = [slot('p1', 'pit'), slot('g1', 'general')]
check('day slot: a second pit schedule on the same day conflicts', daySlotConflict(slot('p2', 'pit'), taken)?.id ?? null, 'p1')
check('day slot: scouting is its own slot', daySlotConflict(slot('s1', 'scouting'), taken) ?? null, null)
check('day slot: another day is free', daySlotConflict(slot('p2', 'pit', '2027-03-13'), taken) ?? null, null)
check('day slot: another event is free', daySlotConflict(slot('p2', 'pit', '2027-03-12', 'other'), taken) ?? null, null)
check('day slot: general schedules are unlimited', daySlotConflict(slot('g2', 'general'), taken) ?? null, null)
check('day slot: a schedule does not conflict with itself', daySlotConflict(slot('p1', 'pit'), taken) ?? null, null)
check('clash: schedules on different days are not compared', count({ ...mk('a', 'match', [{ matchFrom: 'Q1', ...who('ana') }]), day: '2027-03-13' }, [mk('b', 'match', [{ matchFrom: 'Q1', ...who('ana') }])]), 0)

/* ---- live: on now / up next ---- */
const threeRows = [{ id: 'r0', assignments: {} }, { id: 'r1', assignments: {} }, { id: 'r2', assignments: {} }]
const liveAt = (rowId: string) => ({ mode: 'match' as const, rows: threeRows, live: { currentRowId: rowId, setBy: 'm', setAt: '' } })
const ids = (l: ReturnType<typeof liveRows>) => [l.current?.id ?? null, l.next?.id ?? null, l.source ?? null]
check('live by hand: current and next', ids(liveRows(liveAt('r0'))), ['r0', 'r1', 'manual'])
check('live by hand: last row has no next', ids(liveRows(liveAt('r2'))), ['r2', null, 'manual'])
check('live: nothing tracking yet', ids(liveRows({ mode: 'match', rows: threeRows })), [null, null, null])
check('live by hand: a pick for a deleted row is ignored', liveRows(liveAt('gone')).current ?? null, null)

// Match schedules follow the event's current match.
const byMatch = {
  mode: 'match' as const,
  rows: [
    { id: 'a', assignments: {}, matchFrom: 'Q1', matchTo: 'Q4' },
    { id: 'lunch', assignments: {}, label: 'Lunch' },
    { id: 'b', assignments: {}, matchFrom: 'Q5', matchTo: 'Q8' },
    { id: 'c', assignments: {}, matchFrom: 'Q12' },
  ],
}
check('live by match: inside a range', ids(liveRows(byMatch, { match: 'Q3' })), ['a', 'lunch', 'match'])
check('live by match: range end is inclusive', ids(liveRows(byMatch, { match: 'q8' })), ['b', 'c', 'match'])
check('live by match: between shifts, next is the first that starts later', ids(liveRows(byMatch, { match: 'Q10' })), [null, 'c', 'match'])
check('live by match: earlier rows are done', [liveRows(byMatch, { match: 'Q10' }).stateOf('a'), liveRows(byMatch, { match: 'Q10' }).stateOf('c')], ['done', 'next'])
check('live by match: after the last shift everything is done', [liveRows(byMatch, { match: 'Q40' }).current ?? null, liveRows(byMatch, { match: 'Q40' }).stateOf('c')], [null, 'done'])
check('live by match: another series matches nothing', ids(liveRows(byMatch, { match: 'SF3' })), [null, null, 'match'])
check('live by match: a pick by hand wins', ids(liveRows({ ...byMatch, live: { currentRowId: 'lunch', setBy: 'm', setAt: '' } }, { match: 'Q3' })), ['lunch', 'b', 'manual'])
check('live by match: time context is ignored', ids(liveRows(byMatch, { now: new Date() })), [null, null, null])
check('rowCoversMatch: exact name', rowCoversMatch({ id: 'x', assignments: {}, matchFrom: 'Finals' }, 'finals'), true)
check('nextMatch counts up', [nextMatch('Q14'), nextMatch('SF1-2'), nextMatch('Finals') ?? null], ['Q15', 'SF1-3', null])

// Time schedules follow the clock.
const at = (h: number, m = 0) => new Date(Date.UTC(2027, 2, 12, h, m))
const byTime = {
  mode: 'time' as const,
  rows: [
    { id: 't1', assignments: {}, start: at(9).toISOString(), end: at(10).toISOString() },
    { id: 't2', assignments: {}, start: at(10).toISOString(), end: at(11).toISOString() },
    { id: 't3', assignments: {}, start: at(13).toISOString(), end: at(14).toISOString() },
  ],
}
check('live by clock: inside a block', ids(liveRows(byTime, { now: at(9, 30) })), ['t1', 't2', 'clock'])
check('live by clock: a block ends when the next starts', ids(liveRows(byTime, { now: at(10) })), ['t2', 't3', 'clock'])
check('live by clock: in a gap', ids(liveRows(byTime, { now: at(12) })), [null, 't3', 'clock'])
check('live by clock: before the day starts', ids(liveRows(byTime, { now: at(7) })), [null, 't1', 'clock'])
check('live by clock: finished blocks are done', liveRows(byTime, { now: at(12) }).stateOf('t1'), 'done')
const heldOver = { ...byTime, live: { currentRowId: 't1', setBy: 'm', setAt: at(10, 5).toISOString() } }
check('live by clock: a pick by hand holds (running late)', ids(liveRows(heldOver, { now: at(10, 40) })), ['t1', 't2', 'manual'])
check('live by clock: ...until the next shift is due to start', ids(liveRows(heldOver, { now: at(13, 1) })), ['t3', null, 'clock'])

/* ---- "14" and "Q14" are the same match ---- */
check('normalizeMatch: one spelling', ['14', 'q14', ' Q14 ', 'Qual 14', 'QM14', 'SF2', 'Finals', ''].map(normalizeMatch), ['Q14', 'Q14', 'Q14', 'Q14', 'Q14', 'SF2', 'Finals', ''])
check('a bare number clashes with the Q spelling', count(mk('a', 'match', [{ matchFrom: '3', matchTo: '8', ...who('ana') }]), [mk('b', 'match', [{ matchFrom: 'Q5', ...who('ana') }])]), 1)
check('live by match: a bare current match finds the Q row', rowCoversMatch({ id: 'x', assignments: {}, matchFrom: 'Q5', matchTo: 'Q8' }, '6'), true)
check('live by match: a bare row is found by the Q spelling', rowCoversMatch({ id: 'x', assignments: {}, matchFrom: '5', matchTo: '8' }, 'Q6'), true)
check('a bare number is not a playoff match', rowCoversMatch({ id: 'x', assignments: {}, matchFrom: 'SF1', matchTo: 'SF4' }, '2'), false)
check('nextMatch from a bare number', nextMatch('14'), 'Q15')

/* ---- a schedule runs only on its own day; a finished day is coach-only ---- */
check('live: nothing runs before its day', ids(liveRows({ ...byMatch, day: '2027-03-13' }, { match: 'Q3', today: '2027-03-12' })), [null, null, null])
check('live: a finished day is all done', liveRows({ ...byMatch, day: '2027-03-11' }, { match: 'Q3', today: '2027-03-12' }).stateOf('a'), 'done')
check('live: on its own day it runs', ids(liveRows({ ...byMatch, day: '2027-03-12' }, { match: 'Q3', today: '2027-03-12' })), ['a', 'lunch', 'match'])
check('dayPhase', [dayPhase('2027-03-11', '2027-03-12'), dayPhase('2027-03-12', '2027-03-12'), dayPhase('2027-03-13', '2027-03-12')], ['done', 'today', 'upcoming'])
const as = (role: 'coach' | 'mentor' | 'student') => ({ role, programs: [] }) as unknown as Parameters<typeof can>[0]
check('finished day: mentors cannot edit, mark or run', (['schedule.edit', 'schedule.create', 'schedule.markAttendance', 'schedule.setLive'] as const).map((a) => can(as('mentor'), a, { dayDone: true })), [false, false, false, false])
check('finished day: coaches still can', can(as('coach'), 'schedule.edit', { dayDone: true }), true)
check('open day: mentors can edit', can(as('mentor'), 'schedule.edit', { dayDone: false }), true)

/* ---- workload: too many shifts in a row ---- */
const pitDay = mk('pit', 'match', [{ matchFrom: 'Q1', matchTo: 'Q4', ...who('ana') }, { matchFrom: 'Q5', matchTo: 'Q8', ...who('luis') }, { matchFrom: 'Q9', matchTo: 'Q12', ...who('ana') }])
const scoutDay = mk('scout', 'match', [{ matchFrom: 'Q5', matchTo: 'Q8', ...who('ana') }, { matchFrom: 'Q20', ...who('luis') }])
const streaks = findStreaks([pitDay, scoutDay])
check('workload: three back-to-back shifts across pit and scouting are flagged', streaks.map((s) => [s.personId, s.shifts.map((x) => x.rowId).join('>')]), [['ana', 'pit-r0>scout-r0>pit-r2']])
check('workload: two in a row is fine', findStreaks([mk('p', 'match', [{ matchFrom: 'Q1', ...who('ana') }, { matchFrom: 'Q2', ...who('ana') }])]).length, 0)
check('workload: a break resets the count', findStreaks([mk('p', 'match', [{ matchFrom: 'Q1', ...who('ana') }, { matchFrom: 'Q2', ...who('ana') }, { matchFrom: 'Q4', ...who('ana') }, { matchFrom: 'Q5', ...who('ana') }])]).length, 0)
check('workload: a no-show does not count, the replacement does', findStreaks([mk('p', 'match', [{ matchFrom: 'Q1', ...who('sam') }, { matchFrom: 'Q2', ...who('ana'), ...absent('sam') }, { matchFrom: 'Q3', ...who('sam') }])]).map((s) => s.personId), ['sam'])
const hr = (h: number) => new Date(Date.UTC(2027, 2, 12, h)).toISOString()
check('workload: time blocks that touch are back to back', findStreaks([mk('t', 'time', [{ start: hr(9), end: hr(10), ...who('ana') }, { start: hr(10), end: hr(11), ...who('ana') }, { start: hr(11), end: hr(12), ...who('ana') }])]).length, 1)
check('workload: a gap between time blocks is a break', findStreaks([mk('t', 'time', [{ start: hr(9), end: hr(10), ...who('ana') }, { start: hr(10), end: hr(11), ...who('ana') }, { start: hr(12), end: hr(13), ...who('ana') }])]).length, 0)
check('workload: the limit can be changed', findStreaks([mk('p', 'match', [{ matchFrom: 'Q1', ...who('ana') }, { matchFrom: 'Q2', ...who('ana') }])], 1).length, 1)

/* ---- the published version stays visible while changes wait ---- */
const live1 = { ...mk('s', 'match', [{ matchFrom: 'Q1', ...who('ana') }]), status: 'published' } as Schedule
const edited = { ...live1, status: 'draft', rows: [{ id: 's-r0', matchFrom: 'Q1', assignments: { c: 'luis' } }], published: snapshotOf(live1) } as Schedule
check('students get the published version, not the pending edit', studentVersion(edited)?.rows[0].assignments.c, 'ana')
check('...and it reads as published, with no trace of the working copy', [studentVersion(edited)?.status, studentVersion(edited)?.published ?? null], ['published', null])
check('a schedule that was never published is not visible to students', studentVersion({ ...live1, status: 'draft' }) ?? null, null)
check('pending changes flag', [hasPendingChanges(edited), hasPendingChanges(live1), visibleToStudents(edited)], [true, false, true])
check('people referenced include the published version and replacements', [...peopleReferenced({ ...edited, rows: [{ id: 'x', assignments: { c: 'luis' }, absences: { c: { replacementId: 'sam', markedBy: 'm', markedAt: '' } } }] })].sort(), ['ana', 'luis', 'sam'])
check('archived season: nobody edits schedules or events', [can(as('coach'), 'schedule.edit', { archived: true }), can(as('coach'), 'event.manage', { archived: true }), can(as('coach'), 'season.manage', { archived: true }), can(as('mentor'), 'schedule.viewDrafts', { archived: true })], [false, false, true, true])

/* ---------- who is going to an event ---------- */
check('no list means everyone is going', [isGoing({}, 'ana'), isGoing({ participants: [] }, 'ana'), hasParticipantList({ participants: [] })], [true, true, false])
check('with a list, only the people on it are going', [isGoing({ participants: ['ana'] }, 'ana'), isGoing({ participants: ['ana'] }, 'luis')], [true, false])
check('FRC and FTC go together, FLL on its own', [defaultProgramsFor('FRC'), defaultProgramsFor('FTC'), defaultProgramsFor('FLL')], [['FRC', 'FTC'], ['FRC', 'FTC'], ['FLL']])
check('mentors can edit who is going; students cannot; a finished event is coach-only', [can(as('mentor'), 'event.editParticipants'), can(as('student'), 'event.editParticipants'), can(as('mentor'), 'event.editParticipants', { dayDone: true }), can(as('coach'), 'event.editParticipants', { dayDone: true })], [true, false, false, true])

/* ---------- what a position asks for ---------- */
const stu = (area: 'software' | 'mechanical', level?: 1 | 2 | 3) => ({ role: 'student' as const, area, level })
check(
  'requirement label',
  [
    requirementLabel({ areas: ['mechanical'], levels: [2, 3] }),
    requirementLabel({ levels: [3] }),
    requirementLabel({ areas: ['mechanical', 'software'] }),
    requirementLabel({ levels: [1, 2] }),
    requirementLabel({ levels: [3, 1] }),
    requirementLabel({ levels: [1] }),
    requirementLabel(undefined),
  ],
  ['Mechanical · Level 2+', 'Level 3', 'Software, Mechanical', 'Level 1–2', 'Level 1, 3', 'Level 1', ''],
)
check('a student who fits has no gap', [requirementGap(stu('mechanical', 2), { areas: ['mechanical'], levels: [2, 3] }) ?? null, requirementGap(stu('mechanical', 3), { levels: [2, 3] }) ?? null, requirementGap(stu('software'), undefined) ?? null], [null, null, null])
check('several areas: any one of them fits', [requirementGap(stu('software', 1), { areas: ['mechanical', 'software'] }) ?? null, requirementGap(stu('software', 1), { areas: ['mechanical'] })], [null, 'is in Software'])
check('several levels: any one of them fits, and it need not be the highest', [requirementGap(stu('software', 1), { levels: [1, 2] }) ?? null, requirementGap(stu('software', 3), { levels: [1, 2] })], [null, 'is level 3'])
check('wrong area and wrong level are both named', requirementGap(stu('software', 1), { areas: ['mechanical'], levels: [2, 3] }), 'is in Software and is level 1')
check('no level set does not meet a level requirement', requirementGap(stu('mechanical'), { levels: [2, 3] }), 'has no level set')
check('mentors and coaches always fit', requirementGap({ role: 'mentor', area: 'software' }, { areas: ['mechanical'], levels: [3] }) ?? null, null)
const sheet = { columns: [{ id: 'c', label: 'Pit 1', requires: { areas: ['mechanical' as const] } }], rows: [{ id: 'r1', assignments: { c: 'ana' } }, { id: 'r2', assignments: { c: 'luis' }, absences: { c: { replacementId: 'ana', markedBy: 'm', markedAt: '' } } }] }
const roster: Record<string, ReturnType<typeof stu>> = { ana: stu('software', 3), luis: stu('mechanical', 2) }
check('misfits are the assigned people who do not fit; a replacement is never one', findMisfits(sheet, (id) => roster[id]).map((m) => `${m.rowId}:${m.personId}`), ['r1:ana'])
check('nothing chosen, or everything chosen, is no requirement', [cleanRequirement({}) ?? null, cleanRequirement({ areas: [], levels: [1, 2, 3] }) ?? null, cleanRequirement({ areas: ['software'], levels: [] })], [null, null, { areas: ['software'] }])

console.log(failed ? `\n${failed} FAILED` : '\nall tests pass')
if (failed) throw new Error(`${failed} test(s) failed`)
