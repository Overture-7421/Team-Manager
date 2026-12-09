/**
 * End-to-end test of the scheduler, driving the real UI in Chrome.
 *
 *   npm run e2e                 headless
 *   npm run e2e -- --headed     watch it run
 *
 * It starts its own API (temporary database) and its own Vite dev server on
 * separate ports, so it never touches your dev data or running dev servers.
 * Screenshots land in e2e/screenshots/ (git-ignored).
 */
import { randomUUID } from 'node:crypto'
import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { root, startServers } from './harness.mjs'

const headed = process.argv.includes('--headed')
const shots = join(root, 'e2e', 'screenshots')
rmSync(shots, { recursive: true, force: true })
mkdirSync(shots, { recursive: true })

let BASE
const dayFromNow = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  const pad = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const TODAY = dayFromNow(0)
const TOMORROW = dayFromNow(1)
let stopAll = () => {}

/* ---------- tiny test harness ---------- */

const results = []
let page
async function step(name, fn) {
  try {
    await fn()
    results.push({ name, ok: true })
    console.log(`ok   ${name}`)
  } catch (err) {
    results.push({ name, ok: false })
    console.log(`FAIL ${name}\n     ${String(err.message ?? err).split('\n').join('\n     ')}`)
    await page?.screenshot({ path: join(shots, `FAIL-${results.length}.png`), fullPage: true }).catch(() => {})
    throw err
  }
}
function expect(cond, message) {
  if (!cond) throw new Error(message)
}
const shot = (name) => page.screenshot({ path: join(shots, `${name}.png`), fullPage: true })

/* ---------- page helpers ---------- */

const cell = (row, col) => page.locator('[data-sheet] table tbody tr').nth(row).locator('td').nth(col)
const panelChip = (name) => page.locator('aside span[draggable="true"]', { hasText: name })
const pitPanel = () => page.locator('[data-schedule="Pit schedule"]')
const scoutPanel = () => page.locator('[data-schedule="Scouting schedule"]')
const scheduleTabs = () => page.getByRole('tablist', { name: 'Schedules' }).getByRole('tab')
const dayButton = (n) => page.getByRole('group', { name: 'Day' }).getByRole('button').nth(n)
const newSchedule = () => page.getByRole('button', { name: 'New schedule' }).first() // an empty day offers it twice
// Secondary actions (Full screen, Unpublish, Delete) are in the sheet's "More" menu; the status is on the tab.
const more = async (name) => {
  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name }).click()
}
const published = () => page.getByRole('tablist', { name: 'Schedules' }).getByRole('tab', { selected: true }).getByText('Published', { exact: true }).waitFor()
// The sheet's side panel has two tabs: Students (to drag from) and Checks (what to look at before publishing).
const sideTab = async (name) => {
  const tab = page.getByRole('tablist', { name: 'Side panel' }).getByRole('tab', { name: new RegExp(`^${name}`) })
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click()
}
// The student list keeps its filters folded behind one summary line; open it to change them.
const openFilters = async () => {
  const toggle = page.locator('[data-filters]')
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
}
const saved = () => page.getByRole('status').filter({ hasText: /^Saved$/ }).first().waitFor({ timeout: 10_000 })
const toastWith = (text) => page.locator('[aria-live="polite"]').getByText(text).first().waitFor({ timeout: 10_000 })
async function signInAs(name) {
  await page.getByRole('button', { name: new RegExp(name) }).click()
  await page.getByRole('button', { name: 'Sign out' }).waitFor()
}
async function signOut() {
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByText('Sign in as').waitFor()
}
async function pick(row, col, personName) {
  await cell(row, col).getByRole('button', { name: 'Assign someone' }).click()
  await cell(row, col).locator('select').selectOption({ label: personName })
}

/* ---------- the test ---------- */

async function run() {
  const servers = await startServers({ apiPort: 3101, webPort: 5174 }) // throwaway API + web, see harness.mjs
  BASE = servers.base
  stopAll = servers.stop

  const browser = await chromium.launch({ channel: 'chrome', headless: !headed, slowMo: headed ? 150 : 0 })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const problems = []
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  // Console errors, plus failed requests with their URL (the console line for those does not include it).
  page.on('console', (m) => m.type() === 'error' && problems.push(`console error: ${m.text()}`))
  page.on('response', (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()} ${r.request().method()} ${r.url()}`))
  page.on('dialog', (d) => d.accept())

  let pitUrl
  let past

  await step('coach signs in and lands on Game Day; core is listed below the modules', async () => {
    await page.goto(BASE)
    await signInAs('Head Coach')
    await page.getByRole('heading', { name: 'Game Day' }).waitFor() // no events yet, so the module says so
    const nav = await page.locator('nav a').evaluateAll((els) => els.map((e) => e.textContent.trim()).join(' > '))
    expect(nav === 'Game Day > Schedule > Roster > Events > Seasons', `sidebar order was "${nav}"`)
    await page.getByRole('link', { name: 'Roster', exact: true }).click()
    await page.getByRole('heading', { name: 'Roster' }).waitFor()
  })

  await step('coach creates an event on the core Events page', async () => {
    await page.getByRole('link', { name: 'Events' }).click()
    await page.getByRole('button', { name: 'New event' }).click()
    await page.getByLabel('Event name').fill('E2E Regional')
    await page.getByLabel('First day').fill(TODAY)
    await page.getByLabel('Last day').fill(TOMORROW)
    await page.getByRole('button', { name: 'Create event' }).click()
    await page.getByText('E2E Regional').waitFor()
    await shot('01-events')
  })

  await step('create a pit schedule (by match) with default positions', async () => {
    await page.getByRole('link', { name: 'Schedule' }).click()
    // Schedule opens straight on today's event: no list of events to click through. Nothing is published yet, so it is in Plan.
    await page.getByRole('heading', { name: 'E2E Regional' }).waitFor()
    await page.getByText(/^No schedules for /).waitFor()
    expect((await page.getByRole('tab', { name: 'Plan' }).getAttribute('aria-selected')) === 'true', 'an event with nothing published did not open in Plan')
    await newSchedule().click()
    await page.getByRole('button', { name: 'Create draft' }).click()
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    pitUrl = page.url()
    const headers = await page.locator('[data-sheet] table thead th input').evaluateAll((els) => els.map((e) => e.value))
    expect(headers.join('|') === 'Pit 1|Pit 2|Pit 3|Pit 4|Pit 5', `default positions were ${headers.join('|')}`)
  })

  await step('add matches: rows auto-number Q1, Q2', async () => {
    await page.getByRole('button', { name: 'Add match' }).click()
    await page.getByRole('button', { name: 'Add match' }).click()
    const from = await page.getByLabel('From match').evaluateAll((els) => els.map((e) => e.value))
    expect(from.join(',') === 'Q1,Q2', `rows were ${from.join(',')}`)
  })

  await step('roster panel lists students only until mentors & coaches are shown', async () => {
    await panelChip('Ana Student').waitFor()
    const groups = () => page.locator('[data-people-panel] [data-group]').evaluateAll((els) => els.map((e) => `${e.dataset.group}: ${e.querySelectorAll('li').length}`).join(' | '))
    // FRC and FTC students are listed together by default; FLL is a separate group until it is switched on.
    expect((await groups()) === 'Not on this schedule yet: 3', `an empty sheet grouped the students as "${await groups()}"`)
    expect((await panelChip('Mia Student').count()) === 0, 'an FLL student is listed by default on an FRC event')
    expect((await page.getByLabel('Show mentors & coaches').count()) === 0, 'the filters are open before anyone asked for them')
    const summary = (await page.locator('[data-filters]').innerText()).replace(/\s+/g, ' ')
    expect(/Showing FRC, FTC · students/.test(summary), `the filter summary was "${summary}"`)
    await openFilters()
    const programs = page.getByRole('group', { name: 'Programs' })
    const on = await programs.getByRole('button').evaluateAll((els) => els.filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.textContent).join(','))
    expect(on === 'FRC,FTC', `programs switched on by default were "${on}"`)
    await programs.getByRole('button', { name: 'FLL' }).click() // several programs can be on at once
    expect((await groups()) === 'Not on this schedule yet: 4', `with FLL on the students were grouped as "${await groups()}"`)
    expect((await panelChip('FRC Mentor').count()) === 0, 'a mentor is listed by default')
    expect((await panelChip('Head Coach').count()) === 0, 'the coach is listed by default')
    await page.getByLabel('Show mentors & coaches').check()
    await panelChip('FRC Mentor').waitFor()
    await panelChip('Head Coach').waitFor()
    await page.getByLabel('Show mentors & coaches').uncheck()
    expect((await panelChip('FRC Mentor').count()) === 0, 'mentor still listed after unticking')
  })

  await step('drag a name from the panel into a cell; it autosaves', async () => {
    await panelChip('Ana Student').dragTo(cell(0, 0))
    await cell(0, 0).getByText('Ana Student').waitFor()
    const grouped = await page.locator('[data-people-panel] [data-group]').evaluateAll((els) => els.map((e) => `${e.dataset.group}: ${e.querySelectorAll('li').length}`).join(' | '))
    expect(grouped === 'Not on this schedule yet: 3 | Already on: 1', `after one assignment the students were grouped as "${grouped}"`)
    await saved()
  })

  await step('a position can ask for an area and a level; someone who does not fit cannot be put there', async () => {
    const asks = page.locator('[data-sheet] thead [data-requires]').first() // under "Pit 1", where Ana (Software, level 3) is
    const line = async () => (await asks.locator('button[aria-expanded]').innerText()).trim()
    expect((await line()) === 'Anyone', `a new position asked for "${await line()}"`)
    await asks.locator('button[aria-expanded]').click()
    await page.getByRole('group', { name: 'Areas for Pit 1' }).getByRole('button', { name: 'Mechanical', exact: true }).click()
    await asks.locator('button[aria-expanded]', { hasText: 'Mechanical' }).waitFor()
    // Ana was placed before Pit 1 asked for anything, so she stays, is pointed out, and publishing waits.
    await cell(0, 0).getByText('Ana Student').waitFor()
    await sideTab('Checks')
    await page.locator('[data-misfits]').getByText(/Ana Student is in Software\. Q1 · Pit 1 asks for Mechanical\./).waitFor()
    // Nobody new can be put there unless they fit: not by dragging, not by clicking.
    await sideTab('Students')
    await panelChip('Sam Student').dragTo(cell(1, 0)) // Business
    await toastWith('Sam Student is in Business, and Pit 1 asks for Mechanical.')
    expect((await cell(1, 0).getByText('Sam Student').count()) === 0, 'a student who does not fit was placed by dragging')
    await cell(1, 0).getByRole('button', { name: 'Assign someone' }).click()
    const blocked = await cell(1, 0).locator('select option:disabled').allInnerTexts()
    expect(blocked.join('|') === 'Ana Student (does not fit)|Mia Student (does not fit)|Sam Student (does not fit)', `the pick-list blocked "${blocked.join('|')}"`)
    await page.keyboard.press('Escape')
    await panelChip('Sam Student').click()
    expect((await cell(1, 0).getByText('Sam Student').count()) === 0, 'a student who does not fit was placed by clicking')
    await panelChip('Luis Student').click() // Mechanical: fits
    await cell(1, 0).getByText('Luis Student').waitFor()
    await saved()
    // The server refuses it too, whatever the screen does. (That refusal is expected, so it is not a problem for the last step.)
    const expectedSoFar = problems.length
    const refusedByServer = await page.evaluate(async (url) => {
      const id = url.split('/').pop().split('?')[0]
      const me = (await (await fetch('/api/people')).json()).find((p) => p.role === 'coach').id
      const headers = { 'x-user-id': me, 'content-type': 'application/json' }
      const s = (await (await fetch('/api/schedules', { headers })).json()).find((x) => x.id === id)
      const sam = (await (await fetch('/api/people', { headers })).json()).find((p) => p.firstName === 'Sam').id
      const rows = s.rows.map((r, i) => (i === 1 ? { ...r, assignments: { ...r.assignments, [s.columns[0].id]: sam } } : r))
      const res = await fetch(`/api/schedules/${id}`, { method: 'PUT', headers, body: JSON.stringify({ ...s, rows }) })
      return `${res.status} ${(await res.json()).error ?? ''}`
    }, page.url())
    expect(/^400 .*Sam Student is in Business, and Pit 1 asks for Mechanical/.test(refusedByServer), `the server answered "${refusedByServer}"`)
    await page.waitForTimeout(300)
    problems.length = expectedSoFar
    await cell(1, 0).locator('span[draggable="true"]').hover()
    await cell(1, 0).getByRole('button', { name: 'Remove Luis Student' }).click()
    await saved()
    await sideTab('Checks')
    // Software, level 3 only: now she fits, and the check goes away.
    // Several of each can be on: Software or Mechanical, level 2 or 3. Ana (Software, 3) fits now, and the check goes away.
    await page.getByRole('group', { name: 'Areas for Pit 1' }).getByRole('button', { name: 'Software', exact: true }).click()
    await page.getByRole('group', { name: 'Levels for Pit 1' }).getByRole('button', { name: 'Level 2', exact: true }).click()
    await page.getByRole('group', { name: 'Levels for Pit 1' }).getByRole('button', { name: 'Level 3', exact: true }).click()
    await asks.locator('button[aria-expanded]', { hasText: 'Software, Mechanical · Level 2+' }).waitFor()
    await page.locator('[data-misfits]').waitFor({ state: 'detached' })
    await page.getByRole('group', { name: 'Areas for Pit 1' }).getByRole('button', { name: 'Mechanical', exact: true }).click()
    await page.getByRole('group', { name: 'Levels for Pit 1' }).getByRole('button', { name: 'Level 2', exact: true }).click()
    await asks.locator('button[aria-expanded]', { hasText: 'Software · Level 3' }).waitFor()
    await page.locator('[data-misfits]').waitFor({ state: 'detached' })
    await saved()
    // Clicking a cell of that position says what it asks for, and fades the names that do not fit.
    await sideTab('Students')
    await cell(0, 0).locator('span[draggable="true"]').click()
    await page.keyboard.press('Escape')
    await page.locator('[data-pick-asks]').getByText('Asks for Software · Level 3').waitFor()
    await page.locator('[data-pick-asks]').getByText("can't be placed there").waitFor()
    const faded = await page.locator('[data-people-panel] li[data-misfit]').evaluateAll((els) => els.map((e) => e.textContent.replace(/\d+$/, '').trim()).sort().join(','))
    expect(faded === 'Luis Student,Sam Student', `the names marked as not fitting were "${faded}"`)
    // It survives a reload, and can be taken off again.
    await page.reload()
    await page.locator('[data-sheet] thead [data-requires]').first().getByRole('button', { name: 'Software · Level 3' }).click()
    await page.getByRole('group', { name: 'Areas for Pit 1' }).getByRole('button', { name: 'Software', exact: true }).click()
    await page.getByRole('group', { name: 'Levels for Pit 1' }).getByRole('button', { name: 'Level 3', exact: true }).click()
    await page.locator('[data-sheet] thead [data-requires]').first().getByRole('button', { name: 'Anyone' }).click()
    await saved()
  })

  await step('drag between cells swaps the two people', async () => {
    await panelChip('Luis Student').dragTo(cell(0, 1))
    await cell(0, 1).getByText('Luis Student').waitFor()
    await cell(0, 0).locator('span[draggable="true"]').dragTo(cell(0, 1))
    await cell(0, 0).getByText('Luis Student').waitFor()
    await cell(0, 1).getByText('Ana Student').waitFor()
    await saved()
  })

  await step('same person twice in a row is flagged', async () => {
    await panelChip('Ana Student').dragTo(cell(0, 2))
    // Checks are a tab of the side panel: the count shows on the tab, and the sheet stays at the top of the page.
    const checksTab = page.getByRole('tablist', { name: 'Side panel' }).getByRole('tab', { name: /^Checks/ })
    expect(/Checks\s*1/.test(await checksTab.innerText()), `the Checks tab did not show the count: "${await checksTab.innerText()}"`)
    expect((await page.locator('[data-checks]').count()) === 0, 'checks are shown while the Students tab is selected')
    await sideTab('Checks')
    await page.getByText('1 row has the same person in two positions.').waitFor()
    expect((await page.locator('[data-sheet] table').evaluate((el) => el.getBoundingClientRect().top)) < 260, 'the checks pushed the sheet down the page')
    expect((await panelChip('Ana Student').count()) === 0, 'the student list is shown while the Checks tab is selected')
    await cell(0, 2).getByRole('button', { name: 'Remove Ana Student' }).click({ force: true })
    await page.getByText('1 row has the same person in two positions.').waitFor({ state: 'detached' })
  })

  await step('publish is blocked while the schedule is incomplete', async () => {
    const publish = page.getByRole('button', { name: 'Publish' })
    expect(await publish.isDisabled(), 'Publish is enabled on an incomplete schedule')
    const title = await publish.getAttribute('title')
    expect(/Can't publish yet: \d+ empty cells/.test(title ?? ''), `publish reason was "${title}"`)
    await page.getByText(/It can be published once it is complete/).waitFor()
  })

  await step('remove unused positions; click a cell to pick from a grouped list', async () => {
    for (const label of ['Pit 3', 'Pit 4', 'Pit 5']) {
      await page.getByRole('button', { name: `Remove ${label}`, exact: true }).click()
    }
    expect((await page.locator('[data-sheet] table thead th input').count()) === 2, 'expected 2 positions left')
    await cell(1, 0).getByRole('button', { name: 'Assign someone' }).click()
    const groups = await cell(1, 0).locator('select optgroup').evaluateAll((els) => els.map((e) => e.label))
    expect(groups.join('|') === 'Students|Mentors & coaches', `picker groups were ${groups.join('|')}`)
    await cell(1, 0).locator('select').selectOption({ label: 'Mia Student' })
    // The other way to place someone: click a cell, then click a name in the list.
    await page.keyboard.press('Escape')
    await sideTab('Students')
    await cell(1, 1).getByRole('button', { name: 'Assign someone' }).click()
    await page.locator('[data-pick-hint]').getByText('Q2 · Pit 2').waitFor()
    expect((await cell(1, 1).getAttribute('data-targeted')) === 'true', 'the clicked cell is not marked as the target')
    await panelChip('Sam Student').click()
    await cell(1, 1).getByText('Sam Student').waitFor()
    expect((await page.locator('[data-pick-hint]').count()) === 0, 'with no empty cell left, a name is still waiting for a click')
  })

  await step('a match row can be a range, and it survives a reload', async () => {
    await page.getByLabel('To match (optional)').nth(1).fill('Q6')
    await saved()
    await page.reload()
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    expect((await page.getByLabel('To match (optional)').nth(1).inputValue()) === 'Q6', 'range end was not saved')
    await cell(0, 1).getByText('Ana Student').waitFor()
    await shot('02-pit-editor')
  })

  await step('coach publishes the complete schedule; a toast confirms', async () => {
    const publish = page.getByRole('button', { name: 'Publish' })
    expect(!(await publish.isDisabled()), 'Publish is still disabled on a complete schedule')
    await publish.click()
    await toastWith('Schedule published')
    await published()
    expect((await page.getByRole('button', { name: 'Publish', exact: true }).count()) === 0, 'a published sheet still shows a Publish button')
  })

  await step('a sheet prints as a clean page: no app around it, full names', async () => {
    await page.getByRole('button', { name: 'More' }).click()
    await page.getByRole('menuitem', { name: 'Print or save as PDF' }).waitFor()
    await page.keyboard.press('Escape')
    expect(!(await page.locator('[data-print-sheet]').isVisible()), 'the print sheet shows on screen')
    await page.emulateMedia({ media: 'print' })
    const sheet = page.locator('[data-print-sheet]')
    await sheet.waitFor()
    const text = (await sheet.innerText()).replace(/\s+/g, ' ')
    expect(/E2E Regional · Pit schedule/.test(text) && /Match Pit 1 Pit 2 Q1 Luis Student Ana Student Q2–Q6 Mia Student Sam Student/.test(text), `printed sheet was "${text}"`)
    expect(!/Draft/.test(text), 'a published schedule printed as a draft')
    for (const [what, locator] of [
      ['the sidebar', page.getByRole('link', { name: 'Roster', exact: true })],
      ['the event switcher', page.getByRole('button', { name: 'E2E Regional' })],
      ['the schedule tabs', page.getByRole('tablist', { name: 'Schedules' })],
      ['the More menu', page.getByRole('button', { name: 'More' })],
      ['the side panel', page.locator('[data-side-panel]')],
      ['the editing grid', page.getByRole('button', { name: 'Add match' })],
    ]) expect(!(await locator.isVisible()), `${what} would be printed`)
    await shot('02b-print')
    await page.emulateMedia({ media: 'screen' })
    await page.getByRole('button', { name: 'More' }).waitFor()
  })

  await step('a scouting schedule that overlaps flags the clash, with a link back', async () => {
    await newSchedule().click()
    await page.getByLabel('Kind', { exact: true }).selectOption({ label: 'Scouting schedule' })
    await page.getByRole('button', { name: 'Create draft' }).click()
    await page.getByRole('heading', { name: 'Scouting schedule' }).waitFor()
    await page.getByRole('button', { name: 'Add match' }).click()
    await page.getByLabel('From match').first().fill('Q4') // inside the pit row Q2–Q6, where Mia is in Pit 1
    await openFilters()
    await page.getByRole('group', { name: 'Programs' }).getByRole('button', { name: 'FLL' }).click() // Mia is in FLL
    await panelChip('Mia Student').dragTo(cell(0, 0))
    await sideTab('Checks')
    await page.getByText('1 clash with other schedules of this event').waitFor()
    const line = await page.locator('details li').first().innerText()
    expect(/Mia Student: Q4 here, and Pit schedule Q2–Q6 \(Pit 1\)/.test(line.replace(/\s+/g, ' ')), `clash line was "${line}"`)
    const cls = await cell(0, 0).getAttribute('class')
    expect(cls.includes('bg-danger-soft'), 'clashing cell is not highlighted')
    await sideTab('Students')
    await panelChip('Ana Student').dragTo(cell(0, 1)) // Ana is only in pit Q1: no clash
    await sideTab('Checks')
    await page.getByText('1 clash with other schedules of this event').waitFor()
    await saved()
    await shot('03-scouting-clash')
    await page.locator('details').getByRole('link', { name: 'Pit schedule' }).click()
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    await sideTab('Checks')
    await page.getByText('1 clash with other schedules of this event').waitFor() // seen from the pit side too
  })

  await step('general schedule kind defaults to time-based rows', async () => {
    await newSchedule().click()
    await page.getByLabel('Kind', { exact: true }).selectOption({ label: 'General schedule' })
    expect((await page.getByLabel('Rows are').inputValue()) === 'time', 'general kind did not switch rows to time')
    await page.getByLabel('Title (optional)').fill('Outreach booth')
    await page.getByRole('button', { name: 'Create draft' }).click()
    await page.getByRole('heading', { name: 'Outreach booth' }).waitFor()
    await page.getByRole('button', { name: 'Add time block' }).click()
    await page.getByRole('button', { name: 'Add time block' }).click()
    const times = await page.locator('[data-sheet] table tbody input[type="time"]').evaluateAll((els) => els.map((e) => e.value))
    expect(times.join(',') === '08:00,09:00,09:00,10:00', `time rows were ${times.join(',')}`)
    expect((await page.locator('[data-sheet] table tbody select').count()) === 0, 'time rows still have their own day picker: the day belongs to the schedule now')
    // A by-time schedule can't be compared with the by-match pit and scouting ones, and the page says so.
    await sideTab('Checks')
    const note = (await page.getByText(/Not cross-checked against/).innerText()).replace(/\s+/g, ' ')
    expect(/Not cross-checked against Pit schedule, Scouting schedule: they are organised by match and this schedule is by time/.test(note), `cross-check note was "${note}"`)
    await saved()
    await shot('04-general-time')
  })

  await step('a day holds one pit and one scouting schedule; another pit goes on another day', async () => {
    await newSchedule().click()
    // Today already has a pit and a scouting schedule: both are greyed out and General is offered instead.
    const kind = page.getByLabel('Kind', { exact: true })
    const greyed = () => kind.locator('option:disabled').evaluateAll((els) => els.map((e) => e.value).join(','))
    expect((await kind.inputValue()) === 'general' && (await greyed()) === 'pit,scouting', `on a full day the form offered "${await kind.inputValue()}" with "${await greyed()}" greyed out`)
    await page.getByText('This day already has a pit schedule and a scouting schedule').waitFor()
    await page.locator('#schedule-form').getByLabel('Day', { exact: true }).selectOption(TOMORROW)
    expect((await greyed()) === '', `tomorrow is empty but "${await greyed()}" is greyed out`)
    await kind.selectOption({ label: 'Pit schedule' })
    await page.getByLabel('Title (optional)').fill('Day 2 pit')
    await page.getByRole('button', { name: 'Create draft' }).click()
    await page.getByRole('heading', { name: 'Day 2 pit' }).waitFor()

    // "14" and "Q14" are the same match: a bare number becomes Q14 on leaving the box.
    await page.getByRole('button', { name: 'Add match' }).click()
    await page.getByLabel('From match').first().fill('14')
    await page.getByLabel('From match').first().blur()
    expect((await page.getByLabel('From match').first().inputValue()) === 'Q14', `a bare 14 was kept as "${await page.getByLabel('From match').first().inputValue()}"`)
    await saved()

    // The server enforces the same rule.
    const eventId = pitUrl.split('/').at(-2)
    const coachId = (await (await fetch(`${servers.api}/people`)).json()).find((p) => p.role === 'coach').id
    const res = await fetch(`${servers.api}/schedules/${randomUUID()}`, {
      method: 'PUT',
      headers: { 'x-user-id': coachId, 'content-type': 'application/json' },
      body: JSON.stringify({ eventId, day: TODAY, kind: 'pit', mode: 'match', columns: [], rows: [] }),
    })
    expect(res.status === 409, `a second pit schedule on the same day returned ${res.status}`)

    // A day's schedules are tabs, side by side; the Live board shows today only.
    await dayButton(0).click()
    await scheduleTabs().filter({ hasText: 'Pit schedule' }).waitFor()
    expect((await scheduleTabs().count()) === 3, `today should have 3 schedule tabs, has ${await scheduleTabs().count()}`)
    await scheduleTabs().filter({ hasText: 'Scouting schedule' }).click() // one click from pit to scouting, nothing to go back from
    await page.getByRole('heading', { name: 'Scouting schedule' }).waitFor()
    await dayButton(1).click()
    await page.getByRole('heading', { name: 'Day 2 pit' }).waitFor() // a day opens on its first sheet
    expect((await scheduleTabs().count()) === 1, 'tomorrow should have 1 schedule tab')
    await shot('04b-tabs-by-day')
    await page.getByRole('tab', { name: 'Live' }).click()
    await pitPanel().waitFor()
    await page.locator(`[data-board-day="${TODAY}"]`).waitFor()
    expect((await page.locator('[data-schedule]').count()) === 3 && (await page.locator('[data-schedule="Day 2 pit"]').count()) === 0, "today's board shows tomorrow's schedule")

    // Clean up so the rest of the run has one pit schedule.
    await page.getByRole('tab', { name: 'Plan' }).click()
    await dayButton(1).click()
    await page.getByRole('heading', { name: 'Day 2 pit' }).waitFor()
    await more('Delete')
    await page.getByText(/^No schedules for /).waitFor()
    expect((await scheduleTabs().count()) === 0, 'the deleted schedule still has a tab')
  })

  await step('an event can list who is going; its schedules then offer only those people', async () => {
    await page.goto(pitUrl)
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    await page.locator('[data-going-note]').getByText('No list of who is going yet.').waitFor()
    await page.getByRole('button', { name: 'Choose who is going' }).click()
    // For an FRC event the dialog starts from FRC and FTC together; FLL is a separate group.
    const listed = () => page.locator('[data-participant-list] label span:first-of-type').evaluateAll((els) => els.map((e) => e.textContent).join(', '))
    expect((await listed()) === 'Ana Student, Luis Student, Sam Student', `the dialog offered "${await listed()}"`)
    await page.getByRole('button', { name: 'Tick these 3' }).click()
    await page.getByRole('group', { name: 'Programs shown' }).getByRole('button', { name: 'FLL' }).click()
    expect((await listed()).includes('Mia Student'), 'FLL people cannot be added to the list')
    await page.locator('[data-going-count]', { hasText: '3 going' }).waitFor()
    await page.getByRole('button', { name: 'Save' }).click()
    await page.locator('[data-going-note]').getByText('3 going').waitFor()

    // The list of students follows it, whatever programs are switched on...
    await openFilters()
    await page.getByRole('group', { name: 'Programs' }).getByRole('button', { name: 'FLL' }).click()
    expect((await panelChip('Mia Student').count()) === 0, 'someone who is not going is offered in the student list')
    // ...so does the picker in a cell...
    await cell(0, 0).locator('span[draggable="true"]').click()
    const options = await cell(0, 0).locator('select option').evaluateAll((els) => els.map((e) => e.textContent).join(', '))
    expect(!options.includes('Mia Student') && options.includes('Sam Student'), `the cell picker offered "${options}"`)
    await page.keyboard.press('Escape')
    // ...but it can be switched off, and nobody is taken off a schedule: Checks points them out instead.
    await page.getByLabel('Include people who are not going').check()
    await panelChip('Mia Student').waitFor()
    await sideTab('Checks')
    await page.locator('[data-not-going]').getByText('Mia Student is on this schedule but not on the list of who is going to this event.').waitFor()

    // Mentors may edit the list; students may not. An empty list means everyone again.
    const eventId = pitUrl.split('/').at(-2)
    const people = await (await fetch(`${servers.api}/people`)).json()
    const idOf = (role) => people.find((p) => p.role === role).id
    const put = (as, participants) => fetch(`${servers.api}/events/${eventId}/participants`, { method: 'PUT', headers: { 'x-user-id': as, 'content-type': 'application/json' }, body: JSON.stringify({ participants }) })
    expect((await put(idOf('student'), [])).status === 403, 'a student could change who is going')
    const cleared = await put(idOf('mentor'), [])
    expect(cleared.ok && (await cleared.json()).participants === undefined, 'a mentor could not clear the list')
    await page.reload()
    await page.locator('[data-going-note]').getByText('No list of who is going yet.').waitFor()
  })

  await step('the builder (Plan) has no attendance controls; the Live board is a separate view of the event', async () => {
    await page.goto(pitUrl)
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    await cell(0, 1).hover()
    expect((await page.getByRole('button', { name: /No-show/ }).count()) === 0, 'Plan view still offers No-show')
    await page.getByRole('tab', { name: 'Live' }).click()
    await page.locator('[data-current-match]', { hasText: 'Not set' }).waitFor()
    expect(page.url().endsWith('?view=live'), `live board URL was ${page.url()}`)
    expect((await page.getByRole('tab', { name: 'Live' }).getAttribute('aria-selected')) === 'true', 'Live is not selected on the board')
    expect((await page.locator('[data-sheet] table').count()) === 0, 'Live board shows the editing grid')
    expect((await newSchedule().count()) === 0, 'Live board offers New schedule')
    // Every schedule of the event is on the board, side by side.
    for (const name of ['Pit schedule', 'Scouting schedule', 'Outreach booth']) await page.locator(`[data-schedule="${name}"]`).waitFor()
    await pitPanel().getByText('Nothing on now. Waiting for the current match.').waitFor()
    await page.locator('[data-schedule="Outreach booth"]').getByText('Follows the clock').waitFor()
  })

  await step('live: one current match drives every match schedule', async () => {
    await page.getByRole('button', { name: 'Start at Q1' }).click()
    await pitPanel().locator('[data-shift="Q1"][data-state="now"]').waitFor()
    await pitPanel().locator('[data-shift="Q2–Q6"][data-state="next"]').waitFor()
    // Scouting only has Q4: nothing on now there yet, and Q4 is what comes next.
    await scoutPanel().getByText('Nothing on now. No shift covers the current match.').waitFor()
    await scoutPanel().locator('[data-shift="Q4"][data-state="next"]').waitFor()
    await page.getByRole('button', { name: 'Next match: Q2 →' }).click()
    await pitPanel().locator('[data-shift="Q2–Q6"][data-state="now"]').waitFor()
    await pitPanel().getByText('This is the last shift.').waitFor()
    expect((await pitPanel().locator('[data-shift="Q1"][data-state="done"]').count()) === 1, 'Q1 is not marked done once the match moved on')
    // Jump straight to a match: both schedules follow.
    await page.getByLabel('Set current match').fill('Q4')
    await page.getByRole('button', { name: 'Set', exact: true }).click()
    await scoutPanel().locator('[data-shift="Q4"][data-state="now"]').waitFor()
    await pitPanel().locator('[data-shift="Q2–Q6"][data-state="now"]').waitFor()
    expect((await pitPanel().getByText('Draft', { exact: true }).count()) === 0, 'running the day unpublished the pit schedule')
  })

  await step('live: a shift picked by hand holds for that schedule until the match moves on', async () => {
    await pitPanel().getByText('Other shifts (1)').click()
    await pitPanel().locator('[data-shift="Q1"]').getByRole('button', { name: 'Mark on now' }).click()
    await pitPanel().locator('[data-shift="Q1"][data-state="now"]').waitFor()
    await pitPanel().getByText('Picked by hand').waitFor()
    await scoutPanel().locator('[data-shift="Q4"][data-state="now"]').waitFor() // the other schedule is untouched
    await page.getByRole('button', { name: 'Next match: Q5 →' }).click()
    await pitPanel().locator('[data-shift="Q2–Q6"][data-state="now"]').waitFor()
    await pitPanel().getByText('Follows the current match').waitFor()
    // Pick by hand again, then go back to automatic without changing the match.
    await pitPanel().getByText('Other shifts (1)').click()
    await pitPanel().locator('[data-shift="Q1"]').getByRole('button', { name: 'Mark on now' }).click()
    await pitPanel().getByRole('button', { name: 'Back to automatic' }).click()
    await pitPanel().locator('[data-shift="Q2–Q6"][data-state="now"]').waitFor()
    // Leave the event at Q1 for the steps that follow.
    await page.getByLabel('Set current match').fill('Q1')
    await page.getByRole('button', { name: 'Set', exact: true }).click()
    await pitPanel().locator('[data-shift="Q1"][data-state="now"]').waitFor()
  })

  await step('live: mark a no-show with a replacement; schedule stays published', async () => {
    const q1 = pitPanel().locator('[data-shift="Q1"]')
    await q1.getByRole('button', { name: 'Mark Ana Student as no-show, Q1' }).click()
    await q1.locator('span', { hasText: /^No-show$/ }).waitFor()
    await q1.getByLabel('Replacement for Ana Student, Q1').selectOption({ label: 'Sam Student' })
    await pitPanel().getByText('1 no-show', { exact: true }).waitFor()
    await page.reload()
    await pitPanel().locator('[data-shift="Q1"][data-state="now"]').waitFor() // the reload stays on the board
    const chosen = await page.getByLabel('Replacement for Ana Student, Q1').evaluate((el) => el.selectedOptions[0].textContent)
    expect(chosen === 'Sam Student', `replacement after reload was "${chosen}"`)
    expect((await pitPanel().getByText('Draft', { exact: true }).count()) === 0, 'marking a no-show unpublished the schedule')
    await shot('05-live-board')
    // Undo and redo, to prove clearing works.
    await q1.getByRole('button', { name: 'Undo no-show for Ana Student, Q1' }).click()
    await q1.getByRole('button', { name: 'Mark Ana Student as no-show, Q1' }).click()
    await q1.getByLabel('Replacement for Ana Student, Q1').selectOption({ label: 'Sam Student' })
    await pitPanel().getByText('1 no-show', { exact: true }).waitFor()
  })

  await step('plan shows what the board recorded: on now, up next, and the no-show', async () => {
    await pitPanel().getByRole('link', { name: 'Pit schedule' }).click()
    await published()
    await page.locator('[data-sheet] table tbody tr').nth(0).getByText('● On now').waitFor()
    await page.locator('[data-sheet] table tbody tr').nth(1).getByText('Up next').waitFor()
    const chipClass = await cell(0, 1).locator('span[draggable="true"]').getAttribute('class')
    expect(chipClass.includes('line-through'), 'absent name is not struck through in the plan')
    const text = (await cell(0, 1).innerText()).replace(/\s+/g, ' ')
    expect(/Ana Student.*↳ Sam Student/.test(text), `plan view of the no-show cell was "${text}"`)
    await shot('05b-plan-with-live-markers')
  })

  await step('full screen keeps the editor working; display view is read-only', async () => {
    await more('Full screen')
    await page.getByRole('button', { name: 'Display view' }).waitFor()
    await panelChip('Luis Student').waitFor() // roster panel is available in full screen
    await page.getByRole('button', { name: 'Add match' }).click()
    expect((await page.locator('[data-sheet] table tbody tr').count()) === 3, 'adding a row in full screen did not work')
    await saved()
    // Published always means complete: the new empty row is not published, even for a coach. Students keep the complete version.
    await toastWith('This schedule is no longer complete, so the change is not published')
    await page.getByRole('button', { name: 'Publish' }).waitFor()
    expect(await page.getByRole('button', { name: 'Publish' }).isDisabled(), 'Publish is enabled with an empty row')
    await page.locator('[data-sheet] table tbody tr').nth(2).hover()
    await page.locator('[data-sheet] table tbody tr').nth(2).getByRole('button', { name: 'Remove row' }).click()
    expect((await page.locator('[data-sheet] table tbody tr').count()) === 2, 'removing the row in full screen did not work')
    await saved()
    await page.getByRole('button', { name: 'Publish' }).click() // complete again: republish from full screen
    await toastWith('Schedule published')
    await page.getByRole('button', { name: 'Unpublish' }).waitFor()
    await shot('06-fullscreen-edit')
    await page.getByRole('button', { name: 'Display view' }).click()
    expect((await page.locator('.fixed.inset-0 aside').count()) === 0, 'roster panel still visible in display view')
    expect((await page.locator('[data-sheet] table input').count()) === 0, 'display view still has inputs')
    await page.locator('[data-sheet] table tbody tr').nth(0).getByText('● On now').waitFor() // the pit display shows what is on now
    await shot('07-fullscreen-display')
    await page.getByRole('button', { name: 'Exit full screen' }).click()
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
  })

  await step('on the day, Schedule opens straight on the board; the switch goes back to the sheet', async () => {
    await page.getByRole('link', { name: 'Schedule', exact: true }).click()
    await page.locator('[data-current-match]', { hasText: 'Q1' }).waitFor()
    expect((await page.getByRole('tab', { name: 'Live' }).getAttribute('aria-selected')) === 'true', 'an event with a schedule published for today did not open in Live')
    expect(!page.url().includes('view='), `the board should be the default, URL was ${page.url()}`)
    await page.getByRole('tab', { name: 'Plan' }).click()
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor() // straight onto the first sheet
    expect(page.url().includes('view=plan'), `page URL was ${page.url()}`)
    await page.locator('[data-sheet] table tbody tr').nth(0).getByText('● On now').waitFor()
    await shot('07b-schedule-plan')
  })

  await step('time schedules follow the clock', async () => {
    // Built through the API: an event whose only day is today, with a published by-time schedule that is on right now.
    const people = await (await fetch(`${servers.api}/people`)).json()
    const coachId = people.find((p) => p.role === 'coach').id
    const ana = people.find((p) => p.firstName === 'Ana').id
    const api = (path, init = {}) => fetch(`${servers.api}${path}`, { ...init, headers: { 'x-user-id': coachId, 'content-type': 'application/json' }, body: init.body && JSON.stringify(init.body) })
    const regional = (await (await api('/events')).json()).find((e) => e.name === 'E2E Regional')
    const pad = (n) => String(n).padStart(2, '0')
    const d = new Date()
    const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    const eventId = randomUUID()
    const scheduleId = randomUUID()
    const col = randomUUID()
    const hour = 3_600_000
    const block = (from, to) => ({ id: randomUUID(), start: new Date(Date.now() + from * hour).toISOString(), end: new Date(Date.now() + to * hour).toISOString(), assignments: { [col]: ana } })
    const ok = async (res) => expect(res.ok, `setup request failed: ${res.status} ${await res.text()}`)
    await ok(await api(`/events/${eventId}`, { method: 'PUT', body: { seasonId: regional.seasonId, name: 'Today Demo', program: regional.program, startDate: today, endDate: today } }))
    await ok(await api(`/schedules/${scheduleId}`, { method: 'PUT', body: { eventId, day: today, kind: 'general', mode: 'time', title: 'Demo booth', columns: [{ id: col, label: 'Lead' }], rows: [block(-3, -1), block(-1, 1), block(1, 3)] } }))
    await ok(await api(`/schedules/${scheduleId}/publish`, { method: 'POST' }))

    // Another event is one click away: the page title is the switcher.
    await page.goto(`${BASE}/schedule`)
    await page.getByRole('button', { name: 'E2E Regional' }).click()
    await page.locator('[data-event-switcher] [data-event="Today Demo"]').click()
    await page.locator('[data-schedule="Demo booth"]').waitFor()
    expect((await page.getByRole('tab', { name: 'Live' }).getAttribute('aria-selected')) === 'true', 'an event happening today did not open on the Live board')
    expect(!page.url().includes('view='), `the board should be the default, URL was ${page.url()}`)
    const booth = page.locator('[data-schedule="Demo booth"]')
    await booth.getByText('Follows the clock').waitFor()
    expect((await booth.locator('[data-state="now"]').count()) === 1 && (await booth.locator('[data-state="next"]').count()) === 1, 'the clock did not pick the current and next time blocks')
    expect((await booth.locator('[data-state="done"]').count()) === 1, 'the finished time block is not marked done')
    expect((await page.locator('[data-match-control]').count()) === 0, 'an event without match schedules shows the current match control')
    await shot('07c-today-board')
    // A sheet opened from the board is in Plan.
    await booth.getByRole('link', { name: 'Demo booth' }).click()
    await page.getByRole('heading', { name: 'Demo booth' }).waitFor()
    await page.locator('[data-sheet] table').waitFor() // the board also has a "Demo booth" heading; the sheet is what we are waiting for
    expect((await page.getByRole('tab', { name: 'Plan' }).getAttribute('aria-selected')) === 'true', 'opening a sheet from the board did not go to Plan')
    await page.goto(pitUrl)
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
  })

  await step('Live is only for today; a finished day can only be changed by a coach', async () => {
    const people = await (await fetch(`${servers.api}/people`)).json()
    const coachId = people.find((p) => p.role === 'coach').id
    const mentorId = people.find((p) => p.role === 'mentor').id
    const ana = people.find((p) => p.firstName === 'Ana').id
    const call = (as, method, path, body) => fetch(`${servers.api}${path}`, { method, headers: { 'x-user-id': as, 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
    const regional = (await (await call(coachId, 'GET', '/events')).json()).find((e) => e.name === 'E2E Regional')
    const make = async (name, day) => {
      const eventId = randomUUID()
      const scheduleId = randomUUID()
      const col = randomUUID()
      const row = randomUUID()
      const body = { eventId, day, kind: 'pit', mode: 'match', columns: [{ id: col, label: 'Driver' }], rows: [{ id: row, matchFrom: 'Q1', assignments: { [col]: ana } }] }
      for (const res of [
        await call(coachId, 'PUT', `/events/${eventId}`, { seasonId: regional.seasonId, name, program: regional.program, startDate: day, endDate: day }),
        await call(coachId, 'PUT', `/schedules/${scheduleId}`, body),
        await call(coachId, 'POST', `/schedules/${scheduleId}/publish`),
      ]) expect(res.ok, `setup request failed: ${res.status} ${await res.text()}`)
      return { eventId, scheduleId, col, row, body }
    }
    const status = async (res) => res.status

    // A day that has not come yet: it can be planned, not run.
    const later = await make('Later Meet', dayFromNow(30))
    expect((await status(await call(coachId, 'POST', `/event-live/${later.eventId}`, { currentMatch: 'Q1' }))) === 400, 'the current match could be set on an event that is not today')
    expect((await status(await call(coachId, 'POST', `/schedules/${later.scheduleId}/live`, { currentRowId: later.row }))) === 400, 'a shift could be marked on now before its day')
    expect((await status(await call(coachId, 'POST', `/schedules/${later.scheduleId}/attendance`, { rowId: later.row, colId: later.col, absent: true }))) === 400, 'a no-show could be marked before the day')
    await page.goto(`${BASE}/schedule/${later.eventId}?view=live`)
    await newSchedule().waitFor() // asked for Live, got Plan
    expect(await page.getByRole('tab', { name: 'Live' }).isDisabled(), 'the Live tab is enabled on an event that is not today')
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor() // the sheet is simply there

    // A day that is over: mentors are locked out, coaches are not.
    past = await make('Earlier Scrimmage', dayFromNow(-1))
    expect((await status(await call(mentorId, 'PUT', `/schedules/${past.scheduleId}`, past.body))) === 403, 'a mentor could edit a finished day')
    expect((await status(await call(mentorId, 'POST', `/schedules/${past.scheduleId}/attendance`, { rowId: past.row, colId: past.col, absent: true }))) === 403, 'a mentor could mark attendance on a finished day')
    expect((await status(await call(mentorId, 'PUT', `/schedules/${randomUUID()}`, { ...past.body, kind: 'general' }))) === 403, 'a mentor could add a schedule to a finished day')
    expect((await status(await call(coachId, 'PUT', `/schedules/${past.scheduleId}`, past.body))) === 200, 'a coach could not edit a finished day')
    expect((await status(await call(coachId, 'POST', `/schedules/${past.scheduleId}/attendance`, { rowId: past.row, colId: past.col, absent: true }))) === 200, 'a coach could not correct attendance after the day')
    await page.goto(pitUrl)
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
  })

  await step('workload, inactive people, archived seasons and the no-show history', async () => {
    const call = (as, method, path, body) => fetch(`${servers.api}${path}`, { method, headers: { 'x-user-id': as, 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
    const anyone = await (await fetch(`${servers.api}/people`)).json()
    const coachId = anyone.find((p) => p.role === 'coach').id
    const people = await (await call(coachId, 'GET', '/people')).json()
    const ana = people.find((p) => p.firstName === 'Ana')
    const mia = people.find((p) => p.firstName === 'Mia')
    const regional = (await (await call(coachId, 'GET', '/events')).json()).find((e) => e.name === 'E2E Regional')
    const must = async (res, what) => expect(res.ok, `${what} failed: ${res.status} ${await res.text()}`)

    // Workload: three shifts in a row is flagged, and does not block publishing.
    const eventId = randomUUID()
    const scheduleId = randomUUID()
    const col = randomUUID()
    const day = dayFromNow(10)
    const rows = ['Q1', 'Q2', 'Q3'].map((matchFrom) => ({ id: randomUUID(), matchFrom, assignments: { [col]: ana.id } }))
    await must(await call(coachId, 'PUT', `/events/${eventId}`, { seasonId: regional.seasonId, name: 'Workload Meet', program: regional.program, startDate: day, endDate: day }), 'creating the event')
    await must(await call(coachId, 'PUT', `/schedules/${scheduleId}`, { eventId, day, kind: 'pit', mode: 'match', columns: [{ id: col, label: 'Driver' }], rows }), 'creating the schedule')
    await page.goto(`${BASE}/schedule/${eventId}/${scheduleId}`)
    await page.getByRole('tablist', { name: 'Side panel' }).waitFor()
    await sideTab('Checks')
    const workload = page.locator('[data-workload]')
    await workload.getByText('1 person has more than 2 shifts in a row without a break').waitFor()
    const line = (await workload.locator('li').innerText()).replace(/\s+/g, ' ')
    expect(line === 'Ana Student: 3 in a row (Q1, Q2, Q3)', `workload line was "${line}"`)
    expect(!(await page.getByRole('button', { name: 'Publish', exact: true }).isDisabled()), 'a workload warning blocked publishing')

    // Someone on a schedule cannot be deleted, only made inactive; inactive people cannot be given new shifts.
    expect((await call(coachId, 'DELETE', `/people/${ana.id}`)).status === 409, 'a person who is on a schedule could be deleted')
    await must(await call(coachId, 'PUT', `/people/${mia.id}`, { ...mia, active: false }), 'deactivating Mia')
    const withMia = { eventId, day, kind: 'pit', mode: 'match', columns: [{ id: col, label: 'Driver' }], rows: [...rows, { id: randomUUID(), matchFrom: 'Q9', assignments: { [col]: mia.id } }] }
    expect((await call(coachId, 'PUT', `/schedules/${scheduleId}`, withMia)).status === 400, 'an inactive person could be assigned')
    await page.goto(pitUrl)
    await page.getByRole('tablist', { name: 'Side panel' }).waitFor()
    await sideTab('Checks')
    await page.getByText('Mia Student is inactive but still on this schedule.').waitFor() // she keeps the shifts she already had, flagged
    await sideTab('Students')
    await panelChip('Ana Student').waitFor()
    await openFilters()
    await page.getByRole('group', { name: 'Programs' }).getByRole('button', { name: 'FLL' }).click() // Mia's program, so the check below means something
    expect((await panelChip('Mia Student').count()) === 0, 'an inactive person is offered in the roster panel')
    await must(await call(coachId, 'PUT', `/people/${mia.id}`, { ...mia, active: true }), 'reactivating Mia')

    // No-show history: the season's no-shows per person, and a coach can correct a finished day from the schedule.
    await page.getByRole('link', { name: 'Schedule', exact: true }).click()
    await page.getByRole('tab', { name: 'Plan' }).click() // it opened on the Live board; the history is in a sheet's More menu
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    await more('No-show history')
    await page.locator('[data-history]').waitFor()
    await page.locator('[data-person="Ana Student"]').getByText('2 no-shows').waitFor() // today's pit Q1 and yesterday's scrimmage
    await page.locator('[data-person="Sam Student"]').getByText('covered 1 shift').waitFor()
    await shot('07d-no-show-history')
    await page.locator('[data-person="Ana Student"]').getByRole('link', { name: /Earlier Scrimmage/ }).click()
    await page.getByText('Attendance for this day · 1 no-show').click()
    await page.getByRole('button', { name: 'Undo no-show for Ana Student, Q1' }).click()
    await page.getByText('Attendance for this day · 0 no-shows').waitFor()

    // An archived season is read-only for everyone, coaches included, until it is un-archived.
    const season = (await (await call(coachId, 'GET', '/seasons')).json()).find((s) => s.id === regional.seasonId)
    await must(await call(coachId, 'PUT', `/seasons/${season.id}`, { ...season, archived: true }), 'archiving the season')
    expect((await call(coachId, 'PUT', `/schedules/${scheduleId}`, { ...withMia, rows })).status === 409, 'a schedule in an archived season could be edited')
    expect((await call(coachId, 'POST', `/schedules/${scheduleId}/publish`)).status === 409, 'a schedule in an archived season could be published')
    expect((await call(coachId, 'POST', `/event-live/${regional.id}`, { currentMatch: 'Q3' })).status === 409, 'an archived season could be run live')
    expect((await call(coachId, 'DELETE', `/events/${eventId}`)).status === 409, 'an event in an archived season could be deleted')
    await page.goto(pitUrl)
    await page.getByText('This season is archived, so the schedule is read-only.').waitFor()
    expect((await page.locator('[data-sheet] table input, [data-sheet] table select').count()) === 0 && (await page.getByRole('button', { name: /^(Unpublish|Delete|Add match)$/ }).count()) === 0, 'an archived schedule is still editable')
    await must(await call(coachId, 'PUT', `/seasons/${season.id}`, { ...season, archived: false }), 'un-archiving the season')
    await page.reload()
    await published()
  })

  await step('Game Day: day info is filled in per day, copied to the other day, and mentors can edit it', async () => {
    await page.getByRole('link', { name: 'Game Day', exact: true }).click()
    // Game Day opens straight on today's event; the others are listed at the side.
    await page.getByRole('heading', { name: 'E2E Regional' }).waitFor()
    expect(page.url().includes('/game-day/'), `Game Day URL was ${page.url()}`)
    await page.getByRole('button', { name: 'E2E Regional' }).click() // the title lists every event
    await page.locator('[data-event-switcher] [data-event="Later Meet"]').waitFor()
    await page.keyboard.press('Escape')
    const info = () => page.locator('[data-day-info]')
    await info().getByText('Nothing has been posted for this day yet.').waitFor()
    await page.getByRole('button', { name: 'Add day info' }).click()
    await page.getByLabel('Shirt').fill('Black team shirt')
    await page.getByLabel('Be there by').fill('07:30')
    await page.getByLabel('Meet at').fill('Hotel lobby')
    await page.getByLabel('Bring').fill('Safety glasses, water bottle')
    await page.getByLabel('Notes').fill('Bus leaves at 6 PM sharp.')
    await page.getByLabel(/Copy this to the other day too/).check()
    await page.getByRole('button', { name: 'Save' }).click()
    await info().getByText('Black team shirt').waitFor()
    const text = (await info().innerText()).replace(/\s+/g, ' ')
    expect(/Shirt Black team shirt Be there by 7:30 ?AM Meet at Hotel lobby Bring Safety glasses, water bottle Bus leaves at 6 PM sharp\./i.test(text), `day info card was "${text}"`)
    // The page is about one day: today's three schedules, not tomorrow's.
    expect((await page.locator('[data-schedule]').count()) === 3, 'Game Day does not list the three schedules of today')
    expect((await page.locator('[data-my-day]').count()) === 0, 'a coach with no shifts gets an empty "My day" card')
    await shot('07e-game-day')
    // The copy reached tomorrow, where it can be changed on its own.
    await page.getByRole('group', { name: 'Day' }).getByRole('button').nth(1).click()
    await page.locator(`[data-day-info="${TOMORROW}"]`).getByText('Black team shirt').waitFor()
    await page.getByRole('button', { name: 'Edit day info' }).click()
    await page.getByLabel('Shirt').fill('Blue polo')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.locator(`[data-day-info="${TOMORROW}"]`).getByText('Blue polo').waitFor()
    await page.getByRole('group', { name: 'Day' }).getByRole('button').nth(0).click()
    await page.locator(`[data-day-info="${TODAY}"]`).getByText('Black team shirt').waitFor()

    // Mentors may edit day info (not the rest of the event); students may not; a finished day is coach-only.
    const people = await (await fetch(`${servers.api}/people`)).json()
    const idOf = (role) => people.find((p) => p.role === role).id
    const put = (as, eventId, day, body) => fetch(`${servers.api}/events/${eventId}/days/${day}`, { method: 'PUT', headers: { 'x-user-id': as, 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const eventId = pitUrl.split('/').at(-2)
    const mentorSave = await put(idOf('mentor'), eventId, TOMORROW, { shirt: 'Blue polo', arriveBy: '08:00' })
    expect(mentorSave.ok && (await mentorSave.json()).days[TOMORROW].arriveBy === '08:00', 'a mentor could not edit day info')
    expect((await put(idOf('student'), eventId, TOMORROW, { shirt: 'Pyjamas' })).status === 403, 'a student could edit day info')
    expect((await put(idOf('mentor'), past.eventId, dayFromNow(-1), { shirt: 'Black team shirt' })).status === 403, 'a mentor could edit the info of a finished day')
    expect((await put(idOf('coach'), eventId, dayFromNow(5), { shirt: 'x' })).status === 400, 'day info was accepted for a day outside the event')
    await page.goto(pitUrl)
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
  })

  await step('dark theme applies and persists across reload', async () => {
    const toggle = page.getByRole('button', { name: /^Theme:/ })
    for (let i = 0; i < 3 && (await page.evaluate(() => document.documentElement.dataset.theme)) !== 'dark'; i++) await toggle.click()
    expect((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'theme did not switch to dark')
    await page.reload()
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    expect((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'dark theme was not remembered')
    await shot('08-dark')
    await page.evaluate(() => localStorage.setItem('overture.tm.theme', 'light'))
  })

  await step('student: no core, only the published schedule, read-only, sees own no-show', async () => {
    await signOut()
    await signInAs('Ana Student')
    await page.goto(BASE) // the app's front door, not whatever page the last person left open
    await page.getByRole('heading', { name: 'E2E Regional' }).waitFor() // lands on the first module, on today's event
    expect(page.url().includes('/game-day/'), `a student landed on ${page.url()}`)
    // Game Day is the student's page for the day: what to wear, their own shifts, the published schedules.
    await page.locator('[data-day-info]').getByText('Black team shirt').waitFor()
    await page.locator('[data-day-info]').getByText('Hotel lobby').waitFor()
    expect((await page.getByRole('button', { name: /day info/i }).count()) === 0, 'a student can edit day info')
    const mine = (await page.locator('[data-my-day]').innerText()).replace(/\s+/g, ' ')
    expect(/My day 1 shift Q1 Pit schedule · Pit 2 .*Marked no-show/.test(mine), `the student's "My day" was "${mine}"`)
    // A student's Game Day is about them: no schedule-by-schedule detail, just a link to the full sheets.
    expect((await page.locator('[data-schedule]').count()) === 0, 'a student gets the staff view of every schedule on Game Day')
    await page.locator('[data-full-schedules]').waitFor()
    await shot('09a-student-game-day')
    await page.getByRole('link', { name: 'Schedule', exact: true }).click()
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor() // Schedule opens on the sheet itself
    for (const link of ['Roster', 'Events', 'Seasons']) expect((await page.getByRole('link', { name: link, exact: true }).count()) === 0, `student sees ${link} in the nav`)
    await page.goto(`${BASE}/roster`)
    await page.locator('[data-day-info]').waitFor() // core URL bounces back to Game Day
    expect(page.url().includes('/game-day/'), `the roster URL sent a student to ${page.url()}`)
    await page.getByRole('link', { name: 'Schedule', exact: true }).click()
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    expect((await scheduleTabs().count()) === 1, 'student sees more than the one published schedule')
    await page.getByRole('button', { name: 'More' }).click()
    expect((await newSchedule().count()) === 0 && (await page.getByRole('menuitem', { name: 'No-show history' }).count()) === 0, 'student can create schedules or open the history')
    await page.keyboard.press('Escape')
    expect((await page.locator('[data-sheet] table input, [data-sheet] table select').count()) === 0, 'student has editable controls')
    for (const b of ['Publish', 'Unpublish', 'Delete', 'Add match', 'No-show']) expect((await page.getByRole('button', { name: b }).count()) === 0, `student sees ${b}`)
    const text = (await cell(0, 1).innerText()).replace(/\s+/g, ' ')
    expect(/Ana Student ↳ Sam Student/.test(text), `student view of the no-show cell was "${text}"`)
    expect((await page.getByRole('tablist', { name: 'Plan or Live' }).count()) === 0, 'student sees the Plan/Live switch')
    await page.locator('[data-sheet] table tbody tr').nth(0).getByText('● On now').waitFor() // students see what is on now
    await page.locator('[data-sheet] table tbody tr').nth(1).getByText('Up next').waitFor()
    await shot('09-student')
    // The Live board is not for students, even by URL: they get the published sheet.
    await page.goto(`${pitUrl.slice(0, pitUrl.lastIndexOf('/'))}?view=live`)
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    expect((await page.getByRole('tablist', { name: 'Plan or Live' }).count()) === 0 && (await page.getByRole('button', { name: /no-show|Mark on now|Next match|^Set$/i }).count()) === 0, 'student reached the Live board by URL')
  })

  await step('mentor: cannot publish; an edit to a published schedule waits for a coach', async () => {
    await signOut()
    await signInAs('FRC Mentor')
    await page.goto(pitUrl)
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    expect((await page.getByRole('button', { name: /^(Publish|Unpublish)$/ }).count()) === 0, 'mentor sees a publish control')
    await page.getByRole('button', { name: 'More' }).click()
    expect((await page.getByRole('menuitem', { name: /Unpublish|Delete/ }).count()) === 0, 'mentor is offered Unpublish or Delete')
    await page.keyboard.press('Escape')
    // A complete edit (extending a range) by a mentor is saved, but needs a coach before students get it.
    await page.getByLabel('To match (optional)').nth(1).fill('Q7')
    await toastWith('Saved as changes waiting for a coach')
    await page.getByText('Changes pending', { exact: true }).first().waitFor()
    await sideTab('Checks')
    await page.getByText('Ask a coach to publish them.').waitFor()
    await page.getByRole('link', { name: 'Seasons' }).waitFor({ state: 'detached' })
    await page.getByRole('link', { name: 'Roster' }).waitFor() // mentors do see core
    await saved()
    // Mentors run the day too: the board is theirs, and the plan edit did not lose what was recorded.
    await page.getByRole('tab', { name: 'Live' }).click()
    await pitPanel().locator('[data-shift="Q1"][data-state="now"]').waitFor()
    await pitPanel().locator('[data-shift="Q1"]').locator('span', { hasText: /^No-show$/ }).waitFor()
    await page.getByRole('button', { name: 'Next match: Q2 →' }).click()
    await pitPanel().locator('[data-shift="Q2–Q7"][data-state="now"]').waitFor()
    await pitPanel().getByText('Changes waiting for a coach: this is the edited version').waitFor() // the board runs the edited version, flagged
    // A finished day is read-only for a mentor, and says why.
    await page.goto(`${BASE}/schedule/${past.eventId}/${past.scheduleId}`)
    await page.getByText('This day is over, so the schedule is now a record. Only a coach can change it.').waitFor()
    expect((await page.locator('[data-sheet] table input, [data-sheet] table select').count()) === 0 && (await page.getByRole('button', { name: 'Add match' }).count()) === 0, 'a mentor can still edit a finished day')
    expect((await page.locator('[data-attendance-record]').count()) === 0, 'a mentor can correct attendance on a finished day')
  })

  await step('student keeps seeing the published version while the change waits', async () => {
    await signOut()
    await signInAs('Ana Student')
    await page.goto(pitUrl)
    await page.getByRole('heading', { name: 'Pit schedule' }).waitFor()
    const shifts = await page.locator('[data-sheet] table tbody tr').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()))
    expect(shifts.some((s) => s.includes('Q2–Q6')) && !shifts.some((s) => s.includes('Q7')), `student saw the unapproved edit: ${shifts.join(' | ')}`)
    expect((await page.getByText('Changes pending').count()) === 0 && (await page.getByText('Draft', { exact: true }).count()) === 0, 'student can tell there is a pending change')
    const text = (await cell(0, 1).innerText()).replace(/\s+/g, ' ')
    expect(/Ana Student ↳ Sam Student/.test(text), `the no-show is missing from the published version: "${text}"`)
  })

  await step('coach can discard the pending change, or publish it', async () => {
    await signOut()
    await signInAs('Head Coach')
    await page.goto(pitUrl)
    await page.getByRole('tablist', { name: 'Side panel' }).waitFor()
    await sideTab('Checks')
    await page.getByText('Changes waiting for a coach.').waitFor()
    expect((await page.getByLabel('To match (optional)').nth(1).inputValue()) === 'Q7', 'the coach does not see the pending edit')
    await page.getByRole('button', { name: 'Discard changes' }).click()
    await toastWith('Changes discarded')
    await published()
    expect((await page.getByLabel('To match (optional)').nth(1).inputValue()) === 'Q6', 'discarding did not restore the published version')
    // And the other way: a mentor-style pending change, published by the coach, reaches students.
    const mentorId = (await (await fetch(`${servers.api}/people`)).json()).find((p) => p.role === 'mentor').id
    const current = (await (await fetch(`${servers.api}/schedules`, { headers: { 'x-user-id': mentorId } })).json()).find((s) => pitUrl.endsWith(s.id))
    current.rows[1].matchTo = 'Q8'
    const res = await fetch(`${servers.api}/schedules/${current.id}`, { method: 'PUT', headers: { 'x-user-id': mentorId, 'content-type': 'application/json' }, body: JSON.stringify(current) })
    expect(res.ok && (await res.json()).status === 'draft', 'a mentor edit of a published schedule did not become a pending change')
    await page.reload()
    await page.getByRole('button', { name: 'Publish changes' }).click()
    await toastWith('Schedule published')
    await published()
    expect((await page.getByLabel('To match (optional)').nth(1).inputValue()) === 'Q8', 'publishing did not keep the change')
  })

  await step('no JavaScript errors anywhere in the run', async () => {
    expect(problems.length === 0, problems.join('\n'))
  })

  await browser.close()
}

let exitCode = 0
try {
  await run()
} catch {
  exitCode = 1
} finally {
  stopAll()
}
const failed = results.filter((r) => !r.ok).length
console.log(failed || exitCode ? `\n${failed || 1} step(s) FAILED. Screenshots: e2e/screenshots/` : `\nall ${results.length} steps pass`)
process.exit(failed || exitCode ? 1 : 0)
