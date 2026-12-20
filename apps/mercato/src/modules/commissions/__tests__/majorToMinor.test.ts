import { describe, expect, it } from '@jest/globals'
import { decimalMajorToMinor } from '../lib/majorToMinor'

/**
 * `decimalMajorToMinor` is the single boundary where an Open Mercato core
 * money column (decimal MAJOR units, e.g. `sales_orders.subtotal_net_amount`
 * = '902.2500') becomes this module's integer MINOR units (paise).
 */
describe('decimalMajorToMinor — core decimal major units -> integer paise', () => {
  it.each([
    ['902.2500', 90_225],
    ['902.25', 90_225],
    ['1250', 125_000],
    ['1250.0000', 125_000],
    ['1250.', 125_000],
    ['0.1', 10],
    ['0.01', 1],
    ['0', 0],
    ['0.0000', 0],
    ['  42.50  ', 4_250],
    ['0007.10', 710],
  ])('converts %p exactly to %p', (input, expected) => {
    expect(decimalMajorToMinor(input)).toBe(expected)
  })

  it.each([
    ['1077.6630', 107_766],
    ['1077.6649', 107_766],
    ['1077.6650', 107_767],
    ['0.0049', 0],
    ['0.0050', 1],
    ['0.9950', 100],
    ['9.9999', 1_000],
    // Exact decimal half-up — binary floats get these wrong (1.005 * 100 = 100.49999999999999).
    ['1.005', 101],
    ['19.99', 1_999],
    ['0.29', 29],
  ])('rounds sub-paise precision half-up: %p -> %p', (input, expected) => {
    expect(decimalMajorToMinor(input)).toBe(expected)
  })

  it('stays exact for amounts far beyond float-multiplication comfort', () => {
    expect(decimalMajorToMinor('12345678901234.5600')).toBe(1_234_567_890_123_456)
  })

  it.each([[null], [undefined], [''], ['   ']])('treats absent input %p as 0', (input) => {
    expect(decimalMajorToMinor(input)).toBe(0)
  })

  it.each([
    ['abc'],
    ['12abc'],
    ['-5.00'],
    ['1e3'],
    ['1,250.00'],
    ['.5'],
    ['1.2.3'],
    ['NaN'],
    [Number.NaN],
    [Number.POSITIVE_INFINITY],
    [-1],
    [{}],
    [true],
    ['99999999999999999999.00'],
  ])('returns null (never throws) for unusable input %p', (input) => {
    expect(decimalMajorToMinor(input)).toBeNull()
  })

  it('accepts an already-numeric value from a driver type parser', () => {
    expect(decimalMajorToMinor(902.25)).toBe(90_225)
    expect(decimalMajorToMinor(1250)).toBe(125_000)
    expect(decimalMajorToMinor(0)).toBe(0)
  })

  it('always returns an integer', () => {
    for (const input of ['902.2500', '0.1', '1077.6630', '3.14159']) {
      expect(Number.isInteger(decimalMajorToMinor(input))).toBe(true)
    }
  })
})
