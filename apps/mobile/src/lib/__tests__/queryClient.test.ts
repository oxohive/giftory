import { retryDelayMs, shouldRetryQuery } from '../api/retryPolicy'
import { queryClient } from '../queryClient'

describe('app query client', () => {
  it('uses the cold-start aware retry rules (a sleeping backend must not show an error straight away)', () => {
    const queries = queryClient.getDefaultOptions().queries
    expect(queries?.retry).toBe(shouldRetryQuery)
    expect(queries?.retryDelay).toBe(retryDelayMs)
  })
})
