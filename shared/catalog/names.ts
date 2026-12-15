/** Name used for uniqueness checks: no surrounding spaces, no accents, lower case. */
export function normalizeName(name: string): string {
  return name.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

/** True when another entry (not `exceptId`) already has this name. */
export function isNameTaken(
  name: string,
  entries: readonly { id: string, name: string }[],
  exceptId?: string
): boolean {
  const wanted = normalizeName(name)
  return entries.some(entry => entry.id !== exceptId && normalizeName(entry.name) === wanted)
}

/** True when the name contains the search text, ignoring case, accents and surrounding spaces. */
export function matchesSearch(name: string, search: string): boolean {
  return normalizeName(name).includes(normalizeName(search))
}

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true })

/** Orders catalog entries by name as people read them (pt-BR, case and accents ignored, numbers by value). */
export function byName(a: { name: string }, b: { name: string }): number {
  return collator.compare(a.name.trim(), b.name.trim())
}
