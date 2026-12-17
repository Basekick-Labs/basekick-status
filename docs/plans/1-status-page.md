# Status page at status.basekick.ai

## Goal

A public status page that looks like basekick.ai and reports:

- **Control plane:** the API (`api.basekick.ai`) and the dashboard (`cloud.basekick.ai`).
- **St. Louis region:** apps served through the edge. It is the only region today.

For each component the page shows its current state, uptime over 90 days with one bar per day, and any incident notes.

## Decision (owner, 2026-12-17)

**Everything runs on Basekick, as dogfood.** The coordinator recommended a Cloudflare Worker with D1, off-platform. The owner chose Basekick knowing the trade-off: a St. Louis outage takes down both the page and the checks. **obs-arc is not read:** it has no reachability series, and it stays internal (INV-092, INV-107).

## Shape

Project `status` (`prj_01ma2kj0qt0ac9m3xfyates2zt`) in the owner's org.

| Piece | What | Cost |
|---|---|---|
| App `status` | Next.js 16 (standalone) using basekick.ai's tokens, fonts, logo and header/footer treatment. It serves `/` (the page) and `/healthz`. | small plan |
| Postgres `status-db` (small) | `checks`, one row per check, and `incidents` | $5/mo |
| http task `probe`, `* * * * *` | Calls `POST /_basekick/probe` on the app, signed per `tasks.mdx` (HMAC over v1, app ID, POST, path, run ID, time; ±5 min; run IDs remembered for 10 min). The app runs the checks in parallel with a 10 s timeout each and writes the rows. | $1/mo |

### Checks

Each check runs once a minute. The targets are built in, with no env.

| Component | Request | "Up" means |
|---|---|---|
| API | `GET https://api.basekick.ai/v1/whoami`, no token | 401 (the API answered) |
| Dashboard | `GET https://cloud.basekick.ai/login` | 200 |
| Apps (St. Louis) | `GET https://<the app's own stl hostname>/healthz` through the public edge | 200 |

Each check has three results (coordinator, 2026-12-17):

- **up:** the expected status.
- **down:** a 5xx, a timeout, a TLS or connection error, or any other status. A 404 never counts as up.
- **unknown:** a 403, or a `cf-mitigated` header (Cloudflare challenged the probe). These minutes count as not measured, so a WAF change shows up as itself and never as an outage.

Every request sends `User-Agent: basekick-status/1` and records its latency. The St. Louis check covers the edge and the app together, so it can't tell an edge failure from an app failure. That is what "St. Louis is up" should mean.

### The page

- **Data:** every view reads a rollup cached in memory for 30 s, so a page view queries Postgres at most twice a minute.
- **Overall banner:** taken from the newest check of each component:
  - "All systems operational": every component up.
  - "Partial outage": some down.
  - "Major outage": all down.
  - "Some checks have no recent data": none down, some stale.
  - "No recent data": nothing measured.
- **Freshness:** a component whose newest check is older than 3 minutes shows "No recent data" (grey), never green.
- **90 days:** one bar per day for each component, with uptime = ok minutes / checked minutes. A day without checks is "no data" (grey). Its tooltip says how many minutes were measured (for example "1,380 of 1,440 minutes checked"), so a gap never reads as uptime.
- **History:** it starts on the day the checks start, with no backfill.
- **Incidents:** rows in `incidents` (title, body, impact, start, end, components), written by the owner or the coordinator with `psql`. The page lists the last 14 days. With no rows, it shows "No incidents reported".
- **Labels:** public labels are "Control plane", "API", "Dashboard", "St. Louis" and "Apps". No host names, IPs or internal hostnames appear anywhere.
- **Retention:** each probe call deletes `checks` rows older than 95 days. That caps the table at about 410k rows: 3 a minute for 95 days.

## Deploy

1. **Repo:** a public `Basekick-Labs/basekick-status`, since `app deploy --repo` is public-only today. It holds no secrets or infrastructure details. Created after the owner OKs it.
2. **Order:**
   1. `app create` from a public listening image, then `app deploy --repo`.
   2. `db create` `status-db`.
   3. `db attach` it as `DATABASE_URL`.
   4. `task create` `probe`.

   Each step is a dry run first.
3. **Fixtures:** none in production. The page renders only real checks. A local `STATUS_FIXTURE=1` exists for development screenshots only.
4. **Domain:** `domain_add status.basekick.ai` is refused by design: no org, ours included, may claim a basekick.ai or basekick.dev name (`ourDomain` in bkapi's `internal/apps/domains.go`). The coordinator ruled out widening that guard. **The owner's call (2026-12-17): a Cloudflare redirect for now.** The real path is decided later; the coordinator recommends a small free Worker that proxies the app and serves the last good page when St. Louis is down.

## What the owner clicks in Cloudflare (basekick.ai zone, free plan)

1. **DNS → Add record:**
   - Type `AAAA`, name `status`, IPv6 `100::`, **Proxied** (orange cloud).
   - The address is a placeholder that never receives traffic: the rule below answers first.
2. **Rules → Redirect Rules → Create rule** ("status page"):
   - **When:** custom filter expression, `http.host eq "status.basekick.ai"`.
   - **Then:**
     - Dynamic, expression `concat("https://status-8qit.stl.basekick.dev", http.request.uri.path)`.
     - Status **302**: temporary, so browsers don't keep it once the real path lands.
     - **Preserve query string** on.
3. **Check:** `curl -sI https://status.basekick.ai/` should answer 302 with `location: https://status-8qit.stl.basekick.dev/`.

## Deployed (2026-12-17)

- **App:** `status` (`app_01ma2m1d6qzf6n47jr1ttzdpvs`), small, built from this repo. Its URL is https://status-8qit.stl.basekick.dev.
- **Database:** `status-db` (`db_01ma2m1e5py36grhn5xg0qvxvb`), small, internal only, attached as `DATABASE_URL`.
- **Task:** `probe` (`tsk_01ma2mb8w160kawqjd19xb3y83`), `* * * * *`, http. Its first run at 18:32Z succeeded with 200.

## Out of scope

- Probes from a second vantage point.
- Subscriptions, email or RSS.
- An incident admin UI.
- Database and build components.
