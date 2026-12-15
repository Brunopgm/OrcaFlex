// Vercel's OIDC token (ADR 0006): a short-lived JWT, signed by Vercel, that names this Vercel
// project and environment. Google exchanges it for access (Workload Identity Federation), so no
// service-account key exists. Vercel sends it with every request in `x-vercel-oidc-token` (or sets
// VERCEL_OIDC_TOKEN). It identifies the deployment, not a person, so the latest one serves every
// request. Like any credential, it is never logged.

let latest: string | undefined

/** Called by the API middleware with the header of each request. */
export function rememberVercelOidcToken(value: string | undefined): void {
  if (value) latest = value
}

/** The subject token for the Google token exchange. */
export async function vercelOidcToken(): Promise<string> {
  const token = latest ?? process.env.VERCEL_OIDC_TOKEN
  if (!token) {
    throw new Error('No Vercel OIDC token: turn on OIDC Federation in the Vercel project (Settings → Security).')
  }
  return token
}

/** For tests only. */
export function forgetVercelOidcTokenForTests(): void {
  latest = undefined
}
