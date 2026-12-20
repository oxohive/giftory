import type { ResolvedEmailPayload } from '@open-mercato/shared/lib/email/send'

export type ZeptoMailAddress = { address: string; name?: string }

export type ZeptoMailRequestBody = {
  from: ZeptoMailAddress
  to: Array<{ email_address: ZeptoMailAddress }>
  reply_to?: ZeptoMailAddress[]
  subject: string
  htmlbody?: string
  textbody?: string
}

/**
 * Parse `Name <a@b.com>` or a bare `a@b.com`. The address is validated only loosely (the provider
 * is the authority); this exists to split the display name from the address.
 */
export function parseAddress(raw: string): ZeptoMailAddress {
  const value = raw.trim()
  const match = /^(?:"?([^"<]*?)"?\s*)?<([^<>\s]+)>$/.exec(value)
  if (match) {
    const name = match[1]?.trim()
    return name ? { address: match[2], name } : { address: match[2] }
  }
  return { address: value }
}

/** Plain-text alternative for clients that do not render HTML. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Render the React email element the same way the built-in transport does. */
export async function renderReactEmail(react: ResolvedEmailPayload['react']): Promise<string | undefined> {
  if (!react) return undefined
  const { renderToStaticMarkup } = await import('react-dom/server')
  const markup = renderToStaticMarkup(react)
  return /^<!doctype html>/i.test(markup) ? markup : `<!doctype html>${markup}`
}

/**
 * Build the ZeptoMail "send email" request body from the app's resolved payload.
 * Attachments are not supported yet (none of the system emails send any): fail loudly rather
 * than silently drop one.
 */
export async function buildZeptoMailBody(payload: ResolvedEmailPayload): Promise<ZeptoMailRequestBody> {
  if (payload.attachments && payload.attachments.length > 0) {
    throw new Error('ZEPTOMAIL_ATTACHMENTS_NOT_SUPPORTED: this transport cannot send attachments yet')
  }
  const html = payload.html ?? (await renderReactEmail(payload.react))
  const text = payload.text ?? (html ? htmlToText(html) : undefined)
  if (!html && !text) {
    throw new Error('EMAIL_BODY_NOT_CONFIGURED: provide react, html, or text')
  }
  const body: ZeptoMailRequestBody = {
    from: parseAddress(payload.from),
    to: [{ email_address: parseAddress(payload.to) }],
    subject: payload.subject,
  }
  if (html) body.htmlbody = html
  if (text) body.textbody = text
  if (payload.replyTo) body.reply_to = [parseAddress(payload.replyTo)]
  return body
}
