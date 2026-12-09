import { hasPendingChanges, type Schedule } from '@overture/shared'
import { Badge } from '@/components/ui'

/**
 * Where a schedule stands with students:
 *   Published        students see exactly this
 *   Changes pending  students see the last published version; newer edits wait for a coach
 *   Draft            students see nothing
 */
export function StatusBadge({ schedule, quietWhenPublished }: { schedule: Pick<Schedule, 'status' | 'published'>; quietWhenPublished?: boolean }) {
  if (schedule.status === 'published') return quietWhenPublished ? null : <Badge tone="success">Published</Badge>
  return hasPendingChanges(schedule) ? <Badge tone="warning">Changes pending</Badge> : <Badge tone="warning">Draft</Badge>
}
