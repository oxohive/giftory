import { z } from 'zod'
import { ApiError } from '../errors'
import { apiRequest } from '../http'

// `apiRequest` reads its base URL / org from the env module; give it test values.
jest.mock('../env', () => ({
  env: { apiBaseUrl: 'https://api.test', organizationId: 'org-1', orgSlug: undefined, razorpayKeyId: 'rzp_test_x' },
}))

const schema = z.object({ ok: z.boolean() })

function reply(body: string, init: { status?: number; contentType: string }) {
  return Promise.resolve({
    ok: (init.status ?? 200) < 400,
    status: init.status ?? 200,
    headers: { get: (name: string) => (name.toLowerCase() === 'content-type' ? init.contentType : null) },
    text: () => Promise.resolve(body),
  })
}

describe('apiRequest and the sleeping backend', () => {
  const realFetch = globalThis.fetch
  afterEach(() => {
    globalThis.fetch = realFetch
  })

  it('treats the HTML "Waking up" page served with HTTP 200 as a server that is waking up', async () => {
    globalThis.fetch = jest.fn(() => reply('<!DOCTYPE html><title>Giftory — Waking up</title>', { contentType: 'text/html; charset=utf-8' })) as never
    await expect(apiRequest('/api/x', schema)).rejects.toMatchObject({ code: 'server_waking', status: 503 })
  })

  it('also recognises the wake-up page when it comes with a 503', async () => {
    globalThis.fetch = jest.fn(() => reply('<html>waking</html>', { status: 503, contentType: 'text/html' })) as never
    await expect(apiRequest('/api/x', schema)).rejects.toMatchObject({ code: 'server_waking' })
  })

  it('still parses a normal JSON reply', async () => {
    globalThis.fetch = jest.fn(() => reply('{"ok":true}', { contentType: 'application/json' })) as never
    await expect(apiRequest('/api/x', schema)).resolves.toEqual({ ok: true })
  })

  it('keeps reporting a JSON reply of the wrong shape as a schema error (a real contract bug)', async () => {
    globalThis.fetch = jest.fn(() => reply('{"nope":1}', { contentType: 'application/json' })) as never
    const err = await apiRequest('/api/x', schema).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('invalid_response_shape')
  })

  it('does not mistake a JSON error for the wake-up page', async () => {
    globalThis.fetch = jest.fn(() => reply('{"error":"Nope","code":"nope"}', { status: 422, contentType: 'application/json' })) as never
    await expect(apiRequest('/api/x', schema)).rejects.toMatchObject({ status: 422 })
  })
})
