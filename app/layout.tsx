import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const geist = Geist({ subsets: ['latin', 'latin-ext'], variable: '--font-geist', display: 'swap' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' })
// The wordmark face, per the brand: JetBrains Mono Bold, logo only.
const wordmark = JetBrains_Mono({ subsets: ['latin'], weight: '700', variable: '--font-jetbrains-wordmark', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL('https://status.basekick.ai'),
  title: 'Basekick status',
  description: 'Is Basekick up? The control plane and the St. Louis region, checked every minute.',
  icons: { icon: '/brand/favicon.svg' },
  openGraph: {
    title: 'Basekick status',
    description: 'The control plane and the St. Louis region, checked every minute.',
    url: 'https://status.basekick.ai',
    siteName: 'Basekick',
    type: 'website',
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
