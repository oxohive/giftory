/**
 * Environment-driven configuration for the ZeptoMail system-email transport.
 *
 *   SYSTEM_EMAIL_PROVIDER=zeptomail            turns this transport on (anything else leaves the built-in one)
 *   ZEPTOMAIL_SEND_MAIL_TOKEN=...              the "Send Mail Token" from ZeptoMail (secret)
 *   ZEPTOMAIL_API_URL=...                      the API URL for your data centre (see below)
 *   EMAIL_FROM / NOTIFICATIONS_EMAIL_FROM      the sender, e.g. `Giftory <no-reply@mail.example.com>`
 *
 * The default is the endpoint in ZeptoMail's documentation. If your account's dashboard
 * (Mail Agent -> SMTP/API) shows a different API URL, put it in ZEPTOMAIL_API_URL.
 */
export const ZEPTOMAIL_PROVIDER_KEY = 'zeptomail'
export const DEFAULT_ZEPTOMAIL_API_URL = 'https://api.zeptomail.com/v1.1/email'

export type ZeptoMailConfig = {
  /** Full `Authorization` header value, `Zoho-enczapikey <token>`. */
  authorization: string
  apiUrl: string
}

type Env = Record<string, string | undefined>

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/** True when this transport should be the system sender (the operator asked for it by name). */
export function isZeptoMailSelected(env: Env = process.env): boolean {
  return clean(env.SYSTEM_EMAIL_PROVIDER)?.toLowerCase() === ZEPTOMAIL_PROVIDER_KEY
}

/**
 * The token is shown in the ZeptoMail dashboard as `Zoho-enczapikey <value>`. Accept either that
 * full string or just the value, so pasting what the dashboard shows always works.
 */
export function normalizeAuthorization(token: string): string {
  return /^zoho-enczapikey\s/i.test(token) ? token : `Zoho-enczapikey ${token}`
}

/** The config, or `null` when no token is set (the transport then reports "not configured"). */
export function readZeptoMailConfig(env: Env = process.env): ZeptoMailConfig | null {
  const token = clean(env.ZEPTOMAIL_SEND_MAIL_TOKEN)
  if (!token) return null
  return {
    authorization: normalizeAuthorization(token),
    apiUrl: clean(env.ZEPTOMAIL_API_URL) ?? DEFAULT_ZEPTOMAIL_API_URL,
  }
}
