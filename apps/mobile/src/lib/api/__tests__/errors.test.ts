import { ApiError, classifyApiError } from '../errors'

describe('classifyApiError', () => {
  it('classifies a 5xx ApiError as "server"', () => {
    const err = new ApiError('Internal error', { code: 'INTERNAL', status: 500 })
    const result = classifyApiError(err)
    expect(result.kind).toBe('server')
  })

  it('classifies a status-0 ApiError as "server"', () => {
    const err = new ApiError('Unknown', { code: 'UNKNOWN', status: 0 })
    expect(classifyApiError(err).kind).toBe('server')
  })

  it('classifies a 4xx ApiError as "validation" and preserves its message', () => {
    const err = new ApiError('That item is out of stock', { code: 'OUT_OF_STOCK', status: 409 })
    const result = classifyApiError(err)
    expect(result.kind).toBe('validation')
    expect(result.message).toBe('That item is out of stock')
  })

  it('classifies a plain Error (not an ApiError) as "network"', () => {
    const result = classifyApiError(new Error('fetch failed'))
    expect(result.kind).toBe('network')
  })

  it('classifies a non-Error, non-ApiError value as "network"', () => {
    const result = classifyApiError('some string')
    expect(result.kind).toBe('network')
  })

  it('treats 502/503/504 as the server waking up (retryable, friendly, not "Request failed with status 503")', () => {
    for (const status of [502, 503, 504]) {
      const result = classifyApiError(new ApiError(`Request failed with status ${status}`, { code: 'unknown_error', status }))
      expect(result.kind).toBe('server')
      expect(result.waking).toBe(true)
      expect(result.retryable).toBe(true)
      expect(result.title).toBe('Waking up the server')
      expect(result.message).not.toMatch(/status \d+/)
    }
  })

  it('does not mark other server errors as waking, but keeps them retryable', () => {
    const result = classifyApiError(new ApiError('boom', { code: 'x', status: 500 }))
    expect(result.waking).toBe(false)
    expect(result.retryable).toBe(true)
  })

  it('gives network failures a "No connection" title and keeps them retryable', () => {
    const result = classifyApiError(new TypeError('Network request failed'))
    expect(result.title).toBe('No connection')
    expect(result.retryable).toBe(true)
    expect(result.waking).toBe(false)
  })

  it('never shows the raw "Request failed with status N" text for client errors', () => {
    const e404 = classifyApiError(new ApiError('Request failed with status 404', { code: 'unknown_error', status: 404 }))
    expect(e404.title).toBe('Not found')
    expect(e404.message).not.toMatch(/status \d+/)
    expect(e404.retryable).toBe(false)
    const e400 = classifyApiError(new ApiError('Request failed with status 400', { code: 'unknown_error', status: 400 }))
    expect(e400.message).not.toMatch(/status \d+/)
    const e401 = classifyApiError(new ApiError('Request failed with status 401', { code: 'unknown_error', status: 401 }))
    expect(e401.title).toBe('Session expired')
  })

  it('keeps a real server-provided message for client errors', () => {
    const result = classifyApiError(new ApiError('Postal code is not serviceable', { code: 'x', status: 422 }))
    expect(result.message).toBe('Postal code is not serviceable')
    expect(result.retryable).toBe(false)
  })

  it('ApiError carries its code, status, and details', () => {
    const err = new ApiError('Bad request', { code: 'BAD_REQUEST', status: 400, details: { field: 'email' } })
    expect(err.code).toBe('BAD_REQUEST')
    expect(err.status).toBe(400)
    expect(err.details).toEqual({ field: 'email' })
    expect(err).toBeInstanceOf(Error)
    expect(err).toBeInstanceOf(ApiError)
  })
})
