import type { Credential } from 'firebase-admin/app'

interface FederatedAccessTokenResponse {
  token?: string | null
  res?: { data?: unknown } | null
}

interface FederatedAccessTokenClient {
  getAccessToken(): Promise<FederatedAccessTokenResponse>
}

/** Adapts Google's federated OAuth client to the credential shape Firebase Admin expects. */
export function federatedAdminCredential(client: FederatedAccessTokenClient): Credential {
  return {
    async getAccessToken() {
      const response = await client.getAccessToken()
      if (!response.token) throw new Error('Workload Identity Federation returned no access token.')

      const data: unknown = response.res?.data
      if (typeof data !== 'object' || data === null) {
        throw new Error('Workload Identity Federation returned no token expiry.')
      }

      const fields = data as Record<string, unknown>
      const expiresIn = typeof fields.expires_in === 'number'
        ? fields.expires_in
        : typeof fields.expireTime === 'string'
          ? Math.ceil((Date.parse(fields.expireTime) - Date.now()) / 1000)
          : 0

      if (!Number.isFinite(expiresIn) || expiresIn <= 0) {
        throw new Error('Workload Identity Federation returned an invalid token expiry.')
      }

      return { access_token: response.token, expires_in: expiresIn }
    }
  }
}
