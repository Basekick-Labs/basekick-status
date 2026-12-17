# status.basekick.ai

Basekick's public status page. It runs on Basekick as an app, a small Postgres and an http task.

- **What it checks, every minute:**
  - The control plane: the API (`api.basekick.ai`) and the dashboard (`cloud.basekick.ai`).
  - Each region (St. Louis today): this app's own public hostname, through the region's edge.
- **What it shows:** each component's current state and 90 days of daily uptime. A day without checks shows as "no data", never as uptime.
- **Incidents:** rows in the `incidents` table, written by hand:

```sql
INSERT INTO incidents (title, body, impact, components, started_at)
VALUES ('Slow deploys in St. Louis', 'What happened, in plain words.', 'minor', '{stl-apps}', now());
-- resolve it
UPDATE incidents SET resolved_at = now() WHERE id = 1;
```

`impact` is `minor`, `major` or `maintenance`. `components` are `api`, `dashboard` and `stl-apps`.

## Adding a region

1. Deploy a small app in the new region that serves `/healthz` with a 200. This app's image works.
2. Add one entry to `REGIONS` in `lib/components.ts`: its ID, name, location, and the env variable holding that app's URL.
3. Set that variable on this app.

The page gets a new group with its own Apps row. The check ID is `<region>-apps`, and stored rows are keyed by it.

## Build yours on Basekick

This page is a small Next.js app, a Postgres and a task that runs every minute. Your coding agent can ship the same on Basekick: apps, Postgres and scheduled tasks, from the CLI or its MCP server.

**[Get early access at basekick.ai](https://basekick.ai/#early-access)**, then read [the docs](https://basekick.ai/docs) to deploy your first app.

## Run locally

```sh
npm install
STATUS_FIXTURE=1 npm run dev   # invented data, for the look; never in production
```

## Environment

| Variable | Set by |
|---|---|
| `DATABASE_URL` | `basekick db attach` |
| `STATUS_APPS_URL` | the app's own public URL, for the St. Louis check (each region names its variable in `REGIONS`) |
| `BASEKICK_TASK_SECRET`, `BASEKICK_APP_ID` | Basekick, at each deploy; they verify the probe task's calls |

The probe task: `POST /_basekick/probe`, schedule `* * * * *`.
