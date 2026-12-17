import { base64Bytes, LOGO_MESSAGES, MAX_LOGO_BYTES, sniffLogoType, splitLogoDataUrl } from '#shared/store/logo'
import type { StoredLogo } from './logo-storage'

/** A data URL as uploaded → the logo to store, or the message to show. PNG/JPEG bytes only, ≤ 150 KB. */
export function decodeLogo(dataUrl: string): { ok: true, value: StoredLogo } | { ok: false, error: string } {
  const parts = splitLogoDataUrl(dataUrl)
  if (!parts) return { ok: false, error: LOGO_MESSAGES.type }
  if (base64Bytes(parts.base64) > MAX_LOGO_BYTES) return { ok: false, error: LOGO_MESSAGES.tooBig }
  const bytes = Buffer.from(parts.base64, 'base64')
  // The declared type must match the bytes: a renamed SVG or HTML file is refused.
  if (sniffLogoType(bytes) !== parts.type) return { ok: false, error: LOGO_MESSAGES.type }
  return { ok: true, value: { bytes, type: parts.type } }
}

export function logoDataUrl(logo: StoredLogo): string {
  return `data:${logo.type};base64,${logo.bytes.toString('base64')}`
}
