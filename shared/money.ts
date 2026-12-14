/** Highest accepted amount: R$ 1.000.000,00. */
export const MAX_CENTS = 100_000_000

const PLAIN = /^\d+(?:,\d{1,2})?$/
const GROUPED = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/

/**
 * Reads a Brazilian real amount typed by the user ("180", "1.027,50", "R$ 45,00")
 * and returns integer cents, or null when it is not a valid amount from 0 to MAX_CENTS.
 */
export function parseBRL(text: string): number | null {
  const value = text.trim().replace(/^R\$\s*/, '')
  if (!PLAIN.test(value) && !GROUPED.test(value)) return null

  const [whole = '', fraction = ''] = value.replace(/\./g, '').split(',')
  if (whole.length > 9) return null

  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return cents <= MAX_CENTS ? cents : null
}

/** Formats integer cents as "R$ 1.027,50". */
export function formatBRL(cents: number): string {
  const whole = Math.trunc(cents / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const fraction = (cents % 100).toString().padStart(2, '0')
  return `R$ ${whole},${fraction}`
}

/** True for integer cents from 0 to MAX_CENTS. */
export function isValidCents(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_CENTS
}
