import { hasDatabase } from '@/lib/db'
import { runProbe } from '@/lib/probe'
import { fromBasekick } from '@/lib/task-auth'

// The probe task: POST /_basekick/probe, signed by Basekick, once a minute.
// The edge refuses /_basekick/ from the internet; the signature is checked
// anyway, as anything on the app's network could call it.
export async function POST(req: Request) {
  if (!fromBasekick(req, '/_basekick/probe')) return new Response('forbidden\n', { status: 403 })
  if (!hasDatabase()) return new Response('no database\n', { status: 503 })
  const checks = await runProbe()
  const summary = checks.map((c) => `${c.component}=${c.result}${c.status ? `(${c.status})` : ''}`).join(' ')
  return new Response(summary + '\n', { status: 200, headers: { 'Content-Type': 'text/plain' } })
}
