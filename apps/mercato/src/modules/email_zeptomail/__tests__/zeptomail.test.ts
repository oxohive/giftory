import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { createElement } from 'react'
import type { ResolvedEmailPayload } from '@open-mercato/shared/lib/email/send'
import {
  DEFAULT_ZEPTOMAIL_API_URL,
  isZeptoMailSelected,
  normalizeAuthorization,
  readZeptoMailConfig,
} from '../lib/config'
import { buildZeptoMailBody, htmlToText, parseAddress } from '../lib/payload'
import { createZeptoMailTransport, sendViaZeptoMail } from '../lib/transport'

const payload = (over: Partial<ResolvedEmailPayload> = {}): ResolvedEmailPayload => ({
  to: 'customer@example.com',
  subject: 'Verify your email',
  html: '<p>Hello <a href="https://x.test/v?t=1">verify</a></p>',
  from: 'Giftory <no-reply@mail.example.com>',
  ...over,
})

describe('config', () => {
  it('is selected only when SYSTEM_EMAIL_PROVIDER is zeptomail (any case, trimmed)', () => {
    expect(isZeptoMailSelected({ SYSTEM_EMAIL_PROVIDER: 'zeptomail' })).toBe(true)
    expect(isZeptoMailSelected({ SYSTEM_EMAIL_PROVIDER: '  ZeptoMail ' })).toBe(true)
    expect(isZeptoMailSelected({ SYSTEM_EMAIL_PROVIDER: 'resend' })).toBe(false)
    expect(isZeptoMailSelected({})).toBe(false)
  })

  it('has no config without a token, so the transport reports "not configured"', () => {
    expect(readZeptoMailConfig({})).toBeNull()
    expect(readZeptoMailConfig({ ZEPTOMAIL_SEND_MAIL_TOKEN: '   ' })).toBeNull()
  })

  it('builds the Authorization header from a bare token or the full dashboard string', () => {
    expect(normalizeAuthorization('abc123')).toBe('Zoho-enczapikey abc123')
    expect(normalizeAuthorization('Zoho-enczapikey abc123')).toBe('Zoho-enczapikey abc123')
    expect(readZeptoMailConfig({ ZEPTOMAIL_SEND_MAIL_TOKEN: 'abc123' })?.authorization).toBe('Zoho-enczapikey abc123')
  })

  it('defaults to the US API URL and honours ZEPTOMAIL_API_URL (other data centres)', () => {
    expect(readZeptoMailConfig({ ZEPTOMAIL_SEND_MAIL_TOKEN: 't' })?.apiUrl).toBe(DEFAULT_ZEPTOMAIL_API_URL)
    expect(readZeptoMailConfig({ ZEPTOMAIL_SEND_MAIL_TOKEN: 't', ZEPTOMAIL_API_URL: ' https://api.example.test/v1.1/email ' })?.apiUrl).toBe(
      'https://api.example.test/v1.1/email',
    )
  })
})

describe('payload', () => {
  it('splits a display name from the address', () => {
    expect(parseAddress('Giftory <no-reply@mail.example.com>')).toEqual({ address: 'no-reply@mail.example.com', name: 'Giftory' })
    expect(parseAddress('"Giftory Team" <a@b.com>')).toEqual({ address: 'a@b.com', name: 'Giftory Team' })
    expect(parseAddress('a@b.com')).toEqual({ address: 'a@b.com' })
    expect(parseAddress('<a@b.com>')).toEqual({ address: 'a@b.com' })
  })

  it('builds the ZeptoMail request body', async () => {
    const body = await buildZeptoMailBody(payload({ replyTo: 'Support <help@example.com>' }))
    expect(body).toEqual({
      from: { address: 'no-reply@mail.example.com', name: 'Giftory' },
      to: [{ email_address: { address: 'customer@example.com' } }],
      reply_to: [{ address: 'help@example.com', name: 'Support' }],
      subject: 'Verify your email',
      htmlbody: '<p>Hello <a href="https://x.test/v?t=1">verify</a></p>',
      textbody: 'Hello verify (https://x.test/v?t=1)',
    })
  })

  it('renders a React email element to HTML and derives a text version', async () => {
    const react = createElement('div', null, createElement('p', null, 'Welcome'), createElement('a', { href: 'https://x.test' }, 'Open'))
    const body = await buildZeptoMailBody(payload({ html: undefined, react }))
    expect(body.htmlbody?.toLowerCase().startsWith('<!doctype html>')).toBe(true)
    expect(body.htmlbody).toContain('Welcome')
    expect(body.textbody).toContain('Open (https://x.test)')
  })

  it('uses a provided text body as is', async () => {
    const body = await buildZeptoMailBody(payload({ html: undefined, text: 'plain only' }))
    expect(body.textbody).toBe('plain only')
    expect(body.htmlbody).toBeUndefined()
  })

  it('refuses an email with no body and one with attachments (never silently dropped)', async () => {
    await expect(buildZeptoMailBody(payload({ html: undefined }))).rejects.toThrow('EMAIL_BODY_NOT_CONFIGURED')
    await expect(buildZeptoMailBody(payload({ attachments: [{ filename: 'a.pdf', content: 'x' }] }))).rejects.toThrow(
      'ZEPTOMAIL_ATTACHMENTS_NOT_SUPPORTED',
    )
  })

  it('turns simple HTML into readable text', () => {
    expect(htmlToText('<style>p{}</style><h1>Hi</h1><p>A &amp; B</p><br>Bye')).toBe('Hi\nA & B\n\nBye')
  })
})

describe('sendViaZeptoMail', () => {
  const config = { authorization: 'Zoho-enczapikey secret-token', apiUrl: 'https://api.example.test/v1.1/email' }

  it('POSTs the body with the auth header to the configured URL', async () => {
    const fetchImpl = jest.fn<never>().mockResolvedValue({ ok: true, status: 201, text: async () => '{}' } as never)
    await sendViaZeptoMail(payload(), config, fetchImpl as never)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, { method: string; headers: Record<string, string>; body: string }]
    expect(url).toBe('https://api.example.test/v1.1/email')
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Zoho-enczapikey secret-token')
    expect(JSON.parse(init.body).subject).toBe('Verify your email')
  })

  it('throws with the status and provider code, but never the token or the recipient', async () => {
    const fetchImpl = jest.fn<never>().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => JSON.stringify({ error: { code: 'TM_3201', message: 'Authentication failed for customer@example.com' } }),
    } as never)
    const err = (await sendViaZeptoMail(payload(), config, fetchImpl as never).catch((e) => e)) as Error
    expect(err.message).toBe('ZEPTOMAIL_SEND_FAILED: HTTP 401 (TM_3201)')
    expect(err.message).not.toContain('secret-token')
    expect(err.message).not.toContain('customer@example.com')
  })

  it("reads the error code from Zoho's documented 400 body shape ({ data: { error_code } })", async () => {
    const fetchImpl = jest.fn<never>().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => JSON.stringify({ data: { error_code: 'TM_3004', message: 'Invalid request' }, message: 'error' }),
    } as never)
    await expect(sendViaZeptoMail(payload(), config, fetchImpl as never)).rejects.toThrow('ZEPTOMAIL_SEND_FAILED: HTTP 400 (TM_3004)')
  })

  it('copes with a non-JSON error body', async () => {
    const fetchImpl = jest.fn<never>().mockResolvedValue({ ok: false, status: 502, text: async () => '<html>bad gateway</html>' } as never)
    await expect(sendViaZeptoMail(payload(), config, fetchImpl as never)).rejects.toThrow('ZEPTOMAIL_SEND_FAILED: HTTP 502')
  })
})

describe('transport', () => {
  const saved = { ...process.env }
  afterEach(() => {
    process.env = { ...saved }
  })

  it('reports configured only when the token is set', () => {
    delete process.env.ZEPTOMAIL_SEND_MAIL_TOKEN
    const transport = createZeptoMailTransport()
    expect(transport.id).toBe('zeptomail')
    expect(transport.isConfigured?.()).toBe(false)
    process.env.ZEPTOMAIL_SEND_MAIL_TOKEN = 'abc'
    expect(transport.isConfigured?.()).toBe(true)
  })

  it('refuses to send without a token, with a clear message', async () => {
    delete process.env.ZEPTOMAIL_SEND_MAIL_TOKEN
    await expect(createZeptoMailTransport().send(payload())).rejects.toThrow('ZEPTOMAIL_NOT_CONFIGURED')
  })
})
