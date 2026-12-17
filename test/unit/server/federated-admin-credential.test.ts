import { describe, expect, it, vi } from 'vitest'
import { federatedAdminCredential } from '../../../server/utils/federated-admin-credential'

describe('federatedAdminCredential', () => {
  it('maps the federated access token and expiry to the Firebase Admin credential shape', async () => {
    const client = {
      getAccessToken: vi.fn().mockResolvedValue({
        token: 'access-token',
        res: { data: { expireTime: new Date(Date.now() + 60_000).toISOString() } }
      })
    }

    const result = await federatedAdminCredential(client).getAccessToken()

    expect(result.access_token).toBe('access-token')
    expect(result.expires_in).toBeGreaterThan(0)
    expect(client.getAccessToken).toHaveBeenCalledOnce()
  })

  it('supports access token responses with expires_in', async () => {
    const credential = federatedAdminCredential({
      getAccessToken: vi.fn().mockResolvedValue({ token: 'access-token', res: { data: { expires_in: 3600 } } })
    })

    await expect(credential.getAccessToken()).resolves.toEqual({ access_token: 'access-token', expires_in: 3600 })
  })

  it('rejects incomplete or expired federated credentials', async () => {
    const noToken = federatedAdminCredential({ getAccessToken: vi.fn().mockResolvedValue({ token: null }) })
    await expect(noToken.getAccessToken()).rejects.toThrow('returned no access token')

    const expired = federatedAdminCredential({
      getAccessToken: vi.fn().mockResolvedValue({
        token: 'access-token',
        res: { data: { expireTime: new Date(Date.now() - 60_000).toISOString() } }
      })
    })
    await expect(expired.getAccessToken()).rejects.toThrow('invalid token expiry')
  })
})
