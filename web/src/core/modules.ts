import type { ComponentType } from 'react'
import type { Role } from '@overture/shared'

/**
 * A module is a self-contained feature area (like Scheduling) that plugs into
 * the shell. The shell builds navigation and routes from the registry in
 * src/modules/index.ts, so adding a module means:
 *   1. create src/modules/<name>/index.ts exporting an AppModule
 *   2. add it to the MODULES array in src/modules/index.ts
 */
export interface AppModule {
  id: string
  name: string
  description: string
  /** Route segment under the shell, e.g. "schedule". */
  path: string
  /** In-house icon component (see src/components/ui/icons.tsx). */
  icon: ComponentType<{ className?: string }>
  /** Minimum role allowed to see this module in the nav. Defaults to student. */
  minRole?: Role
  /** The module's root page. It owns its own sub-routing if needed. */
  page: ComponentType
}
