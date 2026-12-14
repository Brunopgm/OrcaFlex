/**
 * Brazilian phone with area code: removes spaces, dashes, brackets and a leading +55 or 55,
 * then requires 10 or 11 digits. Returns those digits, or null when invalid.
 */
export function normalizePhone(text: string): string | null {
  let value = text.trim().replace(/[\s()-]/g, '')
  if (value.startsWith('+55')) value = value.slice(3)
  else if (/^55\d{10,11}$/.test(value)) value = value.slice(2)
  return /^\d{10,11}$/.test(value) ? value : null
}

/** "11900000001" → "(11) 90000-0001"; "1130000001" → "(11) 3000-0001". */
export function formatPhone(digits: string): string {
  const area = digits.slice(0, 2)
  const number = digits.slice(2)
  const split = number.length - 4
  return `(${area}) ${number.slice(0, split)}-${number.slice(split)}`
}

/** Simple shape check: something@domain.tld, without spaces. */
export function isValidEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim())
}
