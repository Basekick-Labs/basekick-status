import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const geist = Geist({ subsets: ['latin', 'latin-ext'], variable: '--font-geist', display: 'swap' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' })
// The wordmark face, per the brand: JetBrains Mono Bold, logo only.
const wordmark = JetBrains_Mono({ subsets: ['latin'], weight: '700', variable: '--font-jetbrains-wordmark', display: 'swap' })

const SITE = 'https://status.basekick.ai'
const TITLE = 'Basekick status'
const DESCRIPTION =
  'Is Basekick up? Live status and 90-day uptime for the Basekick control plane (API and dashboard) and the St. Louis region, checked every minute.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: 'Basekick status',
  keywords: ['Basekick status', 'Basekick uptime', 'Basekick outage', 'is Basekick down', 'Basekick incidents'],
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  icons: { icon: '/brand/favicon.svg' },
  openGraph: {
    title: TITLE,
    description: 'The control plane and the St. Louis region, checked every minute.',
    url: SITE,
    siteName: 'Basekick',
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: 'The control plane and the St. Louis region, checked every minute.',
  },
}

export const viewport: Viewport = { themeColor: '#f8faf7' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${wordmark.variable}`}>
      <body className="flex min-h-screen flex-col overflow-x-clip">{children}</body>
    </html>
  )
}
