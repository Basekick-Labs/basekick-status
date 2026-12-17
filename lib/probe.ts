import 'server-only'
import { COMPONENTS, type Result } from './components'
import { db } from './db'

const TIMEOUT_MS = 10_000
/** Rows older than this are deleted by each run: 90 days shown, plus slack. */
const KEEP_DAYS = 95

export type Check = {
  component: string
  result: Result
  status: number | null
  latencyMs: number | null
  error: string | null
}

async function check(id: string, url: string, upStatus: number): Promise<Check> {
  const started = performance.now()
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      cache: 'no-store',
      headers: { 'User-Agent': 'basekick-status/1' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const latencyMs = Math.round(performance.now() - started)
    // Drain the body so the connection is released.
    await res.arrayBuffer().catch(() => undefined)
    let result: Result
    if (res.status === upStatus) result = 'up'
    else if (res.status === 403 || res.headers.get('cf-mitigated')) result = 'unknown'
    else result = 'down'
    return { component: id, result, status: res.status, latencyMs, error: null }
  } catch (err) {
    const e = err as Error & { cause?: { code?: string } }
    const reason = e.name === 'TimeoutError' ? 'timeout' : (e.cause?.code ?? e.name ?? 'error')
    return { component: id, result: 'down', status: null, latencyMs: null, error: String(reason).slice(0, 64) }
  }
}

/** Runs every configured check at once and stores the results. */
export async function runProbe(now = new Date()): Promise<Check[]> {
  // One run per minute: rows are keyed by the minute they belong to.
  const at = new Date(Math.floor(now.getTime() / 60_000) * 60_000)
  const checks = await Promise.all(
    COMPONENTS.flatMap((c) => {
      const url = c.url()
      return url ? [check(c.id, url, c.upStatus)] : []
    }),
  )
  const pool = await db()
  for (const c of checks) {
    await pool.query(
      `INSERT INTO checks (component, at, result, status, latency_ms, error)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (component, at) DO NOTHING`,
      [c.component, at, c.result, c.status, c.latencyMs, c.error],
    )
  }
  await pool.query(`DELETE FROM checks WHERE at < now() - make_interval(days => $1)`, [KEEP_DAYS])
  return checks
}
