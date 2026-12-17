// Each region check reads its app through the public edge every minute:
// keep the body tiny.
export function GET() {
  return new Response('ok\n', { headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } })
}
