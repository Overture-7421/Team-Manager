/**
 * Throwaway servers for browser-driven scripts (the end-to-end test and the
 * guide generator). Starts an API on a temporary database and a Vite dev
 * server pointed at it, on ports that do not collide with `npm run dev`.
 */
import { spawn, execSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

async function waitFor(url, label) {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`${label} did not start at ${url}`)
}

export async function startServers({ apiPort, webPort }) {
  const tmp = mkdtempSync(join(tmpdir(), 'overture-'))
  const children = []
  const start = (name, cmd, cwd, env) => {
    const child = spawn(cmd, { cwd, env: { ...process.env, ...env }, shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
    child.stdout.on('data', (d) => process.env.E2E_VERBOSE && process.stdout.write(`[${name}] ${d}`))
    child.stderr.on('data', (d) => process.env.E2E_VERBOSE && process.stderr.write(`[${name}] ${d}`))
    children.push(child)
  }
  const stop = () => {
    for (const c of children) {
      try {
        if (process.platform === 'win32') execSync(`taskkill /PID ${c.pid} /T /F`, { stdio: 'ignore' })
        else c.kill('SIGTERM')
      } catch {
        /* already gone */
      }
    }
    try {
      rmSync(tmp, { recursive: true, force: true })
    } catch {
      /* Windows may still hold the db file for a moment */
    }
  }

  const api = `http://localhost:${apiPort}/api`
  const base = `http://localhost:${webPort}`
  try {
    start('api', 'npx tsx src/index.ts', join(root, 'server'), { PORT: String(apiPort), DB_PATH: join(tmp, 'data.db') })
    start('web', `npx vite --port ${webPort} --strictPort`, join(root, 'web'), { API_URL: `http://localhost:${apiPort}` })
    await waitFor(`${api}/health`, 'API')
    await waitFor(base, 'Web')
  } catch (err) {
    stop()
    throw err
  }
  return { api, base, stop }
}
