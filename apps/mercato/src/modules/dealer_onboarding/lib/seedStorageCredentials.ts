/**
 * New dealer organizations are created fresh under the platform tenant, and Open
 * Mercato resolves integration credentials strictly per (tenant, organization).
 * The `storage_s3` credentials (bucket + keys) are only configured for the
 * marketplace (root) organization, so a dealer organization has NO S3 settings
 * and every KYC upload fails with "No value provided for input HTTP label: Bucket".
 *
 * At registration time we copy the marketplace organization's `storage_s3`
 * credentials to the new dealer organization, inside the SAME tenant. Nothing
 * crosses a tenant boundary: both scopes carry the tenant derived from the
 * resolved marketplace organization, never from the request payload.
 *
 * Best effort: a failure here must not block registration (the application is
 * still recorded); it is logged without any tenant/organization identifiers
 * and the operator can re-run the copy later.
 */

export const STORAGE_INTEGRATION_ID = 'storage_s3'

type CredentialsScope = { tenantId: string; organizationId: string }

type CredentialsServiceLike = {
  resolve(integrationId: string, scope: CredentialsScope): Promise<Record<string, unknown> | null>
  save(integrationId: string, credentials: Record<string, unknown>, scope: CredentialsScope): Promise<void>
}

type ContainerLike = { resolve<T = unknown>(name: string): T }

export type SeedStorageCredentialsResult =
  | { status: 'copied' }
  | { status: 'skipped'; reason: 'no-source-organization' | 'same-organization' | 'no-source-credentials' | 'already-configured' | 'service-unavailable' }
  | { status: 'failed' }

export async function seedStorageCredentialsForDealerOrg(
  container: ContainerLike,
  params: { tenantId: string; sourceOrganizationId: string | null | undefined; dealerOrganizationId: string },
  log: (message: string) => void = (message) => console.warn(message),
): Promise<SeedStorageCredentialsResult> {
  const { tenantId, sourceOrganizationId, dealerOrganizationId } = params
  if (!sourceOrganizationId) return { status: 'skipped', reason: 'no-source-organization' }
  if (sourceOrganizationId === dealerOrganizationId) return { status: 'skipped', reason: 'same-organization' }

  let service: CredentialsServiceLike
  try {
    service = container.resolve<CredentialsServiceLike>('integrationCredentialsService')
  } catch {
    return { status: 'skipped', reason: 'service-unavailable' }
  }

  try {
    const target: CredentialsScope = { tenantId, organizationId: dealerOrganizationId }
    const existing = await service.resolve(STORAGE_INTEGRATION_ID, target)
    if (existing && Object.keys(existing).length > 0) return { status: 'skipped', reason: 'already-configured' }

    const source = await service.resolve(STORAGE_INTEGRATION_ID, { tenantId, organizationId: sourceOrganizationId })
    if (!source || Object.keys(source).length === 0) return { status: 'skipped', reason: 'no-source-credentials' }

    await service.save(STORAGE_INTEGRATION_ID, source, target)
    return { status: 'copied' }
  } catch (error) {
    log(
      `[dealer_onboarding] could not copy storage_s3 credentials to the new dealer organization: ${
        error instanceof Error ? error.name : 'unknown error'
      }`,
    )
    return { status: 'failed' }
  }
}
