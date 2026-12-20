import type { EmailTransport } from '@open-mercato/shared/lib/email/transport'
import type { ResolvedEmailPayload } from '@open-mercato/shared/lib/email/send'
import { readZeptoMailConfig, type ZeptoMailConfig } from './config'
import { buildZeptoMailBody } from './payload'

const REQUEST_TIMEOUT_MS = 15_000

type FetchLike = (input: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{
  ok: boolean
  status: number
  text: () => Promise<string>
}>

/**
 * Send one email through ZeptoMail. Throws on any failure so the caller's own handling (retries,
 * logging) applies. The error text carries the HTTP status and the provider's error code only:
 * never the token and never the recipient address (no PII in logs).
 */
export async function sendViaZeptoMail(
  payload: ResolvedEmailPayload,
  config: ZeptoMailConfig,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<void> {
  const body = await buildZeptoMailBody(payload)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetchImpl(config.apiUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: config.authorization,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    if (!response.ok) {
      let code = ''
      try {
        // Zoho documents the 400 body as { data: { error_code, message } }; older/other responses use { error: { code } }.
        const parsed = JSON.parse(await response.text()) as {
          data?: { error_code?: string }
          error?: { code?: string }
        }
        const found = parsed.data?.error_code ?? parsed.error?.code
        code = found ? ` (${found})` : ''
      } catch {
        // Non-JSON error body: the status alone is enough.
      }
      throw new Error(`ZEPTOMAIL_SEND_FAILED: HTTP ${response.status}${code}`)
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`ZEPTOMAIL_SEND_FAILED: timed out after ${REQUEST_TIMEOUT_MS / 1000}s`)
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

/** The transport registered with the app's email hub when SYSTEM_EMAIL_PROVIDER=zeptomail. */
export function createZeptoMailTransport(): EmailTransport {
  return {
    id: 'zeptomail',
    isConfigured: () => readZeptoMailConfig() !== null,
    send: async (payload) => {
      const config = readZeptoMailConfig()
      if (!config) {
        throw new Error('ZEPTOMAIL_NOT_CONFIGURED: set ZEPTOMAIL_SEND_MAIL_TOKEN')
      }
      await sendViaZeptoMail(payload, config)
    },
  }
}
