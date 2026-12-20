import { ApiError } from './errors'

/**
 * Attempts after the first one. 10 retries with the delays below is about 63 s: a cold start (ECS
 * scaling up from zero) takes up to about a minute, so the customer sees the skeleton, not an error.
 */
const MAX_TRANSIENT_RETRIES = 10
const MAX_SERVER_RETRIES = 1

/**
 * Should React Query retry a failed query?
 *
 * - Network failures and "server is starting" (502/503/504, or the wake-up page): keep trying for ~60 s. The backend
 *   scales to zero when idle, and the first request after a pause fails until it is up. While
 *   we retry the screen stays on its skeleton (React Query keeps the query "loading"), so the
 *   customer sees progress instead of an error.
 * - Other 5xx: one retry (could be a blip), then show the error.
 * - 4xx: never (the request itself is wrong; trying again cannot help).
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError) {
    if (error.status === 502 || error.status === 503 || error.status === 504) {
      return failureCount < MAX_TRANSIENT_RETRIES
    }
    if (error.status >= 500 || error.status === 0) return failureCount < MAX_SERVER_RETRIES
    return false
  }
  // Not an ApiError: `fetch` itself threw (offline, DNS, connection dropped).
  return failureCount < MAX_TRANSIENT_RETRIES
}

/** Exponential backoff: 1 s, 2 s, 4 s, then 8 s between attempts. */
export function retryDelayMs(attemptIndex: number): number {
  return Math.min(1000 * 2 ** attemptIndex, 8000)
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Run a read-only request and retry it with the same rules as `shouldRetryQuery` (about 30 s
 * for a server that is starting up, one retry for other 5xx, none for 4xx). For screens that
 * load with their own `try/catch` instead of React Query. Never use it for writes: a retried
 * POST must go through its own Idempotency-Key handling.
 */
export async function retryTransient<T>(request: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await request()
    } catch (err) {
      if (!shouldRetryQuery(attempt, err)) throw err
      await sleep(retryDelayMs(attempt))
    }
  }
}
