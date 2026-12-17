/**
 * What the page reports, and how each component is checked.
 *
 * Results:
 * - up: the component answered as it should.
 * - down: an error status (5xx, an unexpected code), a timeout, a TLS or
 *   connection failure.
 * - unknown: Cloudflare challenged or refused the probe (403, or a
 *   cf-mitigated header). A WAF change shows up as itself, not as an outage,
 *   and these minutes count as not measured.
 */

export type Result = 'up' | 'down' | 'unknown'

export type Component = {
  id: string
  group: GroupId
  name: string
  description: string
  /** The URL to check; null when not configured (the check records nothing). */
  url: () => string | null
  /** The status that means "up". */
  upStatus: number
}

export type GroupId = string

/**
 * The regions, in the order the page lists them. Adding one is one entry
 * here: its Apps check reads `/healthz` on a status app deployed in that
 * region, at the URL in `appsUrlEnv`.
 */
export const REGIONS: { id: string; name: string; location: string; appsUrlEnv: string }[] = [
  { id: 'stl', name: 'St. Louis', location: 'St. Louis, Missouri', appsUrlEnv: 'STATUS_APPS_URL' },
]

export const GROUPS: { id: GroupId; name: string; description: string }[] = [
  {
    id: 'control-plane',
    name: 'Control plane',
    description: 'The API (what the CLI and MCP server call) and the dashboard.',
  },
  ...REGIONS.map((r) => ({
    id: r.id,
    name: r.name,
    description: `${r.location}: where apps, databases and builds run.`,
  })),
]

export const COMPONENTS: Component[] = [
  {
    id: 'api',
    group: 'control-plane',
    name: 'API',
    description: 'api.basekick.ai',
    url: () => 'https://api.basekick.ai/v1/whoami',
    // No token: 401 means the API is serving.
    upStatus: 401,
  },
  {
    id: 'dashboard',
    group: 'control-plane',
    name: 'Dashboard',
    description: 'cloud.basekick.ai',
    url: () => 'https://cloud.basekick.ai/login',
    upStatus: 200,
  },
  // Each region's apps, through its public edge: it measures the edge and an
  // app together, and can't tell one failure from the other. The ID
  // (`<region>-apps`) keys stored rows: never rename it.
  ...REGIONS.map(
    (r): Component => ({
      id: `${r.id}-apps`,
      group: r.id,
      name: 'Apps',
      description: 'Apps served through the region’s edge',
      url: () => {
        const base = process.env[r.appsUrlEnv]
        return base ? new URL('/healthz', base).toString() : null
      },
      upStatus: 200,
    }),
  ),
]
