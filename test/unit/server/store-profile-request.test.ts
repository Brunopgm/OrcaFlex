import { describe, expect, it } from 'vitest'
import { LOGO_MESSAGES, MAX_LOGO_BYTES } from '#shared/store/logo'
import { decodeLogo, logoDataUrl } from '../../../server/store/logo'
import { bucketLogoStorage, logoObjectName, type BucketLike } from '../../../server/store/logo-storage'
import { parseLogoUpload, parseProfileUpdate } from '../../../server/store/request'

// Fictitious store data only.
const body = (overrides: Record<string, unknown> = {}) => ({
  displayName: 'Loja Exemplo',
  document: '',
  phone: '',
  email: '',
  address: '',
  website: '',
  validityDays: 7,
  defaultNotes: '',
  pdfColor: 'teal',
  revision: 0,
  ...overrides
})

const PNG = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3])
const pngUrl = `data:image/png;base64,${PNG.toString('base64')}`

describe('parseProfileUpdate', () => {
  it('reads every field and the revision', () => {
    const { revision, ...input } = body({ revision: 4 })
    expect(parseProfileUpdate(body({ revision: 4 }))).toEqual({ ok: true, value: { input, revision } })
  })

  it.each([
    ['an unknown key', body({ hasLogo: true })],
    ['a missing key', (({ website: _w, ...rest }) => rest)(body())],
    ['a number as text', body({ phone: 11900000000 })],
    ['days as text', body({ validityDays: '7' })],
    ['an unknown colour', body({ pdfColor: 'pink' })],
    ['a negative revision', body({ revision: -1 })],
    ['a huge text', body({ defaultNotes: 'x'.repeat(2001) })],
    ['no body', undefined]
  ])('refuses %s', (_label, value) => {
    expect(parseProfileUpdate(value).ok).toBe(false)
  })
})

describe('logo uploads', () => {
  it('accepts PNG bytes declared as PNG', () => {
    const logo = decodeLogo(pngUrl)
    expect(logo).toEqual({ ok: true, value: { bytes: PNG, type: 'image/png' } })
    expect(logoDataUrl((logo as { value: never }).value)).toBe(pngUrl)
  })

  it.each([
    ['SVG', `data:image/svg+xml;base64,${Buffer.from('<svg></svg>').toString('base64')}`, LOGO_MESSAGES.type],
    ['SVG renamed as PNG', `data:image/png;base64,${Buffer.from('<svg onload="x()"></svg>').toString('base64')}`, LOGO_MESSAGES.type],
    ['JPEG bytes declared as PNG', `data:image/png;base64,${Buffer.from([0xFF, 0xD8, 0xFF, 0]).toString('base64')}`, LOGO_MESSAGES.type],
    ['a link', 'https://example.com/logo.png', LOGO_MESSAGES.type],
    ['a picture over 150 KB', `data:image/png;base64,${Buffer.concat([PNG, Buffer.alloc(MAX_LOGO_BYTES)]).toString('base64')}`, LOGO_MESSAGES.tooBig]
  ])('refuses %s', (_label, dataUrl, error) => {
    expect(decodeLogo(dataUrl)).toEqual({ ok: false, error })
  })

  it('parses only { dataUrl }', () => {
    expect(parseLogoUpload({ dataUrl: pngUrl })).toEqual({ ok: true, value: pngUrl })
    expect(parseLogoUpload({ dataUrl: pngUrl, extra: 1 }).ok).toBe(false)
    expect(parseLogoUpload({ dataUrl: 1 }).ok).toBe(false)
  })
})

describe('bucketLogoStorage', () => {
  function fakeBucket() {
    const files = new Map<string, { data: Buffer, contentType: string }>()
    const bucket: BucketLike = {
      file: name => ({
        save: async (data, options) => { files.set(name, { data, contentType: options.contentType }) },
        download: async () => [files.get(name)!.data],
        getMetadata: async () => [{ contentType: files.get(name)?.contentType }],
        delete: async () => { files.delete(name) },
        exists: async () => [files.has(name)]
      })
    }
    return { bucket, files }
  }

  it('keeps one logo per store, private, and removes it', async () => {
    const { bucket, files } = fakeBucket()
    const storage = bucketLogoStorage(bucket)
    expect(await storage.load('loja-a')).toBeNull()
    await storage.save('loja-a', { bytes: PNG, type: 'image/png' })
    expect([...files.keys()]).toEqual([logoObjectName('loja-a')])
    expect(await storage.load('loja-a')).toEqual({ bytes: PNG, type: 'image/png' })
    expect(await storage.load('loja-b')).toBeNull()
    await storage.remove('loja-a')
    expect(files.size).toBe(0)
    expect(() => logoObjectName('')).toThrow()
  })
})
