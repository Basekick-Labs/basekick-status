import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: 'https://status.basekick.ai/', changeFrequency: 'always', priority: 1 }]
}
