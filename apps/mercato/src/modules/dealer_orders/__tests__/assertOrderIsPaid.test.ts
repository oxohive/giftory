import { describe, expect, it, jest } from '@jest/globals'

jest.mock('@open-mercato/shared/lib/i18n/server', () => ({
  resolveTranslations: async () => ({ translate: (_key: string, fallback: string) => fallback }),
}))

import { assertOrderIsPaid } from '../commands/assignments'
import { ASSIGNABLE_ORDER_PAYMENT_STATUSES } from '../lib/constants'

const ORDER_ID = 'eeeeeeee-0000-4000-a000-000000000001'
const TENANT_ID = 'aaaaaaaa-0000-4000-a000-000000000001'

/**
 * Regression test for a genuine, previously undiscovered bug: this query
 * used to reference a table literally named `orders`, which does not exist
 * in this app's schema (Phase 1 checkout writes to `sales_orders` — see
 * `storefront/lib/checkout.ts`'s `createSalesOrder`, which creates a
 * `SalesOrder` entity, table `sales_orders`). Because every prior test
 * mocked `em.getConnection().execute(...)`, the wrong table name was never
 * exercised against a real database, so every admin order assignment would
 * have failed in production with `relation "orders" does not exist`.
 */
describe('assertOrderIsPaid', () => {
  it('queries the real sales_orders table, never the nonexistent "orders" table', async () => {
    const execute = jest.fn(async (_sql: string, _params: unknown[]) => [{ id: ORDER_ID }])
    const em = { getConnection: () => ({ execute }) }

    await assertOrderIsPaid(em as never, ORDER_ID, TENANT_ID)

    expect(execute).toHaveBeenCalledTimes(1)
    const [sql, params] = execute.mock.calls[0]
    expect(sql).toMatch(/FROM sales_orders\b/)
    expect(sql).not.toMatch(/FROM orders\b/)
    expect(params).toEqual([ORDER_ID, TENANT_ID, 'paid', 'captured'])
  })

  it('keeps the tenant filter and binds every status as a parameter, never inline', async () => {
    const execute = jest.fn(async (_sql: string, _params: unknown[]) => [{ id: ORDER_ID }])
    const em = { getConnection: () => ({ execute }) }

    await assertOrderIsPaid(em as never, ORDER_ID, TENANT_ID)

    const [sql, params] = execute.mock.calls[0]
    expect(sql).toMatch(/WHERE id = \? AND tenant_id = \? AND payment_status IN \(\?, \?\) LIMIT 1$/)
    expect(sql).not.toMatch(/'/)
    expect(sql.match(/\?/g)).toHaveLength(params.length)
  })

  it('allows exactly the fully-paid statuses', () => {
    expect([...ASSIGNABLE_ORDER_PAYMENT_STATUSES]).toEqual(['paid', 'captured'])
  })

  /**
   * Stand-in for the database: one stored order, matched the way the real
   * query's WHERE clause would with the parameters `assertOrderIsPaid` binds
   * (id, tenant, then the allowed statuses). This proves which statuses the
   * bound parameters let through; it does not execute the SQL text itself.
   */
  function emWithOrder(paymentStatus: string | null) {
    const execute = jest.fn(async (_sql: string, params: unknown[]) => {
      const [id, tenantId, ...statuses] = params
      const matches = id === ORDER_ID && tenantId === TENANT_ID && paymentStatus !== null && statuses.includes(paymentStatus)
      return matches ? [{ id: ORDER_ID }] : []
    })
    return { getConnection: () => ({ execute }) }
  }

  it.each(['paid', 'captured'])('allows an order whose payment_status is %s', async (status) => {
    await expect(assertOrderIsPaid(emWithOrder(status) as never, ORDER_ID, TENANT_ID)).resolves.toBeUndefined()
  })

  it.each(['pending', 'authorized', 'partial', 'unpaid', 'refunded', 'failed', 'canceled', 'received', 'PAID', null])(
    'rejects an order whose payment_status is %s',
    async (status) => {
      await expect(assertOrderIsPaid(emWithOrder(status) as never, ORDER_ID, TENANT_ID)).rejects.toThrow(
        'Order must be in paid status before it can be assigned',
      )
    },
  )

  it('rejects a captured order that belongs to another tenant, with the same error', async () => {
    const otherTenant = 'bbbbbbbb-0000-4000-a000-000000000002'
    await expect(assertOrderIsPaid(emWithOrder('captured') as never, ORDER_ID, otherTenant)).rejects.toThrow(
      'Order must be in paid status before it can be assigned',
    )
  })

  it('throws (surfaced as "order not paid") when the query returns no row', async () => {
    const execute = jest.fn(async () => [])
    const em = { getConnection: () => ({ execute }) }
    await expect(assertOrderIsPaid(em as never, ORDER_ID, TENANT_ID)).rejects.toThrow(
      'Order must be in paid status before it can be assigned',
    )
  })
})
