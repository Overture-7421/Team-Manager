import { Route, Routes } from 'react-router-dom'
import type { AppModule } from '@/core/modules'
import { TrophyIcon } from '@/components/ui'
import { SchedulingProvider } from '../scheduling/SchedulingStore'
import { GameDayLanding, GameDayPage } from './GameDayPage'

/**
 * Game Day: "what do I need to know today", for everyone including students.
 * One read-only page per day of an event: the day's logistics (shirt, when
 * and where to meet, what to bring), the signed-in person's own shifts, and
 * the day's schedules.
 *
 * It stores nothing of its own. Day info lives on the core event; schedules
 * come from the Scheduling module's store, which already gives students the
 * published version only.
 */
function GameDayRoot() {
  return (
    <SchedulingProvider>
      <Routes>
        <Route index element={<GameDayLanding />} />
        <Route path=":eventId" element={<GameDayPage />} />
      </Routes>
    </SchedulingProvider>
  )
}

export const gameDayModule: AppModule = {
  id: 'gameday',
  name: 'Game Day',
  description: 'What everyone needs to know for each day of an event.',
  path: 'game-day',
  icon: TrophyIcon,
  page: GameDayRoot,
}
