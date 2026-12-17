import { LOGO_MAX_SIDE, LOGO_MESSAGES, LOGO_TYPES, MAX_LOGO_BYTES, base64Bytes, splitLogoDataUrl, type LogoType } from '#shared/store/logo'

/**
 * A picked file as the logo to upload: PNG or JPEG only, redrawn at most 400 × 400 px (which also
 * drops anything but the pixels), ≤ 150 KB. The server checks the result again.
 */
export async function resizeLogo(file: File): Promise<{ ok: true, dataUrl: string } | { ok: false, error: string }> {
  if (!LOGO_TYPES.includes(file.type as LogoType)) return { ok: false, error: LOGO_MESSAGES.type }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  }
  catch {
    return { ok: false, error: LOGO_MESSAGES.unreadable }
  }
  const scale = Math.min(1, LOGO_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) return { ok: false, error: LOGO_MESSAGES.unreadable }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  // PNG keeps transparency; a PNG still too big, or a JPEG, is tried as JPEG at lower quality.
  const attempts: [LogoType, number?][] = file.type === 'image/png' ? [['image/png'], ['image/jpeg', 0.9], ['image/jpeg', 0.75]] : [['image/jpeg', 0.9], ['image/jpeg', 0.75]]
  for (const [type, quality] of attempts) {
    const dataUrl = canvas.toDataURL(type, quality)
    const parts = splitLogoDataUrl(dataUrl)
    if (parts && base64Bytes(parts.base64) <= MAX_LOGO_BYTES) return { ok: true, dataUrl }
  }
  return { ok: false, error: LOGO_MESSAGES.tooBig }
}
