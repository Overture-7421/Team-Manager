import { randomUUID } from 'node:crypto'
import type { Person, Season } from '@overture/shared'
import { people, seasons } from './stores.ts'

/** First-run data so the app is usable immediately. Runs only on an empty database. */
export function seedIfEmpty() {
  if (people.all().length === 0) {
    const now = new Date().toISOString()
    const mk = (p: Omit<Person, 'id' | 'createdAt' | 'active'>): Person => ({ id: randomUUID(), createdAt: now, active: true, ...p })
    ;[
      mk({ firstName: 'Head', lastName: 'Coach', email: 'coach@overture.team', role: 'coach', programs: ['FRC', 'FTC', 'FLL'] }),
      mk({ firstName: 'FRC', lastName: 'Mentor', email: 'frc.mentor@overture.team', role: 'mentor', programs: ['FRC'], area: 'mechanical' }),
      mk({ firstName: 'FTC', lastName: 'Mentor', email: 'ftc.mentor@overture.team', role: 'mentor', programs: ['FTC'], area: 'software' }),
      mk({ firstName: 'Ana', lastName: 'Student', email: 'ana@overture.team', role: 'student', programs: ['FRC'], area: 'software', level: 3 }),
      mk({ firstName: 'Luis', lastName: 'Student', email: 'luis@overture.team', role: 'student', programs: ['FTC'], area: 'mechanical', level: 2 }),
      mk({ firstName: 'Mia', lastName: 'Student', email: 'mia@overture.team', role: 'student', programs: ['FLL'], area: 'marketing', level: 1 }),
      mk({ firstName: 'Sam', lastName: 'Student', email: 'sam@overture.team', role: 'student', programs: ['FRC', 'FTC'], area: 'business', level: 3 }),
    ].forEach((p) => people.put(p))
    console.log('Seeded roster')
  }

  if (seasons.all().length === 0) {
    const season: Season = {
      id: randomUUID(),
      name: '2026–2027 Season',
      programs: {
        FRC: { startDate: '2027-01-09', endDate: '2027-04-30' },
        FTC: { startDate: '2026-09-12', endDate: '2027-04-15' },
        FLL: { startDate: '2026-08-01', endDate: '2027-03-31' },
      },
      archived: false,
      createdAt: new Date().toISOString(),
    }
    seasons.put(season)
    console.log('Seeded season')
  }
}
