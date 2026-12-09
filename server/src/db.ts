import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * SQLite through Node's built-in `node:sqlite` (no native build step).
 *
 * Each entity is stored as a JSON document in its own table, plus a few
 * indexed columns we filter on. This keeps the server simple while the data
 * model is still moving; normalise tables later when queries demand it.
 */
const here = dirname(fileURLToPath(import.meta.url))
const DB_PATH = process.env.DB_PATH ?? resolve(here, '../data/team-manager.db')
mkdirSync(dirname(DB_PATH), { recursive: true })

export const db = new DatabaseSync(DB_PATH)
db.exec('PRAGMA journal_mode = WAL')
db.exec('PRAGMA foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS people (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    data TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS seasons (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    season_id TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
    data TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS events_season ON events(season_id);
  CREATE TABLE IF NOT EXISTS schedules (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    data TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS schedules_event ON schedules(event_id);
  CREATE TABLE IF NOT EXISTS event_live (
    id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
    data TEXT NOT NULL
  );
`)

interface Doc {
  id: string
}

/** Extra indexed columns derived from the document on every write. */
type Columns<T> = (item: T) => Record<string, string>

export interface Store<T extends Doc> {
  all(): T[]
  get(id: string): T | undefined
  /** Insert or update in place. */
  put(item: T): T
  remove(id: string): void
}

export function createStore<T extends Doc>(table: string, columns: Columns<T> = () => ({})): Store<T> {
  const parse = (row: unknown) => JSON.parse((row as { data: string }).data) as T
  const selectAll = db.prepare(`SELECT data FROM ${table}`)
  const selectOne = db.prepare(`SELECT data FROM ${table} WHERE id = ?`)
  const del = db.prepare(`DELETE FROM ${table} WHERE id = ?`)

  return {
    all: () => selectAll.all().map(parse),
    get: (id) => {
      const row = selectOne.get(id)
      return row ? parse(row) : undefined
    },
    put: (item) => {
      const extra = columns(item)
      const cols = [...Object.keys(extra), 'data']
      const values = [...Object.values(extra), JSON.stringify(item)]
      // A true upsert. (INSERT OR REPLACE would delete + re-insert the row,
      // which fires ON DELETE CASCADE and silently wipes child rows.)
      const sql = `INSERT INTO ${table} (id, ${cols.join(', ')}) VALUES (?, ${cols.map(() => '?').join(', ')})
        ON CONFLICT(id) DO UPDATE SET ${cols.map((c) => `${c} = excluded.${c}`).join(', ')}`
      db.prepare(sql).run(item.id, ...values)
      return item
    },
    remove: (id) => {
      del.run(id)
    },
  }
}
