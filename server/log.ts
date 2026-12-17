/**
 * What may be logged about an unexpected error: its name and code only. Messages are left out
 * because Firestore and other libraries quote document paths in them, and member documents are
 * keyed by email (personal data, never logged: CLAUDE.md).
 */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown error'
  const code = (error as { code?: unknown }).code
  return typeof code === 'string' || typeof code === 'number' ? `${error.name} (code ${code})` : error.name
}
