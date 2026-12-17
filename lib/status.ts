import 'server-only'
import { COMPONENTS, GROUPS, type GroupId, type Result } from './components'
import { db, hasDatabase } from './db'

export const DAYS = 90
/** A newest check older than this is "No recent data", never green. */
const FRESH_MS = 3 * 60_000
/** Each view reads a rollup at most this old. */
const CACHE_MS = 30_000

export type Day = {
  /** UTC date, YYYY-MM-DD. */
  date: string
  up: number
  down: number
  unknown: number
}

export type State = 'operational' | 'outage' | 'nodata'

/** operational: every component up; partial: some down; major: all down; stale: none down, some without recent data. */
export type Overall = 'operational' | 'partial' | 'major' | 'stale' | 'nodata'

export type ComponentStatus = {
  id: string
  name: string
  description: string
  state: State
  latencyMs: number | null
  checkedAt: string | null
  /** up / (up + down) over the 90 days; null with nothing measured. */
  uptime: number | null
  days: Day[]
}

export type Incident = {
  id: string
  title: string
  body: string
  impact: 'minor' | 'major' | 'maintenance'
  components: string[]
  startedAt: string
  resolvedAt: string | null
}

export type Status = {
  generatedAt: string
  overall: Overall
  groups: { id: GroupId; name: string; description: string; components: ComponentStatus[] }[]
  incidents: Incident[]
  /** True when the data couldn't be read: the page says so instead of guessing. */
  unavailable: boolean
}

let cached: { at: number; value: Status } | null = null

export async function getStatus(): Promise<Status> {
  const now = Date.now()
  if (cached && now - cached.at < CACHE_MS) return cached.value
  const value = await load(new Date(now))
  cached = { at: now, value }
  return value
}

function dayKeys(now: Date): string[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return Array.from({ length: DAYS }, (_, i) => new Date(today - (DAYS - 1 - i) * 86_400_000).toISOString().slice(0, 10))
}

type Latest = { result: Result; at: Date; latencyMs: number | null }

async function load(now: Date): Promise<Status> {
  const keys = dayKeys(now)
  let rows: Map<string, Map<string, Day>> = new Map()
  let latest: Map<string, Latest> = new Map()
  let incidents: Incident[] = []
  let unavailable = false

  if (process.env.STATUS_FIXTURE === '1' && process.env.NODE_ENV !== 'production') {
    ;({ rows, latest, incidents } = fixture(now, keys))
  } else if (hasDatabase()) {
    try {
      ;({ rows, latest, incidents } = await query(keys[0]))
    } catch (err) {
      console.error('status: reading the checks failed:', (err as Error).message)
      unavailable = true
    }
  }

  const groups = GROUPS.map((g) => ({
    ...g,
    components: COMPONENTS.filter((c) => c.group === g.id).map((c): ComponentStatus => {
      const byDay = rows.get(c.id) ?? new Map<string, Day>()
      const days = keys.map((date) => byDay.get(date) ?? { date, up: 0, down: 0, unknown: 0 })
      const up = days.reduce((n, d) => n + d.up, 0)
      const down = days.reduce((n, d) => n + d.down, 0)
      const l = latest.get(c.id)
      let state: State = 'nodata'
      if (l && now.getTime() - l.at.getTime() <= FRESH_MS) {
        state = l.result === 'up' ? 'operational' : l.result === 'down' ? 'outage' : 'nodata'
      }
      return {
        id: c.id,
        name: c.name,
        description: c.description,
        state,
        latencyMs: state === 'operational' ? l!.latencyMs : null,
        checkedAt: l ? l.at.toISOString() : null,
        uptime: up + down > 0 ? up / (up + down) : null,
        days,
      }
    }),
  }))

  const states = groups.flatMap((g) => g.components).map((c) => c.state)
  const measured = states.filter((s) => s !== 'nodata')
  const outages = measured.filter((s) => s === 'outage').length
  let overall: Overall
  if (measured.length === 0) overall = 'nodata'
  else if (outages > 0) overall = outages === states.length ? 'major' : 'partial'
  else overall = measured.length === states.length ? 'operational' : 'stale'

  return { generatedAt: now.toISOString(), overall, groups, incidents, unavailable }
}

async function query(from: string) {
  const pool = await db()
  const [days, newest, inc] = await Promise.all([
    pool.query<{ component: string; date: string; up: string; down: string; unknown: string }>(
      `SELECT component,
              to_char(date_trunc('day', at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS date,
              count(*) FILTER (WHERE result = 'up')      AS up,
              count(*) FILTER (WHERE result = 'down')    AS down,
              count(*) FILTER (WHERE result = 'unknown') AS unknown
         FROM checks
        WHERE at >= ($1::date)::timestamp AT TIME ZONE 'UTC'
        GROUP BY 1, 2`,
      [from],
    ),
    pool.query<{ component: string; at: Date; result: Result; latency_ms: number | null }>(
      `SELECT DISTINCT ON (component) component, at, result, latency_ms
         FROM checks
        WHERE at >= now() - interval '1 day'
        ORDER BY component, at DESC`,
    ),
    pool.query<{
      id: string
      title: string
      body: string
      impact: Incident['impact']
      components: string[]
      started_at: Date
      resolved_at: Date | null
    }>(
      `SELECT id, title, body, impact, components, started_at, resolved_at
         FROM incidents
        WHERE resolved_at IS NULL OR resolved_at >= now() - interval '14 days'
        ORDER BY started_at DESC
        LIMIT 20`,
    ),
  ])
  const rows = new Map<string, Map<string, Day>>()
  for (const r of days.rows) {
    if (!rows.has(r.component)) rows.set(r.component, new Map())
    rows.get(r.component)!.set(r.date, { date: r.date, up: +r.up, down: +r.down, unknown: +r.unknown })
  }
  const latest = new Map<string, Latest>()
  for (const r of newest.rows) latest.set(r.component, { result: r.result, at: r.at, latencyMs: r.latency_ms })
  const incidents: Incident[] = inc.rows.map((r) => ({
    id: String(r.id),
    title: r.title,
    body: r.body,
    impact: r.impact,
    components: r.components,
    startedAt: r.started_at.toISOString(),
    resolvedAt: r.resolved_at ? r.resolved_at.toISOString() : null,
  }))
  return { rows, latest, incidents }
}

/**
 * Local development only (STATUS_FIXTURE=1, never in production): invented
 * data, to see the page before any check has run.
 */
function fixture(now: Date, keys: string[]) {
  const rows = new Map<string, Map<string, Day>>()
  const latest = new Map<string, Latest>()
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (const c of COMPONENTS) {
    const m = new Map<string, Day>()
    keys.forEach((date, i) => {
      if (i < 40) return // history starts when the checks start
      const minutes = i === keys.length - 1 ? now.getUTCHours() * 60 + now.getUTCMinutes() : 1440
      const r = rand()
      const down = r > 0.96 ? Math.round(rand() * 90) : r > 0.9 ? Math.round(rand() * 6) : 0
      const unknown = r < 0.03 ? 12 : 0
      const gap = c.group === 'stl' && r > 0.985 ? 35 : 0
      m.set(date, { date, up: minutes - down - unknown - gap, down, unknown })
    })
    rows.set(c.id, m)
    latest.set(c.id, { result: 'up', at: new Date(now.getTime() - 40_000), latencyMs: 40 + Math.round(rand() * 120) })
  }
  const incidents: Incident[] = [
    {
      id: '1',
      title: 'Slow app deploys in St. Louis',
      body: 'Deploys took several minutes longer than usual while a node was replaced. Running apps were not affected.',
      impact: 'minor',
      components: ['stl-apps'],
      startedAt: new Date(now.getTime() - 3 * 86_400_000).toISOString(),
      resolvedAt: new Date(now.getTime() - 3 * 86_400_000 + 47 * 60_000).toISOString(),
    },
  ]
  return { rows, latest, incidents }
}
