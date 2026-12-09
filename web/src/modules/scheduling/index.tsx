import { Route, Routes } from 'react-router-dom'
import type { AppModule } from '@/core/modules'
import { CalendarIcon } from '@/components/ui'
import { SchedulingProvider } from './SchedulingStore'
import { ScheduleLanding, SchedulePage } from './SchedulePage'

/** Module root: owns its provider and its nested routes. Events come from core. */
function SchedulingRoot() {
  return (
    <SchedulingProvider>
      <Routes>
        <Route index element={<ScheduleLanding />} />
        <Route path="attendance" element={<ScheduleLanding tab="history" />} />
        {/* One page: the optional segment is a schedule id, or "history". */}
        <Route path=":eventId/:scheduleId?" element={<SchedulePage />} />
      </Routes>
    </SchedulingProvider>
  )
}

export const schedulingModule: AppModule = {
  id: 'scheduling',
  name: 'Schedule',
  description: 'Pit and scouting schedules attached to the season\'s events.',
  path: 'schedule',
  icon: CalendarIcon,
  page: SchedulingRoot,
}
