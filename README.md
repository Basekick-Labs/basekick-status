# status.basekick.ai

Basekick's public status page. It runs on Basekick as an app, a small Postgres and an http task.

- **What it checks, every minute:**
  - The control plane: the API (`api.basekick.ai`) and the dashboard (`cloud.basekick.ai`).
  - The St. Louis region: this app's own public hostname, through the edge.
- **What it shows:** each component's current state and 90 days of daily uptime. A day without checks shows as "no data", never as uptime.
- **Incidents:** rows in the `incidents` table, written by hand:

```sql
INSERT INTO incidents (title, body, impact, components, started_at)
VALUES ('Slow deploys in St. Louis', 'What happened, in plain words.', 'minor', '{stl-apps}', now());
-- resolve it
UPDATE incidents SET resolved_at = now() WHERE id = 1;
```

`impact` is `minor`, `major` or `maintenance`. `components` are `api`, `dashboard` and `stl-apps`.

## Run locally

```sh
npm install
STATUS_FIXTURE=1 npm run dev   # invented data, for the look; never in production
```

## Environment

| Variable | Set by |
|---|---|
| `DATABASE_URL` | `basekick db attach` |
| `STATUS_APPS_URL` | the app's own public URL, for the St. Louis check |
| `BASEKICK_TASK_SECRET`, `BASEKICK_APP_ID` | Basekick, at each deploy; they verify the probe task's calls |

The probe task: `POST /_basekick/probe`, schedule `* * * * *`.
