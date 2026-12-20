import { ApiError } from '../errors'
import { retryDelayMs, retryTransient, shouldRetryQuery } from '../retryPolicy'

const api = (status: number) => new ApiError('x', { code: 'x', status })

describe('shouldRetryQuery', () => {
  it('keeps retrying a server that is starting up (502/503/504) for about a minute, then gives up', () => {
    for (const status of [502, 503, 504]) {
      expect(shouldRetryQuery(0, api(status))).toBe(true)
      expect(shouldRetryQuery(9, api(status))).toBe(true)
      expect(shouldRetryQuery(10, api(status))).toBe(false)
    }
  })

  it('keeps retrying network failures (fetch threw) the same way', () => {
    expect(shouldRetryQuery(0, new TypeError('Network request failed'))).toBe(true)
    expect(shouldRetryQuery(10, new TypeError('Network request failed'))).toBe(false)
  })

  it('retries other 5xx errors exactly once', () => {
    expect(shouldRetryQuery(0, api(500))).toBe(true)
    expect(shouldRetryQuery(1, api(500))).toBe(false)
  })

  it('never retries client errors', () => {
    for (const status of [400, 401, 403, 404, 409, 422]) {
      expect(shouldRetryQuery(0, api(status))).toBe(false)
    }
  })
})

describe('retryDelayMs', () => {
  it('backs off 1 s, 2 s, 4 s, then 8 s at most', () => {
    expect([0, 1, 2, 3, 4, 10].map(retryDelayMs)).toEqual([1000, 2000, 4000, 8000, 8000, 8000])
  })

  it('totals about 63 s across the 10 retries (enough for a cold start)', () => {
    const total = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(retryDelayMs).reduce((a, b) => a + b, 0)
    expect(total).toBe(63000)
  })
})

describe('retryTransient', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('returns the result after a server that was starting up becomes ready', async () => {
    const request = jest
      .fn()
      .mockRejectedValueOnce(api(503))
      .mockRejectedValueOnce(api(503))
      .mockResolvedValueOnce('ok')
    const promise = retryTransient(request)
    await jest.advanceTimersByTimeAsync(1000)
    await jest.advanceTimersByTimeAsync(2000)
    await expect(promise).resolves.toBe('ok')
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('does not retry a client error', async () => {
    const request = jest.fn().mockRejectedValue(api(404))
    await expect(retryTransient(request)).rejects.toMatchObject({ status: 404 })
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('gives up with the last error after the retries are used up', async () => {
    const request = jest.fn().mockRejectedValue(api(503))
    const promise = retryTransient(request)
    const settled = promise.catch((e) => e)
    await jest.advanceTimersByTimeAsync(70_000)
    await expect(settled).resolves.toMatchObject({ status: 503 })
    expect(request).toHaveBeenCalledTimes(11)
  })
})
