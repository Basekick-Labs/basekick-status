import { OG_SIZE, renderOgImage } from '@/lib/og'

export const alt = 'Basekick status: the control plane and the St. Louis region, checked every minute.'
export const size = OG_SIZE
export const contentType = 'image/png'

export default function OpengraphImage() {
  return renderOgImage()
}
