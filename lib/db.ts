import 'server-only'
import { Pool } from 'pg'

/**
 * Postgres: `checks` (one row per component per probe run) and `incidents`
 * (written by hand with psql). The tables are made on first use.
 */

let pool: Pool | null = null
let ready: Promise<void> | null = null

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL)
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS checks (
  component  text        NOT NULL,
  at         timestamptz NOT NULL,
  result     text        NOT NULL CHECK (result IN ('up', 'down', 'unknown')),
  status     integer,
  latency_ms integer,
  error      text,
  PRIMARY KEY (component, at)
);
CREATE TABLE IF NOT EXISTS incidents (
  id          bigserial   PRIMARY KEY,
  title       text        NOT NULL,
  body        text        NOT NULL DEFAULT '',
  impact      text        NOT NULL DEFAULT 'minor' CHECK (impact IN ('minor', 'major', 'maintenance')),
  components  text[]      NOT NULL DEFAULT '{}',
  started_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
`

export async function db(): Promise<Pool> {
  if (!pool) {
    // The attached URL carries sslmode and the CA, as db attach writes it.
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4, idleTimeoutMillis: 30_000 })
    pool.on('error', (err) => console.error('pg pool:', err.message))
  }
  if (!ready) {
    ready = pool.query(SCHEMA).then(
      () => undefined,
      (err) => {
        ready = null
        throw err
      },
    )
  }
  await ready
  return pool
}
