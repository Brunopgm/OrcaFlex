import { afterEach, describe, expect, it } from 'vitest'
import { IdentityPoolClient } from 'google-auth-library'
import { activeFederation, federationClientOptions, parseFederation } from '../../../server/utils/federation'
import { forgetVercelOidcTokenForTests, rememberVercelOidcToken, vercelOidcToken } from '../../../server/utils/vercel-oidc'
import { FirestoreConfigError, getFirestoreFor, resetFirestoreForTests } from '../../../server/utils/firestore'

const config = {
  projectNumber: '123456789012',
  poolId: 'vercel',
  providerId: 'vercel-oidc',
  serviceAccount: 'orcaflex-server@demo-orcaflex.iam.gserviceaccount.com'
}
const empty = { projectNumber: '', poolId: '', providerId: '', serviceAccount: '' }

describe('parseFederation', () => {
  it('is absent when nothing is set (emulators, or a local key file)', () => {
    expect(parseFederation(empty)).toBeUndefined()
    expect(parseFederation(undefined)).toBeUndefined()
  })

  it('accepts the project number as Nuxt passes it: a number, not text', () => {
    // Nuxt turns numeric environment variables into numbers.
    expect(parseFederation({ ...config, projectNumber: 123456789012 })).toEqual(config)
    expect(() => parseFederation({ ...config, projectNumber: 1.5 })).toThrow(/PROJECT_NUMBER/)
  })

  it('reads a complete configuration, trimmed', () => {
    expect(parseFederation({ ...config, poolId: ' vercel ' })).toEqual(config)
  })

  it('names the variables that are missing from a partial configuration', () => {
    expect(() => parseFederation({ ...empty, projectNumber: '123456789012' })).toThrow(FirestoreConfigError)
    expect(() => parseFederation({ ...config, providerId: '' })).toThrow(/NUXT_FIREBASE_FEDERATION_PROVIDER_ID/)
  })

  it.each([
    ['a project id instead of the project number', { projectNumber: 'orca-flex-dev' }, /PROJECT_NUMBER/],
    ['a pool id with capitals', { poolId: 'Vercel' }, /POOL_ID/],
    ['a provider id that is too short', { providerId: 'abc' }, /PROVIDER_ID/],
    ['a user email instead of a service account', { serviceAccount: 'maria@example.com' }, /SERVICE_ACCOUNT/]
  ])('refuses %s', (_label, change, message) => {
    expect(() => parseFederation({ ...config, ...change })).toThrow(message)
  })
})

describe('activeFederation', () => {
  it('uses federation on Vercel', () => {
    expect(activeFederation(config, { VERCEL: '1' })).toEqual(config)
  })

  it('ignores the settings elsewhere, with a warning, so local runs use your own Google login', () => {
    const warnings: string[] = []
    expect(activeFederation(config, {}, message => warnings.push(message))).toBeUndefined()
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toMatch(/only on Vercel/)
  })

  it('stays quiet when nothing is set', () => {
    const warnings: string[] = []
    expect(activeFederation(empty, {}, message => warnings.push(message))).toBeUndefined()
    expect(warnings).toEqual([])
  })

  it('ignores even partial or malformed settings off Vercel, so they never block local work', () => {
    const warnings: string[] = []
    expect(activeFederation({ ...config, poolId: '' }, {}, message => warnings.push(message))).toBeUndefined()
    expect(activeFederation({ ...config, poolId: 'Bad Id' }, {}, message => warnings.push(message))).toBeUndefined()
    expect(warnings).toHaveLength(2)
  })

  it('refuses partial settings on Vercel', () => {
    expect(() => activeFederation({ ...config, poolId: '' }, { VERCEL: '1' })).toThrow(FirestoreConfigError)
  })
})

describe('federationClientOptions', () => {
  it('exchanges the Vercel token through the pool, then acts as the service account', () => {
    const options = federationClientOptions(config, async () => 'token')
    expect(options).toMatchObject({
      type: 'external_account',
      audience: '//iam.googleapis.com/projects/123456789012/locations/global/workloadIdentityPools/vercel/providers/vercel-oidc',
      subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
      token_url: 'https://sts.googleapis.com/v1/token',
      service_account_impersonation_url: 'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/orcaflex-server@demo-orcaflex.iam.gserviceaccount.com:generateAccessToken'
    })
    expect(() => new IdentityPoolClient(options)).not.toThrow()
  })

  it('asks the supplier for the token', async () => {
    const options = federationClientOptions(config, async () => 'the-token')
    expect(await options.subject_token_supplier.getSubjectToken({ audience: '', subjectTokenType: '' })).toBe('the-token')
  })
})

describe('Vercel OIDC token', () => {
  afterEach(() => {
    forgetVercelOidcTokenForTests()
    delete process.env.VERCEL_OIDC_TOKEN
  })

  it('uses the latest token Vercel sent with a request', async () => {
    rememberVercelOidcToken('first')
    rememberVercelOidcToken(undefined)
    rememberVercelOidcToken('second')
    expect(await vercelOidcToken()).toBe('second')
  })

  it('falls back to VERCEL_OIDC_TOKEN', async () => {
    process.env.VERCEL_OIDC_TOKEN = 'from-env'
    expect(await vercelOidcToken()).toBe('from-env')
  })

  it('explains a missing token (OIDC federation off in Vercel)', async () => {
    await expect(vercelOidcToken()).rejects.toThrow(/OIDC/)
  })
})

describe('getFirestoreFor with federation', () => {
  afterEach(async () => {
    await resetFirestoreForTests()
  })

  it('creates the client once (it connects lazily)', () => {
    const first = getFirestoreFor('demo-orcaflex', config)
    expect(getFirestoreFor('demo-orcaflex', config)).toBe(first)
  })

  it('refuses to switch project once created', () => {
    getFirestoreFor('demo-orcaflex', config)
    expect(() => getFirestoreFor('orca-flex', config)).toThrow(/already initialised/)
  })
})
