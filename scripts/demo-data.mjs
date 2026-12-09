/**
 * Fills the running dev API with demo data, so every screen has something to show:
 *
 *   npm run demo
 *
 * It needs the dev servers running (`npm run dev`). Everything is dated
 * relative to TODAY, because Live and "on now" only exist on the day of an
 * event, so run it again on another day to get a fresh "today".
 *
 * It only adds. Events it created earlier (their notes end with the marker
 * below) are replaced; nothing else in the database is touched. Demo people
 * use @demo.overture.test addresses and are added once.
 */
import { randomUUID } from 'node:crypto'

const API = process.env.API_URL ?? 'http://localhost:3001/api'
const MARK = '(demo data)'

async function call(as, method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { ...(as ? { 'x-user-id': as } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`)
  return text ? JSON.parse(text) : null
}

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dayFromNow = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d
}
const at = (date, h, m = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m).toISOString()

/* ---------- who we act as ---------- */
const everyone = await call(null, 'GET', '/people').catch(() => {
  throw new Error(`Could not reach the API at ${API}. Start it with "npm run dev" first.`)
})
const coach = everyone.find((p) => p.role === 'coach')?.id
if (!coach) throw new Error('No coach on the roster to act as.')
let roster = await call(coach, 'GET', '/people')

const season = (await call(coach, 'GET', '/seasons')).filter((s) => !s.archived).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
if (!season) throw new Error('No open season. Create or un-archive one first.')
const programs = Object.keys(season.programs)
const program = (wanted) => (programs.includes(wanted) ? wanted : programs[0])

/* ---------- people: enough students that the panels are realistically long ---------- */
const now = new Date().toISOString()
const wanted = [
  ['Diego', 'Torres', 'mentor', ['FRC'], 'mechanical'],
  ['Sofía', 'Ramírez', 'mentor', ['FTC', 'FLL'], 'software'],
  ['Valeria', 'Ortiz', 'student', ['FRC'], 'software', 2],
  ['Emilio', 'Vega', 'student', ['FRC'], 'mechanical', 1],
  ['Regina', 'Flores', 'student', ['FTC'], 'marketing', 2],
  ['Mateo', 'Ríos', 'student', ['FTC'], 'software', 1],
  ['Camila', 'Soto', 'student', ['FRC', 'FLL'], 'marketing', 3],
  ['Andrés', 'Luna', 'student', ['FTC'], 'business', 1],
  ['Renata', 'Aguilar', 'student', ['FRC'], 'mechanical', 2],
  ['Santiago', 'Mora', 'student', ['FRC'], 'software', 3],
  ['Ximena', 'Castro', 'student', ['FRC', 'FTC'], 'business', 1],
  ['Leonardo', 'Peña', 'student', ['FRC'], 'mechanical', 2],
  ['Fernanda', 'Rojas', 'student', ['FLL'], 'marketing', 1],
  ['Iker', 'Navarro', 'student', ['FRC'], 'software', 1],
  ['Paula', 'Medina', 'student', ['FRC'], 'mechanical', 3],
  ['Bruno', 'Salinas', 'student', ['FTC'], 'software', 1],
  ['Natalia', 'Cano', 'student', ['FRC'], 'business', 2],
  ['Hugo', 'Paredes', 'student', ['FRC'], 'mechanical', 1],
]
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
let added = 0
for (const [firstName, lastName, role, progs, area, level] of wanted) {
  const email = `${plain(firstName)}.${plain(lastName)}@demo.overture.test`
  const existing = roster.find((p) => p.email === email)
  if (existing) {
    // Demo people added before experience levels existed get theirs now.
    if (level && !existing.level) await call(coach, 'PUT', `/people/${existing.id}`, { ...existing, level })
    continue
  }
  const id = randomUUID()
  await call(coach, 'PUT', `/people/${id}`, { id, firstName, lastName, email, role, programs: progs.filter((p) => programs.includes(p)).length ? progs.filter((p) => programs.includes(p)) : [programs[0]], area, level, active: true, createdAt: now })
  added++
}
roster = await call(coach, 'GET', '/people')
const students = roster.filter((p) => p.role === 'student' && p.active).map((p) => p.id)
const mentors = roster.filter((p) => p.role === 'mentor' && p.active).map((p) => p.id)
const mentor = mentors[0] ?? coach
if (students.length < 12) throw new Error('Not enough active students to build the demo schedules.')
const s = (i) => students[i % students.length]

/* ---------- replace the demo events from an earlier run ---------- */
let removed = 0
for (const e of await call(coach, 'GET', `/events?seasonId=${season.id}`)) {
  if (e.notes?.endsWith(MARK)) {
    await call(coach, 'DELETE', `/events/${e.id}`)
    removed++
  }
}

const today = dayFromNow(0)
const tomorrow = dayFromNow(1)
const event = async (name, prog, start, end, location, notes) => {
  const id = randomUUID()
  await call(coach, 'PUT', `/events/${id}`, { seasonId: season.id, name, program: program(prog), startDate: ymd(start), endDate: ymd(end), location, notes: `${notes} ${MARK}` })
  return id
}
const cols = (labels) => labels.map((label) => ({ id: randomUUID(), label }))
// A position can ask for an area and a level, and the app refuses anyone who does not fit. So where the
// person the demo wanted does not fit, the first free student who does takes the spot.
const personOf = (id) => roster.find((p) => p.id === id)
const fits = (id, r) => {
  const p = personOf(id)
  return !r || !p || p.role !== 'student' || ((!r.areas || r.areas.includes(p.area)) && (!r.levels || r.levels.includes(p.level)))
}
const fitted = (columns, people) => {
  const used = new Set()
  return columns.map((c, i) => {
    let id = people[i]
    if (id && (!fits(id, c.requires) || used.has(id))) id = students.find((x) => !used.has(x) && !people.includes(x) && fits(x, c.requires))
    if (id) used.add(id)
    return id
  })
}
const matchRow = (from, to, columns, people, extra = {}) => ({
  id: randomUUID(),
  matchFrom: `Q${from}`,
  matchTo: `Q${to}`,
  assignments: Object.fromEntries(
    fitted(columns, people)
      .map((p, i) => [columns[i].id, p])
      .filter(([, p]) => p),
  ),
  ...extra,
})
const schedule = async (as, body) => {
  const id = randomUUID()
  await call(as, 'PUT', `/schedules/${id}`, body)
  return id
}

/* ---------- the event happening today and tomorrow ---------- */
const regional = await event('Demo Regional', 'FRC', today, tomorrow, 'Convention Center', 'Load-in is through door C. Pit is number 42.')
await call(coach, 'PUT', `/events/${regional}/days/${ymd(today)}`, { shirt: 'Black team shirt', arriveBy: '07:30', meetAt: 'Hotel lobby', bring: 'Safety glasses, water bottle, lunch money', notes: 'Bus leaves the venue at 6:00 PM sharp.' })
await call(coach, 'PUT', `/events/${regional}/days/${ymd(tomorrow)}`, { shirt: 'Blue polo', arriveBy: '07:00', meetAt: 'Hotel lobby', bring: 'Safety glasses, water bottle', notes: 'Alliance selection is at noon. Stay near the pit.' })

// Pit, today: published and running. Five numbered spots, eight matches per shift.
const pitCols = cols(['Pit 1', 'Pit 2', 'Pit 3', 'Pit 4', 'Pit 5'])
// Some spots ask for something: experienced mechanical students, then anyone technical, then an experienced programmer.
// (Set after the rows are built would be too late: matchRow reads them to choose people who fit.)
pitCols[0].requires = { areas: ['mechanical'], levels: [2, 3] }
pitCols[1].requires = { areas: ['software', 'mechanical'] }
pitCols[2].requires = { areas: ['software'], levels: [2, 3] }
const pitRows = [0, 1, 2, 3, 4].map((i) => matchRow(i * 8 + 1, i * 8 + 8, pitCols, [0, 1, 2, 3, 4].map((k) => s(((i % 2) * 5) + k)), i === 2 ? { label: 'after lunch' } : {}))
const pit = await schedule(coach, { eventId: regional, day: ymd(today), kind: 'pit', mode: 'match', columns: pitCols, rows: pitRows })
await call(coach, 'POST', `/schedules/${pit}/publish`)

// Scouting, today: published, then edited by a mentor, so it shows "Changes pending" with a clash and a long streak.
const scoutCols = cols(['Red 1', 'Red 2', 'Red 3', 'Blue 1', 'Blue 2', 'Blue 3'])
const scoutRows = [0, 1, 2, 3, 4].map((i) => matchRow(i * 8 + 1, i * 8 + 8, scoutCols, [0, 1, 2, 3, 4, 5].map((k) => s(10 + ((i % 2) * 6) + k))))
const scouting = await schedule(coach, { eventId: regional, day: ymd(today), kind: 'scouting', mode: 'match', columns: scoutCols, rows: scoutRows })
await call(coach, 'POST', `/schedules/${scouting}/publish`)
const edited = scoutRows.map((r, i) => ({ ...r, assignments: { ...r.assignments, [scoutCols[5].id]: i === 3 ? s(0) : s(10) } })) // one person every shift, and a pit clash in Q25–Q32
await call(mentor, 'PUT', `/schedules/${scouting}`, { eventId: regional, day: ymd(today), kind: 'scouting', mode: 'match', columns: scoutCols, rows: edited })

// A general schedule by time that covers the whole day, so something is always "on now" by the clock.
const boothCols = cols(['Lead', 'Helper 1', 'Helper 2'])
const booth = await schedule(coach, {
  eventId: regional,
  day: ymd(today),
  kind: 'general',
  mode: 'time',
  title: 'Booth and banners',
  columns: boothCols,
  rows: [
    [0, 9, 'set up'],
    [9, 13],
    [13, 17],
    [17, 23, 'pack up'],
  ].map(([from, to, label], i) => ({ id: randomUUID(), start: at(today, from), end: at(today, to, to === 23 ? 59 : 0), label, assignments: { [boothCols[0].id]: mentors[i % Math.max(mentors.length, 1)] ?? coach, [boothCols[1].id]: s(16 + i), [boothCols[2].id]: s(6 + i) } })),
})
await call(coach, 'POST', `/schedules/${booth}/publish`)

// The day so far: the event is at Q12, and one person did not show up for the current pit shift.
await call(coach, 'POST', `/event-live/${regional}`, { currentMatch: 'Q12' })
await call(mentor, 'POST', `/schedules/${pit}/attendance`, { rowId: pitRows[1].id, colId: pitCols[2].id, absent: true, replacementId: s(15) })

// Tomorrow: a published pit schedule and a scouting draft that still has holes.
const pit2Rows = [0, 1, 2].map((i) => matchRow(41 + i * 8, 48 + i * 8, pitCols, [0, 1, 2, 3, 4].map((k) => s(((i + 1) % 2) * 5 + k))))
const pit2 = await schedule(coach, { eventId: regional, day: ymd(tomorrow), kind: 'pit', mode: 'match', columns: pitCols, rows: pit2Rows })
await call(coach, 'POST', `/schedules/${pit2}/publish`)
await schedule(mentor, { eventId: regional, day: ymd(tomorrow), kind: 'scouting', mode: 'match', columns: scoutCols, rows: [0, 1, 2].map((i) => matchRow(41 + i * 8, 48 + i * 8, scoutCols, [s(10 + i), s(11 + i), s(12 + i), i === 1 ? undefined : s(13 + i), s(14 + i), undefined])) })

// Who is going: everyone on a schedule, and most of the rest. A few students stay home, so the
// student list in the planner is visibly shorter than the roster.
const onSchedules = new Set()
for (const sc of await call(coach, 'GET', `/schedules?eventId=${regional}`)) {
  for (const r of sc.rows) {
    for (const id of Object.values(r.assignments)) onSchedules.add(id)
    for (const a of Object.values(r.absences ?? {})) if (a.replacementId) onSchedules.add(a.replacementId)
  }
}
const frcFtc = roster.filter((p) => p.role === 'student' && p.active && p.programs.some((x) => x === 'FRC' || x === 'FTC')).map((p) => p.id)
const going = new Set([...onSchedules, ...frcFtc.filter((id) => !onSchedules.has(id)).slice(3)])
await call(mentor, 'PUT', `/events/${regional}/participants`, { participants: [...going] })

/* ---------- coming up ---------- */
const meetDay = dayFromNow(16)
const meet = await event('Demo League Meet', 'FTC', meetDay, meetDay, 'Host school gym', 'Bring the spare battery cart.')
await call(coach, 'PUT', `/events/${meet}/days/${ymd(meetDay)}`, { shirt: 'Black team shirt', arriveBy: '08:15', meetAt: 'School parking lot' })
const meetPit = await schedule(coach, { eventId: meet, day: ymd(meetDay), kind: 'pit', mode: 'match', columns: pitCols.slice(0, 3), rows: [1, 2, 3].map((i) => matchRow(i * 4 - 3, i * 4, pitCols.slice(0, 3), [s(2 + i), s(5 + i), s(8 + i)])) })
await call(coach, 'POST', `/schedules/${meetPit}/publish`)

const fairDay = dayFromNow(38)
const fair = await event('Demo STEM Fair', 'FLL', fairDay, fairDay, 'City library', 'Outreach. Bring the demo robot and the banner.')
await schedule(mentor, {
  eventId: fair,
  day: ymd(fairDay),
  kind: 'general',
  mode: 'time',
  title: 'Booth shifts',
  columns: boothCols,
  rows: [
    [10, 12],
    [12, 14],
    [14, 16],
  ].map(([from, to], i) => ({ id: randomUUID(), start: at(fairDay, from), end: at(fairDay, to), assignments: { [boothCols[0].id]: mentors[i % Math.max(mentors.length, 1)] ?? coach, [boothCols[1].id]: s(3 + i), ...(i === 2 ? {} : { [boothCols[2].id]: s(9 + i) }) } })),
})

/* ---------- already over: history and a finished day ---------- */
const pastDay = dayFromNow(-6)
const scrimmage = await event('Demo Scrimmage', 'FRC', pastDay, pastDay, 'Our shop', 'Practice day before the regional.')
await call(coach, 'PUT', `/events/${scrimmage}/days/${ymd(pastDay)}`, { shirt: 'Any team shirt', arriveBy: '09:00' })
const pastCols = pitCols.slice(0, 4)
const pastRows = [1, 2, 3].map((i) => matchRow(i * 5 - 4, i * 5, pastCols, [s(i), s(i + 4), s(i + 8), s(i + 12)]))
const pastPit = await schedule(coach, { eventId: scrimmage, day: ymd(pastDay), kind: 'pit', mode: 'match', columns: pastCols, rows: pastRows })
await call(coach, 'POST', `/schedules/${pastPit}/publish`)
await call(coach, 'POST', `/schedules/${pastPit}/attendance`, { rowId: pastRows[0].id, colId: pastCols[1].id, absent: true, replacementId: s(14) })
await call(coach, 'POST', `/schedules/${pastPit}/attendance`, { rowId: pastRows[2].id, colId: pastCols[0].id, absent: true })

console.log(`Demo data is in (${season.name}).`)
console.log(`  people added: ${added}   earlier demo events replaced: ${removed}`)
console.log(`  Demo Regional    ${going.size} people going;`)
console.log('                   today and tomorrow: pit and booth published, scouting has changes pending, event is at Q12')
console.log('  Demo League Meet in 16 days, Demo STEM Fair in 38 days, Demo Scrimmage 6 days ago (with no-shows)')
console.log('Reload the app to see it. Sign in as a student who is on a schedule to see "My day".')
