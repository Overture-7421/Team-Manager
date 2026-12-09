import type { AppModule } from '@/core/modules'
import { schedulingModule } from './scheduling'
import { gameDayModule } from './gameday'

/** Every enabled module. Order here is the order in the sidebar. */
export const MODULES: AppModule[] = [gameDayModule, schedulingModule]
