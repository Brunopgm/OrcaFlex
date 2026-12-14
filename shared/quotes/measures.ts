export const MIN_MEASURE_CM = 1
export const MAX_MEASURE_CM = 1000
export const MAX_QUANTITY = 999

export const MEASURE_MESSAGES = {
  required: 'Informe a medida.',
  format: 'Informe em metros, com até 2 casas decimais (ex.: 1,20).',
  range: 'A medida deve ficar entre 0,01 m e 10,00 m.'
} as const

export const QUANTITY_MESSAGES = {
  required: 'Informe a quantidade.',
  invalid: `A quantidade deve ser um número inteiro de 1 a ${MAX_QUANTITY}.`
} as const

export type Parsed<T> = { ok: true } & T | { ok: false, error: string }

/** Reads metres typed with a decimal comma ("1,20") as whole centimetres. */
export function parseMeasure(text: string): Parsed<{ cm: number }> {
  const value = text.trim()
  if (value === '') return { ok: false, error: MEASURE_MESSAGES.required }

  const match = /^(\d+)(?:,(\d{1,2}))?$/.exec(value)
  if (!match) return { ok: false, error: MEASURE_MESSAGES.format }

  const whole = match[1]!
  if (whole.length > 3) return { ok: false, error: MEASURE_MESSAGES.range }
  const cm = Number(whole) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  if (cm < MIN_MEASURE_CM || cm > MAX_MEASURE_CM) return { ok: false, error: MEASURE_MESSAGES.range }
  return { ok: true, cm }
}

/** Centimetres as metres with a decimal comma, e.g. 120 → "1,20". */
export function formatMeters(cm: number): string {
  return `${Math.trunc(cm / 100)},${String(cm % 100).padStart(2, '0')}`
}

/** Area in m² with 2 decimals (half up), e.g. "1,20 m²". */
export function areaLabel(widthCm: number, lengthCm: number): string {
  // cm² / 100 = hundredths of m²; add 50 before dividing to round half up.
  const hundredths = Math.floor((widthCm * lengthCm + 50) / 100)
  return `${formatMeters(hundredths)} m²`
}

/** Reads a whole quantity from 1 to 999. */
export function parseQuantity(text: string): Parsed<{ value: number }> {
  const value = text.trim()
  if (value === '') return { ok: false, error: QUANTITY_MESSAGES.required }
  if (!/^\d{1,3}$/.test(value)) return { ok: false, error: QUANTITY_MESSAGES.invalid }
  const quantity = Number(value)
  if (quantity < 1 || quantity > MAX_QUANTITY) return { ok: false, error: QUANTITY_MESSAGES.invalid }
  return { ok: true, value: quantity }
}
