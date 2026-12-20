/**
 * Boundary conversion: Open Mercato core money columns -> this module's
 * integer minor units (paise).
 *
 * Core `sales_orders` / `sales_order_lines` amount columns are DECIMAL MAJOR
 * units (`numeric(18,4)`, which `pg` hands back as a string such as
 * `'902.2500'` meaning 902.25). Everything in the commissions module
 * (`subtotalAmount`, `commissionAmount`) is INTEGER MINOR units. Any core
 * amount read by this module must cross through here exactly once.
 *
 * The conversion works on the decimal digits of the string, never on a binary
 * float, so it is exact: `'902.2500'` -> 90225, `'0.1'` -> 10. Precision
 * beyond the minor unit is rounded half-up (`'1077.6630'` -> 107766,
 * `'1.005'` -> 101), the same rule `storefront/lib/pricing.ts`'s `toMinor`
 * aims for, without that helper's `major * 100` float step (which would turn
 * 1.005 into 100).
 *
 * Returns:
 *  - `0` for null / undefined / empty input (an absent amount is zero);
 *  - `null` for anything that is not a plain non-negative decimal (garbage,
 *    negative, exponent notation, or beyond the safe-integer range) — the
 *    caller decides what to do, this function never throws.
 */
const MINOR_UNIT_EXPONENT = 2

export function decimalMajorToMinor(value: unknown): number | null {
  if (value === null || value === undefined) return 0

  let text: string
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    // Only reached if a driver type-parser already turned the numeric into a
    // JS number; toFixed gives plain (non-exponent) decimal digits to parse.
    text = value.toFixed(MINOR_UNIT_EXPONENT + 4)
  } else if (typeof value === 'string') {
    text = value.trim()
  } else {
    return null
  }
  if (text === '') return 0

  const match = /^(\d+)(?:\.(\d*))?$/.exec(text)
  if (!match) return null
  const wholePart = match[1]
  const fraction = match[2] ?? ''

  const keptFraction = fraction.slice(0, MINOR_UNIT_EXPONENT).padEnd(MINOR_UNIT_EXPONENT, '0')
  const roundUp = fraction.charCodeAt(MINOR_UNIT_EXPONENT) >= 53 // first dropped digit >= '5'

  const minor = Number.parseInt(`${wholePart}${keptFraction}`, 10) + (roundUp ? 1 : 0)
  return Number.isSafeInteger(minor) ? minor : null
}
