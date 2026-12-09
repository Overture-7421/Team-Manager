import { SCHEDULE_KIND_LABEL, SCHEDULE_MODE_LABEL, fullName, requirementLabel, type Person, type Schedule, type TeamEvent } from '@overture/shared'
import { formatShortDay } from '@/core/dates'
import { describeRow } from './ScheduleGrid'

/**
 * The schedule as a sheet of paper (or a PDF to share): shown only when
 * printing, in place of the app. Black on white whatever the theme, full
 * names that wrap instead of being cut off, no controls. Its colours are in
 * the `.print-sheet` rules of index.css, because paper has no dark mode.
 */
export function PrintSheet({ event, schedule, people }: { event: TeamEvent; schedule: Schedule; people: Person[] }) {
  const nameOf = (id: string | undefined) => {
    const p = id ? people.find((x) => x.id === id) : undefined
    return p ? fullName(p) : 'Unknown'
  }
  const title = schedule.title || SCHEDULE_KIND_LABEL[schedule.kind]
  const printed = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <div className="print-sheet hidden print:block" data-print-sheet>
      <h1>
        {event.name} · {title}
      </h1>
      <p className="print-meta">
        {formatShortDay(schedule.day)}
        {event.location ? ` · ${event.location}` : ''} · {SCHEDULE_KIND_LABEL[schedule.kind]}, {SCHEDULE_MODE_LABEL[schedule.mode].toLowerCase()}
      </p>
      {schedule.status !== 'published' && (
        <p className="print-draft">
          <strong>Draft.</strong> This schedule has not been published and may still change.
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th scope="col">{schedule.mode === 'match' ? 'Match' : 'Time'}</th>
            {schedule.columns.map((col) => (
              <th key={col.id} scope="col">
                {col.label}
                {col.requires && <span className="print-note">{requirementLabel(col.requires)}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {schedule.rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">
                {describeRow(schedule.mode, row)}
                {row.label && <span className="print-note">{row.label}</span>}
              </th>
              {schedule.columns.map((col) => {
                const assigned = row.assignments[col.id]
                const absence = assigned ? row.absences?.[col.id] : undefined
                return (
                  <td key={col.id}>
                    {!assigned ? (
                      <span className="print-empty">—</span>
                    ) : absence ? (
                      <>
                        <s>{nameOf(assigned)}</s>
                        <span className="print-note">↳ {absence.replacementId ? nameOf(absence.replacementId) : 'no replacement'}</span>
                      </>
                    ) : (
                      nameOf(assigned)
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="print-foot">Printed {printed} · Overture Team Manager</p>
    </div>
  )
}
