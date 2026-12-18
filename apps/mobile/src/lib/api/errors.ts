/**
 * Typed error thrown by `apiRequest()` (see http.ts) for any non-2xx response
 * or response-shape validation failure. Domain modules (TASK-04) and feature
 * code (TASK-05..08) should catch this specifically when they need to branch
 * on `.code` (e.g. to show a "cart item out of stock" message) rather than
 * parsing `error.message` strings.
 */

export interface ApiErrorOptions {
  code: string
  status: number
  details?: unknown
}

export class ApiError extends Error {
  code: string
  status: number
  details?: unknown

  constructor(message: string, opts: ApiErrorOptions) {
    super(message)
    this.name = 'ApiError'
    this.code = opts.code
    this.status = opts.status
    this.details = opts.details

    // Restore the prototype chain. Some TS/Babel target combinations (notably
    // down-compiling to ES5) break `instanceof` checks on classes that extend
    // the built-in Error otherwise.
    Object.setPrototypeOf(this, ApiError.prototype)
  }
}

export interface ClassifiedError {
  kind: 'validation' | 'server' | 'network'
  /** Plain-language explanation, safe to show to a customer. */
  message: string
  /** Short heading for the error screen, e.g. "No connection". */
  title: string
  /** True when trying again may well succeed (network blips, a server that is starting up, 5xx). */
  retryable: boolean
  /**
   * True when the server is asleep or starting (HTTP 502/503/504). The backend scales to
   * zero when idle, so the first request after a quiet period fails like this until it is up.
   */
  waking: boolean
}

const SERVER_ERROR_MESSAGE = 'Something went wrong on our end. Please try again in a moment.'
const NETWORK_ERROR_MESSAGE = 'Could not reach the server. Check your connection and try again.'
const WAKING_MESSAGE = "The server is starting up and isn't ready yet. Give it a moment, then try again."
const GENERIC_CLIENT_MESSAGE = "We couldn't complete that request. Please try again."

/** Gateway statuses that mean "the server is asleep or still starting", not "the app is broken". */
const WAKING_STATUSES = new Set([502, 503, 504])

/** The raw text `apiRequest` builds when the body had no usable message; never show that to a customer. */
const RAW_STATUS_MESSAGE = /^Request failed with status \d+$/

/**
 * Shared network/server/validation classification (checklist section 7:
 * "Define network-failure state" / "Define server/API-error state" as
 * DISTINCT states, not one generic error message). Screens pass the result to
 * `ErrorState` (`<ErrorState error={error} />` does it for you) instead of showing
 * `error.message` directly, which for a cold backend is "Request failed with status 503".
 */
export function classifyApiError(err: unknown): ClassifiedError {
  if (err instanceof ApiError) {
    if (WAKING_STATUSES.has(err.status)) {
      return { kind: 'server', title: 'Waking up the server', message: WAKING_MESSAGE, retryable: true, waking: true }
    }
    if (err.status >= 500 || err.status === 0) {
      return { kind: 'server', title: 'Something went wrong', message: SERVER_ERROR_MESSAGE, retryable: true, waking: false }
    }
    if (err.status === 404) {
      return {
        kind: 'validation',
        title: 'Not found',
        message: RAW_STATUS_MESSAGE.test(err.message) ? "We couldn't find what you were looking for." : err.message,
        retryable: false,
        waking: false,
      }
    }
    if (err.status === 401 || err.status === 403) {
      return {
        kind: 'validation',
        title: 'Session expired',
        message: RAW_STATUS_MESSAGE.test(err.message) ? 'Your session has expired. Please try again.' : err.message,
        retryable: true,
        waking: false,
      }
    }
    return {
      kind: 'validation',
      title: "That didn't work",
      message: RAW_STATUS_MESSAGE.test(err.message) ? GENERIC_CLIENT_MESSAGE : err.message,
      retryable: err.status === 408 || err.status === 429,
      waking: false,
    }
  }
  // Not an ApiError: `fetch` itself failed (offline, DNS, connection reset) or something threw.
  return { kind: 'network', title: 'No connection', message: NETWORK_ERROR_MESSAGE, retryable: true, waking: false }
}
