import { useTheme, type ThemePreference } from '@/core/theme'
import { Button } from './Button'
import { MonitorIcon, MoonIcon, SunIcon } from './icons'

const ORDER: ThemePreference[] = ['light', 'dark', 'system']
const LABEL: Record<ThemePreference, string> = { light: 'Light', dark: 'Dark', system: 'System' }
const ICON = { light: SunIcon, dark: MoonIcon, system: MonitorIcon }

/** Cycles light → dark → system. Shows the current choice; the title says what a click does. */
export function ThemeToggle({ showLabel = false }: { showLabel?: boolean }) {
  const { preference, setPreference } = useTheme()
  const next = ORDER[(ORDER.indexOf(preference) + 1) % ORDER.length]
  const Icon = ICON[preference]
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => setPreference(next)}
      aria-label={`Theme: ${LABEL[preference]}. Switch to ${LABEL[next]}`}
      title={`Theme: ${LABEL[preference]} (click for ${LABEL[next]})`}
    >
      <Icon className="h-4 w-4" />
      {showLabel && <span>{LABEL[preference]}</span>}
    </Button>
  )
}
