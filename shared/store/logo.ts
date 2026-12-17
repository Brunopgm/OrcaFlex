// Store logo rules (docs/features/10-store-profile-and-quote-pdf.md). PNG or JPEG only: SVG can
// carry scripts. The browser resizes the picture before sending; the server checks it again.

export const LOGO_TYPES = ['image/png', 'image/jpeg'] as const
export type LogoType = typeof LOGO_TYPES[number]

/** Longest side after resizing in the browser. */
export const LOGO_MAX_SIDE = 400
/** Largest logo accepted, after resizing (decoded bytes). */
export const MAX_LOGO_BYTES = 150 * 1024

export const LOGO_MESSAGES = {
  type: 'Use uma imagem PNG ou JPG.',
  tooBig: 'A imagem é grande demais. Use uma menor.',
  unreadable: 'Não foi possível ler essa imagem. Tente outra.',
  unavailable: 'O envio de logo ainda não está disponível. Os outros dados podem ser salvos normalmente.'
} as const

/** The image type from the first bytes (magic numbers), or null when not PNG or JPEG. */
export function sniffLogoType(bytes: Uint8Array): LogoType | null {
  const png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]
  if (bytes.length >= png.length && png.every((byte, index) => bytes[index] === byte)) return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg'
  return null
}

const DATA_URL = /^data:(image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/

/** Splits a `data:image/png|jpeg;base64,…` URL; null for any other shape. */
export function splitLogoDataUrl(dataUrl: string): { type: LogoType, base64: string } | null {
  const match = DATA_URL.exec(dataUrl)
  return match ? { type: match[1] as LogoType, base64: match[2]! } : null
}

/** Decoded size of a base64 text, without decoding it. */
export function base64Bytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.floor(base64.length * 3 / 4) - padding
}
