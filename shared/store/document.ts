// CPF and CNPJ: Brazilian tax IDs of a person (11 digits) or a company (14 digits), with two
// check digits each. Stores may show either on their quotes.

const digitsOf = (text: string) => text.replace(/\D/g, '')

function checkDigit(digits: string, weights: number[]): number {
  const sum = weights.reduce((total, weight, index) => total + Number(digits[index]) * weight, 0)
  const rest = sum % 11
  return rest < 2 ? 0 : 11 - rest
}

export function isValidCpf(digits: string): boolean {
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false
  const first = checkDigit(digits, [10, 9, 8, 7, 6, 5, 4, 3, 2])
  const second = checkDigit(digits, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
  return Number(digits[9]) === first && Number(digits[10]) === second
}

export function isValidCnpj(digits: string): boolean {
  if (!/^\d{14}$/.test(digits) || /^(\d)\1{13}$/.test(digits)) return false
  const first = checkDigit(digits, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  const second = checkDigit(digits, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  return Number(digits[12]) === first && Number(digits[13]) === second
}

/** Digits of a valid CPF or CNPJ as typed (with or without dots, dashes, slash), or null. */
export function normalizeDocument(text: string): string | null {
  const digits = digitsOf(text)
  return isValidCpf(digits) || isValidCnpj(digits) ? digits : null
}

/** Mask while typing: up to 11 digits as CPF, more as CNPJ. */
export function maskDocument(text: string): string {
  const d = digitsOf(text).slice(0, 14)
  if (d.length <= 11) {
    return d
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4')
  }
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3/$4')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/, '$1.$2.$3/$4-$5')
}

/** "CPF 123.456.789-09" or "CNPJ 00.000.000/0001-91" for stored digits; '' for ''. */
export function documentLabel(digits: string): string {
  if (!digits) return ''
  return `${digits.length === 11 ? 'CPF' : 'CNPJ'} ${maskDocument(digits)}`
}

/** Mask a phone while typing: "(11) 9000", "(11) 90000-0001". */
export function maskPhone(text: string): string {
  const d = digitsOf(text).slice(0, 11)
  if (d.length < 3) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  const cut = d.length === 11 ? 7 : 6
  return `(${d.slice(0, 2)}) ${d.slice(2, cut)}-${d.slice(cut)}`
}
