import { seedStorageCredentialsForDealerOrg } from '../lib/seedStorageCredentials'

const TENANT = '11111111-1111-4111-8111-111111111111'
const ROOT_ORG = '22222222-2222-4222-8222-222222222222'
const DEALER_ORG = '33333333-3333-4333-8333-333333333333'

function makeContainer(store: Record<string, Record<string, unknown> | null>, opts: { saveThrows?: boolean } = {}) {
  const save = jest.fn(async (_id: string, creds: Record<string, unknown>, scope: { organizationId: string }) => {
    if (opts.saveThrows) throw new Error('boom')
    store[scope.organizationId] = creds
  })
  const resolve = jest.fn(async (_id: string, scope: { tenantId: string; organizationId: string }) => {
    if (scope.tenantId !== TENANT) return null
    return store[scope.organizationId] ?? null
  })
  return { container: { resolve: () => ({ resolve, save }) }, save, resolve }
}

describe('seedStorageCredentialsForDealerOrg', () => {
  it('copies the marketplace org credentials to the dealer org within the same tenant', async () => {
    const store = { [ROOT_ORG]: { bucket: 'b', accessKeyId: 'k' } } as Record<string, Record<string, unknown> | null>
    const { container, save } = makeContainer(store)
    const result = await seedStorageCredentialsForDealerOrg(container, {
      tenantId: TENANT, sourceOrganizationId: ROOT_ORG, dealerOrganizationId: DEALER_ORG,
    })
    expect(result).toEqual({ status: 'copied' })
    expect(save).toHaveBeenCalledWith('storage_s3', { bucket: 'b', accessKeyId: 'k' }, { tenantId: TENANT, organizationId: DEALER_ORG })
  })

  it('never overwrites credentials the dealer org already has', async () => {
    const store = { [ROOT_ORG]: { bucket: 'b' }, [DEALER_ORG]: { bucket: 'own' } } as Record<string, Record<string, unknown> | null>
    const { container, save } = makeContainer(store)
    const result = await seedStorageCredentialsForDealerOrg(container, {
      tenantId: TENANT, sourceOrganizationId: ROOT_ORG, dealerOrganizationId: DEALER_ORG,
    })
    expect(result).toEqual({ status: 'skipped', reason: 'already-configured' })
    expect(save).not.toHaveBeenCalled()
  })

  it('skips when the marketplace org has no credentials', async () => {
    const { container, save } = makeContainer({})
    const result = await seedStorageCredentialsForDealerOrg(container, {
      tenantId: TENANT, sourceOrganizationId: ROOT_ORG, dealerOrganizationId: DEALER_ORG,
    })
    expect(result).toEqual({ status: 'skipped', reason: 'no-source-credentials' })
    expect(save).not.toHaveBeenCalled()
  })

  it('skips without a source organization or when source equals target', async () => {
    const { container, save } = makeContainer({ [ROOT_ORG]: { bucket: 'b' } })
    expect(await seedStorageCredentialsForDealerOrg(container, { tenantId: TENANT, sourceOrganizationId: null, dealerOrganizationId: DEALER_ORG }))
      .toEqual({ status: 'skipped', reason: 'no-source-organization' })
    expect(await seedStorageCredentialsForDealerOrg(container, { tenantId: TENANT, sourceOrganizationId: ROOT_ORG, dealerOrganizationId: ROOT_ORG }))
      .toEqual({ status: 'skipped', reason: 'same-organization' })
    expect(save).not.toHaveBeenCalled()
  })

  it('skips when the credentials service is not registered', async () => {
    const container = { resolve: () => { throw new Error('not registered') } }
    const result = await seedStorageCredentialsForDealerOrg(container, {
      tenantId: TENANT, sourceOrganizationId: ROOT_ORG, dealerOrganizationId: DEALER_ORG,
    })
    expect(result).toEqual({ status: 'skipped', reason: 'service-unavailable' })
  })

  it('does not throw on failure and logs no tenant or organization identifiers', async () => {
    const { container } = makeContainer({ [ROOT_ORG]: { bucket: 'b' } }, { saveThrows: true })
    const log = jest.fn()
    const result = await seedStorageCredentialsForDealerOrg(
      container,
      { tenantId: TENANT, sourceOrganizationId: ROOT_ORG, dealerOrganizationId: DEALER_ORG },
      log,
    )
    expect(result).toEqual({ status: 'failed' })
    const logged = String(log.mock.calls[0][0])
    expect(logged).not.toContain(TENANT)
    expect(logged).not.toContain(ROOT_ORG)
    expect(logged).not.toContain(DEALER_ORG)
  })
})
