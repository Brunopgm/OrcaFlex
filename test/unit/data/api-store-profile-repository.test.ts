import { describe, expect, it, vi } from 'vitest'
import { createApiClient, type Fetch } from '~/data/api-client'
import { createApiStoreProfileRepository } from '~/data/api-store-profile-repository'

// Store profile repository with a fake fetch. Fictitious store data only.

type Reply = { status: number, body?: unknown }

function setup(replies: Reply[]) {
  const calls: Array<{ url: string, method: string, body?: unknown }> = []
  const fetch: Fetch = vi.fn(async (url, init) => {
    calls.push({ url, method: init.method, body: init.body === undefined ? undefined : JSON.parse(init.body) })
    const reply = replies.shift()!
    return { status: reply.status, text: async () => (reply.body === undefined ? '' : JSON.stringify(reply.body)) }
  })
  return { calls, repository: createApiStoreProfileRepository(createApiClient({ fetch, idToken: async () => 'a.b.c' })) }
}

const profile = { displayName: 'Loja Exemplo', document: '', phone: '', email: '', address: '', website: '', validityDays: 7, defaultNotes: '', pdfColor: 'teal', hasLogo: false, revision: 2 }
const { hasLogo: _h, revision: _r, ...input } = profile

describe('store profile repository', () => {
  it('loads the profile and saves it with its revision', async () => {
    const { calls, repository } = setup([{ status: 200, body: { profile, logoUploads: true } }, { status: 200, body: { ...profile, revision: 3 } }])
    expect(await repository.load()).toEqual({ status: 'ok', view: { profile, logoUploads: true } })
    expect(await repository.save(input as never, 2)).toEqual({ ok: true, value: { ...profile, revision: 3 } })
    expect(calls[1]).toEqual({ url: '/api/store/profile', method: 'PUT', body: { ...input, revision: 2 } })
  })

  it('passes field errors, conflicts and lost access on', async () => {
    const { repository } = setup([
      { status: 400, body: { reason: 'invalid', errors: { document: 'Informe um CPF ou CNPJ válido.' } } },
      { status: 409, body: { reason: 'conflict' } },
      { status: 403, body: { reason: 'forbidden' } },
      { status: 403, body: { reason: 'forbidden' } }
    ])
    expect(await repository.save(input as never, 2)).toEqual({ ok: false, reason: 'invalid', errors: { document: 'Informe um CPF ou CNPJ válido.' } })
    expect(await repository.save(input as never, 2)).toEqual({ ok: false, reason: 'conflict' })
    expect(await repository.save(input as never, 2)).toEqual({ ok: false, reason: 'forbidden' })
    expect(await repository.load()).toEqual({ status: 'forbidden', view: null })
  })

  it('uploads and loads the logo, and reports storage not configured', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgo='
    const { calls, repository } = setup([
      { status: 503, body: { reason: 'logoUnavailable' } },
      { status: 200, body: { ...profile, hasLogo: true, revision: 3 } },
      { status: 200, body: { dataUrl: png } },
      { status: 200, body: { dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' } },
      { status: 404, body: { reason: 'notFound' } }
    ])
    expect(await repository.uploadLogo(png)).toEqual({ ok: false, reason: 'logoUnavailable' })
    expect(await repository.uploadLogo(png)).toEqual({ ok: true, value: { ...profile, hasLogo: true, revision: 3 } })
    expect(calls[1]).toEqual({ url: '/api/store/logo', method: 'PUT', body: { dataUrl: png } })
    expect(await repository.loadLogo()).toBe(png)
    // Never anything but a PNG/JPEG data URL as an image source.
    expect(await repository.loadLogo()).toBeNull()
    expect(await repository.loadLogo()).toBeNull()
  })
})
