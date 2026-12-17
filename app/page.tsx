import { connection } from 'next/server'
import { Logo } from '@/components/logo'
import { DAYS, getStatus, type ComponentStatus, type Day, type Incident, type Overall, type State } from '@/lib/status'
import { COMPONENTS } from '@/lib/components'

const nf = new Intl.NumberFormat('en-US')
const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const timeFmt = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' })
const whenFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
})

const OVERALL: Record<Overall, { title: string; dot: string; ring: string }> = {
  operational: { title: 'All systems operational', dot: 'bg-up animate-pulse-dot', ring: 'border-up/25' },
  partial: { title: 'Partial outage', dot: 'bg-warn', ring: 'border-warn/40' },
  major: { title: 'Major outage', dot: 'bg-down', ring: 'border-down/40' },
  stale: { title: 'Some checks have no recent data', dot: 'bg-muted', ring: 'border-line-strong' },
  nodata: { title: 'No recent data', dot: 'bg-muted', ring: 'border-line-strong' },
}

const STATE: Record<State, { label: string; chip: string; dot: string }> = {
  operational: { label: 'Operational', chip: 'bg-accent-soft text-accent-strong', dot: 'bg-up' },
  outage: { label: 'Down', chip: 'bg-down-soft text-down', dot: 'bg-down' },
  nodata: { label: 'No recent data', chip: 'bg-tint text-muted', dot: 'bg-muted' },
}

export default async function Page() {
  await connection()
  const status = await getStatus()
  const generated = new Date(status.generatedAt)
  const o = OVERALL[status.overall]

  return (
    <>
      {/* Reload once a minute, as the checks run. */}
      <meta httpEquiv="refresh" content="60" />
      <script
        type="application/ld+json"
        // Structured data for search: the page and who publishes it.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(status.generatedAt)) }}
      />
      <Header />
      <main className="flex-1">
        <section className="relative">
          <div aria-hidden="true" className="sky-wash pointer-events-none absolute inset-0 -top-16" />
          <div aria-hidden="true" className="dot-field pointer-events-none absolute inset-x-0 -top-16 h-[420px]" />
          <div className="relative mx-auto max-w-4xl px-4 pb-10 pt-14 sm:px-6 md:pt-20">
            {/* A stable h1 for search; the banner below changes with the state. */}
            <h1 className="mb-4 flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.16em] text-accent">
              <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-accent" />
              Basekick system status
            </h1>
            <div className={`card flex items-center gap-4 border px-5 py-5 sm:px-7 sm:py-6 ${o.ring}`} role="status">
              <span aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 rounded-full ${o.dot}`} />
              <div className="min-w-0">
                <p className="text-balance text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-[1.9rem]">
                  {status.unavailable ? 'Status data is unavailable right now' : o.title}
                </p>
                <p className="mt-1 text-sm text-muted">
                  Checked every minute · updated {timeFmt.format(generated)} UTC
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-4xl space-y-8 px-4 pb-16 sm:px-6">
          {status.groups.map((g) => (
            <section key={g.id} aria-labelledby={`g-${g.id}`} className="card overflow-hidden">
              <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line bg-tint/50 px-5 py-4 sm:px-7">
                <h2 id={`g-${g.id}`} className="text-lg font-semibold tracking-[-0.02em] text-ink">
                  {g.name}
                </h2>
                <p className="text-sm text-muted">{g.description}</p>
              </header>
              <ul className="divide-y divide-line">
                {g.components.map((c) => (
                  <li key={c.id} className="px-5 py-5 sm:px-7">
                    <ComponentRow c={c} now={generated} />
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <Legend />

          <Incidents incidents={status.incidents} />
        </div>
      </main>
      <Footer />
    </>
  )
}

function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-6 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <a href="https://basekick.ai" aria-label="Basekick" className="shrink-0 rounded-md">
            <Logo className="text-[20px]" />
          </a>
          <span className="rounded-full border border-line bg-tint/70 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            Status
          </span>
        </div>
        <nav aria-label="Main">
          <ul className="flex items-center gap-1">
            <li>
              <a
                href="https://basekick.ai/docs"
                className="rounded-full px-3 py-1.5 text-sm text-body transition-colors duration-200 hover:bg-tint hover:text-ink"
              >
                Docs
              </a>
            </li>
            <li>
              <a
                href="https://cloud.basekick.ai"
                className="rounded-full px-3 py-1.5 text-sm text-body transition-colors duration-200 hover:bg-tint hover:text-ink"
              >
                Dashboard
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  )
}

function ComponentRow({ c, now }: { c: ComponentStatus; now: Date }) {
  const s = STATE[c.state]
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 className="font-medium text-ink">{c.name}</h3>
          <p className="font-mono text-xs text-muted">{c.description}</p>
        </div>
        <div className="flex items-center gap-3">
          {c.latencyMs !== null && <span className="font-mono text-xs text-muted">{nf.format(c.latencyMs)} ms</span>}
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${s.chip}`}>
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
            {s.label}
          </span>
        </div>
      </div>

      <div className="mt-4 flex gap-[3px]" role="list" aria-label={`${c.name}: the last ${DAYS} days`}>
        {c.days.map((d, i) => (
          <DayBar key={d.date} d={d} i={i} now={now} last={i === c.days.length - 1} />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-muted">
        <span>
          <span className="hidden sm:inline">{DAYS} days ago</span>
          <span className="sm:hidden">30 days ago</span>
        </span>
        <span className="text-body">{c.uptime === null ? 'No data yet' : `${pct(c.uptime)} uptime`}</span>
        <span>Today</span>
      </div>
    </div>
  )
}

function expectedMinutes(now: Date, last: boolean): number {
  return last ? now.getUTCHours() * 60 + now.getUTCMinutes() : 1440
}

function dayColor(d: Day): string {
  const measured = d.up + d.down
  if (measured === 0) return 'bg-none'
  const r = d.up / measured
  if (r >= 0.999) return 'bg-up'
  if (r >= 0.99) return 'bg-warn'
  return 'bg-down'
}

function DayBar({ d, i, now, last }: { d: Day; i: number; now: Date; last: boolean }) {
  const measured = d.up + d.down
  const expected = Math.max(expectedMinutes(now, last), measured + d.unknown)
  const date = dateFmt.format(new Date(`${d.date}T00:00:00Z`))
  const summary = measured === 0 ? 'No data' : `${pct(d.up / measured)} up`
  const lines = [
    measured + d.unknown > 0 ? `${nf.format(measured)} of ${nf.format(expected)} min checked` : null,
    d.down > 0 ? `${nf.format(d.down)} min down` : null,
    d.unknown > 0 ? `${nf.format(d.unknown)} min not measurable` : null,
  ].filter(Boolean) as string[]
  // Narrow screens show the last 30 days.
  const vis = i < DAYS - 30 ? 'hidden sm:block' : 'block'
  // Keep the tooltip on screen at both ends of the row.
  const pos = i < 12 ? 'left-0' : i > DAYS - 12 ? 'right-0' : 'left-1/2 -translate-x-1/2'
  return (
    <div
      role="listitem"
      tabIndex={0}
      aria-label={`${date}: ${summary}${lines.length ? `, ${lines.join(', ')}` : ''}`}
      className={`day ${vis} ${dayColor(d)} transition-opacity duration-150 hover:opacity-80`}
    >
      <div
        className={`tip pointer-events-none absolute bottom-[calc(100%+8px)] z-10 w-max max-w-[220px] rounded-lg bg-forest px-3 py-2 text-left text-xs text-white shadow-[var(--shadow-float)] ${pos}`}
      >
        <p className="font-medium">{date}</p>
        <p className="text-white/80">{summary}</p>
        {lines.map((l) => (
          <p key={l} className="text-white/60">
            {l}
          </p>
        ))}
      </div>
    </div>
  )
}

function Legend() {
  const items = [
    { c: 'bg-up', l: 'Up' },
    { c: 'bg-warn', l: 'Under 99.9%' },
    { c: 'bg-down', l: 'Under 99%' },
    { c: 'bg-none', l: 'No data' },
  ]
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted">
      {items.map((x) => (
        <span key={x.l} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-[2px] ${x.c}`} />
          {x.l}
        </span>
      ))}
      <span>Times in UTC. Uptime counts only the minutes that were checked.</span>
    </div>
  )
}

const IMPACT: Record<Incident['impact'], { label: string; chip: string }> = {
  minor: { label: 'Minor', chip: 'bg-warn-soft text-warn' },
  major: { label: 'Major', chip: 'bg-down-soft text-down' },
  maintenance: { label: 'Maintenance', chip: 'bg-sky-soft text-ink' },
}

function Incidents({ incidents }: { incidents: Incident[] }) {
  const names = new Map(COMPONENTS.map((c) => [c.id, c.name]))
  return (
    <section aria-labelledby="incidents" className="pt-4">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 id="incidents" className="text-lg font-semibold tracking-[-0.02em] text-ink">
          Incidents
        </h2>
        <p className="font-mono text-xs text-muted">Last 14 days</p>
      </div>
      {incidents.length === 0 ? (
        <div className="card px-5 py-6 text-sm text-body sm:px-7">No incidents reported.</div>
      ) : (
        <ul className="space-y-3">
          {incidents.map((x) => {
            const imp = IMPACT[x.impact]
            const affected = x.components.map((c) => names.get(c)).filter(Boolean).join(', ')
            return (
              <li key={x.id} className="card px-5 py-5 sm:px-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${imp.chip}`}>{imp.label}</span>
                  {!x.resolvedAt && (
                    <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-medium text-white">Ongoing</span>
                  )}
                  <h3 className="font-medium text-ink">{x.title}</h3>
                </div>
                {x.body && <p className="mt-2 text-sm leading-relaxed text-body">{x.body}</p>}
                <p className="mt-3 font-mono text-[11px] text-muted">
                  {whenFmt.format(new Date(x.startedAt))} UTC
                  {x.resolvedAt ? ` – ${whenFmt.format(new Date(x.resolvedAt))} UTC` : ''}
                  {affected ? ` · ${affected}` : ''}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function Footer() {
  const link = 'text-sm text-white/60 transition-colors duration-200 hover:text-white'
  return (
    <footer className="border-t border-white/[0.06] bg-night text-white">
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Logo dark />
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/60">
            This page runs on Basekick: one app, one Postgres and a task every minute.{' '}
            <a href="https://basekick.ai" className="text-mint hover:text-white">
              Deploy yours
            </a>
            . Questions about an incident?{' '}
            <a href="https://basekick.ai/docs/support" className="text-mint hover:text-white">
              Contact support
            </a>
            .
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <a href="https://basekick.ai" className={link}>
              basekick.ai
            </a>
          </li>
          <li>
            <a href="https://basekick.ai/docs" className={link}>
              Docs
            </a>
          </li>
          <li>
            <a href="https://github.com/Basekick-Labs" className={link}>
              GitHub
            </a>
          </li>
        </ul>
      </div>
    </footer>
  )
}

function jsonLd(dateModified: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': 'https://status.basekick.ai/#page',
    url: 'https://status.basekick.ai/',
    name: 'Basekick status',
    description:
      'Live status and 90-day uptime for the Basekick control plane (API and dashboard) and every region it runs in, checked every minute.',
    inLanguage: 'en',
    dateModified,
    isPartOf: { '@type': 'WebSite', name: 'Basekick', url: 'https://basekick.ai' },
    publisher: {
      '@type': 'Organization',
      name: 'Basekick',
      url: 'https://basekick.ai',
      logo: 'https://basekick.ai/brand/basekick-app-icon.svg',
      sameAs: ['https://github.com/Basekick-Labs'],
    },
  }
}

function pct(r: number): string {
  const v = r * 100
  return `${v >= 99.995 ? '100' : v.toFixed(2)}%`
}
