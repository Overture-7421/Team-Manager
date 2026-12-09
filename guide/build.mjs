/**
 * Builds the shareable guide for mentors and coaches:
 *
 *   npm run guide   ->  guide/Overture-Team-Manager-Guide.html
 *
 * The result is ONE self-contained HTML file (screenshots embedded) meant to
 * be sent to people. It is not part of the web app and is never served by it.
 *
 * How it works: start throwaway servers, fill them with demo data through the
 * API, take screenshots of the real UI in Chrome, then inline them into
 * guide/guide.template.html. Re-run it whenever the app changes so the guide
 * never shows screens that no longer exist. The wording lives in the template
 * and must agree with context/domain.md and context/permissions.md.
 */
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { root, startServers } from '../e2e/harness.mjs'

const dir = join(root, 'guide')
const shotsDir = join(dir, 'screenshots')
rmSync(shotsDir, { recursive: true, force: true })
mkdirSync(shotsDir, { recursive: true })

const { api, base, stop } = await startServers({ apiPort: 3102, webPort: 5175 })

async function call(as, method, path, body) {
  const res = await fetch(api + path, {
    method,
    headers: { ...(as ? { 'x-user-id': as } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`)
  return text ? JSON.parse(text) : null
}

try {
  /* ---------- demo data (fictional people) ---------- */
  const seeded = await call(null, 'GET', '/people')
  const coach = seeded.find((p) => p.role === 'coach').id
  const now = new Date().toISOString()
  const person = (firstName, lastName, role, programs, area, level) => ({
    id: randomUUID(),
    firstName,
    lastName,
    email: `${firstName}.${lastName}@example.org`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
    role,
    programs,
    area,
    level,
    active: true,
    createdAt: now,
  })
  // Rename the seeded coach, remove the other seeded people, add a believable roster.
  await call(coach, 'PUT', `/people/${coach}`, { ...person('Laura', 'Méndez', 'coach', ['FRC', 'FTC', 'FLL']), id: coach })
  for (const p of seeded) if (p.id !== coach) await call(coach, 'DELETE', `/people/${p.id}`)
  const mentors = [person('Diego', 'Torres', 'mentor', ['FRC'], 'mechanical'), person('Sofía', 'Ramírez', 'mentor', ['FTC', 'FLL'], 'software')]
  const students = [
    person('Ana', 'García', 'student', ['FRC'], 'software', 3),
    person('Luis', 'Hernández', 'student', ['FRC'], 'mechanical', 3),
    person('Mía', 'López', 'student', ['FRC'], 'mechanical', 2),
    person('Samuel', 'Cruz', 'student', ['FRC', 'FTC'], 'business', 3),
    person('Valeria', 'Ortiz', 'student', ['FRC'], 'software', 2),
    person('Emilio', 'Vega', 'student', ['FRC'], 'mechanical', 1),
    person('Regina', 'Flores', 'student', ['FTC'], 'marketing', 2),
    person('Mateo', 'Ríos', 'student', ['FTC'], 'software', 1),
    person('Camila', 'Soto', 'student', ['FRC', 'FLL'], 'marketing', 3),
    person('Andrés', 'Luna', 'student', ['FTC'], 'business', 1),
  ]
  for (const p of [...mentors, ...students]) await call(coach, 'PUT', `/people/${p.id}`, p)
  const s = students.map((p) => p.id)
  const diego = mentors[0].id

  const season = (await call(coach, 'GET', '/seasons'))[0]
  // Dates are relative to the day the guide is built: Live only exists on a day of the event,
  // so the regional has to be happening "today" for its board to be photographed.
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const dayFromNow = (n) => {
    const d = new Date()
    d.setDate(d.getDate() + n)
    return d
  }
  const today = ymd(dayFromNow(0))
  const tomorrow = ymd(dayFromNow(1))
  const fairDay = dayFromNow(40)
  const regional = randomUUID()
  const fair = randomUUID()
  await call(coach, 'PUT', `/events/${regional}`, { seasonId: season.id, name: 'FRC Regional', program: 'FRC', startDate: today, endDate: tomorrow, location: 'Convention Center' })
  await call(coach, 'PUT', `/events/${randomUUID()}`, { seasonId: season.id, name: 'FTC League Meet 2', program: 'FTC', startDate: ymd(dayFromNow(20)), endDate: ymd(dayFromNow(20)), location: 'Host school gym' })
  await call(coach, 'PUT', `/events/${fair}`, { seasonId: season.id, name: 'Community STEM Fair', program: 'FLL', startDate: ymd(fairDay), endDate: ymd(fairDay), location: 'City library', notes: 'Outreach. Bring the demo robot and the banner.' })

  const cols = (labels) => labels.map((label) => ({ id: randomUUID(), label }))
  const row = (matchFrom, matchTo, columns, people, extra = {}) => ({
    id: randomUUID(),
    matchFrom,
    matchTo,
    assignments: Object.fromEntries(columns.map((c, i) => [c.id, people[i]]).filter(([, p]) => p)),
    ...extra,
  })

  // Pit: complete, published, running, with one no-show covered by a replacement.
  const pit = randomUUID()
  const pitCols = cols(['Pit 1', 'Pit 2', 'Pit 3', 'Pit 4', 'Pit 5'])
  const pitRows = [
    row('Q1', 'Q4', pitCols, [diego, s[0], s[1], s[2], s[3]]),
    row('Q5', 'Q8', pitCols, [diego, s[4], s[5], s[6], s[7]], { label: 'after lunch' }),
    row('Q9', 'Q12', pitCols, [diego, s[0], s[1], s[2], s[3]]),
    row('Q13', 'Q16', pitCols, [diego, s[4], s[5], s[6], s[7]]),
  ]
  await call(coach, 'PUT', `/schedules/${pit}`, { eventId: regional, day: today, kind: 'pit', mode: 'match', columns: pitCols, rows: pitRows })
  await call(coach, 'POST', `/schedules/${pit}/publish`)
  await call(coach, 'POST', `/event-live/${regional}`, { currentMatch: 'Q6' }) // the whole event is at Q6: every match schedule follows
  await call(coach, 'POST', `/schedules/${pit}/attendance`, { rowId: pitRows[1].id, colId: pitCols[2].id, absent: true, replacementId: s[8] })

  // Scouting: a draft still being built. One clash with the pit schedule, one empty cell.
  const scouting = randomUUID()
  const scoutCols = cols(['Red 1', 'Red 2', 'Red 3', 'Blue 1', 'Blue 2', 'Blue 3'])
  await call(coach, 'PUT', `/schedules/${scouting}`, {
    eventId: regional,
    day: today,
    kind: 'scouting',
    mode: 'match',
    columns: scoutCols,
    rows: [
      row('Q1', 'Q4', scoutCols, [s[4], s[5], s[6], s[7], s[8], s[9]]),
      row('Q5', 'Q8', scoutCols, [s[0], s[1], s[2], s[3], s[8], s[9]]),
      row('Q9', 'Q12', scoutCols, [s[4], s[5], s[6], s[7], s[8], s[0]]), // Ana is also in the pit for Q9–Q12
      row('Q13', 'Q16', scoutCols, [s[0], s[1], s[2], s[3], s[8], undefined]),
    ],
  })

  // Outreach: a general schedule organised by time.
  const booth = randomUUID()
  const boothCols = cols(['Lead', 'Helper 1', 'Helper 2'])
  const at = (h, m = 0) => new Date(fairDay.getFullYear(), fairDay.getMonth(), fairDay.getDate(), h, m).toISOString()
  const todayAt = (h, m = 0) => new Date(new Date().setHours(h, m, 0, 0)).toISOString()
  await call(coach, 'PUT', `/schedules/${booth}`, {
    eventId: fair,
    day: ymd(fairDay),
    kind: 'general',
    mode: 'time',
    title: 'Booth shifts',
    columns: boothCols,
    rows: [
      { id: randomUUID(), start: at(10), end: at(12), label: 'setup + morning', assignments: { [boothCols[0].id]: mentors[1].id, [boothCols[1].id]: s[8], [boothCols[2].id]: s[6] } },
      { id: randomUUID(), start: at(12), end: at(14), assignments: { [boothCols[0].id]: s[3], [boothCols[1].id]: s[9], [boothCols[2].id]: s[7] } },
      { id: randomUUID(), start: at(14), end: at(16), label: 'pack up', assignments: { [boothCols[0].id]: mentors[1].id, [boothCols[1].id]: s[2], [boothCols[2].id]: s[5] } },
    ],
  })
  await call(coach, 'POST', `/schedules/${booth}/publish`)

  // The regional's other days, so the guide shows schedules filed day by day.
  const satPit = randomUUID()
  await call(coach, 'PUT', `/schedules/${satPit}`, {
    eventId: regional,
    day: tomorrow,
    kind: 'pit',
    mode: 'match',
    columns: pitCols,
    rows: [row('Q41', 'Q48', pitCols, [diego, s[0], s[1], s[2], s[3]]), row('Q49', 'Q56', pitCols, [diego, s[4], s[5], s[6], s[7]])],
  })
  await call(coach, 'POST', `/schedules/${satPit}/publish`)
  const loadIn = randomUUID()
  const loadCols = cols(['Lead', 'Helper 1'])
  await call(coach, 'PUT', `/schedules/${loadIn}`, {
    eventId: regional,
    day: today,
    kind: 'general',
    mode: 'time',
    title: 'Booth and banners',
    columns: loadCols,
    rows: [
      { id: randomUUID(), start: todayAt(0), end: todayAt(12), assignments: { [loadCols[0].id]: mentors[1].id, [loadCols[1].id]: s[9] } },
      { id: randomUUID(), start: todayAt(12), end: todayAt(23, 59), assignments: { [loadCols[0].id]: mentors[1].id, [loadCols[1].id]: s[8] } },
    ],
  })

  // Day info for Game Day: what to wear, when and where to meet, what to bring.
  await call(coach, 'PUT', `/events/${regional}/days/${today}`, { shirt: 'Black team shirt', arriveBy: '07:30', meetAt: 'Hotel lobby', bring: 'Safety glasses, water bottle, lunch money', notes: 'Bus leaves the venue at 6:00 PM sharp.' })
  await call(coach, 'PUT', `/events/${regional}/days/${tomorrow}`, { shirt: 'Blue polo', arriveBy: '07:00', meetAt: 'Hotel lobby', bring: 'Safety glasses, water bottle' })

  /* ---------- screenshots of the real UI ---------- */
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const WIDTH = 1440
  const context = await browser.newContext({ viewport: { width: WIDTH, height: 900 } })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)

  /**
   * The app scrolls inside <main>, not the page, so a "full page" capture would
   * cut long screens off. Instead the window is resized to fit the content.
   */
  const shot = async (name, { height } = {}) => {
    // Shrink first: <main> is at least as tall as the window, so measuring in a tall window overestimates.
    await page.setViewportSize({ width: WIDTH, height: 300 })
    const fit = height ?? (await page.evaluate(() => (document.querySelector('main')?.scrollHeight ?? 800) + 2))
    await page.setViewportSize({ width: WIDTH, height: Math.max(560, Math.min(fit, 2400)) })
    await page.waitForTimeout(250) // let layout, fonts and transitions settle
    await page.screenshot({ path: join(shotsDir, `${name}.png`) })
    console.log(`  shot ${name}`)
  }
  const go = async (path, heading) => {
    await page.goto(base + path)
    await page.getByRole('heading', { name: heading }).first().waitFor()
  }
  const signInAs = async (name) => {
    await page.goto(base)
    await page.getByRole('button', { name: new RegExp(name) }).click()
    await page.getByRole('button', { name: 'Sign out' }).waitFor()
  }
  const signOut = async () => {
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.getByText('Sign in as').waitFor()
  }

  await page.goto(base)
  await page.evaluate(() => localStorage.setItem('overture.tm.theme', 'light'))
  await signInAs('Laura Méndez')

  await go('/roster', 'Roster')
  await shot('roster')
  await go('/seasons', 'Seasons')
  await shot('seasons')
  await go('/events', 'Events')
  await shot('events')

  await go(`/schedule/${regional}/${scouting}`, 'Scouting schedule')
  await shot('plan-building')
  await go(`/schedule/${regional}/${pit}`, 'Pit schedule')
  await shot('plan-published')

  await go(`/schedule/${regional}?view=plan`, 'FRC Regional')
  await shot('schedule-page')
  await page.getByRole('button', { name: 'FRC Regional' }).click()
  await page.locator('[data-event-switcher]').waitFor()
  await shot('switcher', { height: 620 })
  await page.keyboard.press('Escape')
  await go(`/schedule/${regional}?view=live`, 'FRC Regional')
  await page.locator('[data-state="now"]').first().waitFor()
  await shot('live')

  await go(`/schedule/${regional}/${pit}`, 'Pit schedule')
  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Full screen' }).click()
  await page.getByRole('button', { name: 'Display view' }).click()
  await page.getByRole('button', { name: 'Edit' }).waitFor()
  await shot('display', { height: 560 })
  await page.getByRole('button', { name: 'Exit full screen' }).click()

  await go(`/schedule/${fair}/${booth}`, 'Booth shifts')
  await shot('general')
  await go(`/schedule/${regional}/history`, 'FRC Regional')
  await page.locator('[data-history]').waitFor()
  await shot('history')
  await go(`/game-day/${regional}`, 'FRC Regional')
  await page.locator('[data-day-info]').getByText('Black team shirt').waitFor()
  await shot('gameday')

  await page.evaluate(() => localStorage.setItem('overture.tm.theme', 'dark'))
  await go(`/schedule/${regional}?view=live`, 'FRC Regional')
  await page.locator('[data-state="now"]').first().waitFor()
  await shot('dark')
  await page.evaluate(() => localStorage.setItem('overture.tm.theme', 'light'))
  await page.reload()

  await signOut()
  await signInAs('Ana García')
  await go(`/schedule/${regional}/${pit}`, 'Pit schedule')
  await shot('student')
  await go(`/game-day/${regional}`, 'FRC Regional')
  await page.locator('[data-my-day]').waitFor()
  await shot('student-gameday')

  await browser.close()

  /* ---------- assemble the single file ---------- */
  const template = readFileSync(join(dir, 'guide.template.html'), 'utf8')
  const missing = []
  const html = template
    .replace(/\{\{img:([\w-]+)\}\}/g, (_, name) => {
      try {
        return `data:image/png;base64,${readFileSync(join(shotsDir, `${name}.png`)).toString('base64')}`
      } catch {
        missing.push(name)
        return ''
      }
    })
    .replace('{{generated}}', new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }))
  if (missing.length) throw new Error(`Template references screenshots that were not taken: ${missing.join(', ')}`)
  const out = join(dir, 'Overture-Team-Manager-Guide.html')
  writeFileSync(out, html)
  console.log(`\nwrote ${out} (${(html.length / 1024 / 1024).toFixed(1)} MB)`)
} finally {
  stop()
}
