import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/_basekick/', '/healthz'] },
    sitemap: 'https://status.basekick.ai/sitemap.xml',
    host: 'https://status.basekick.ai',
  }
}
