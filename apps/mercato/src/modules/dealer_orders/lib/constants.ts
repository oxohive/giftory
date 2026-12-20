/**
 * Assignment status lifecycle (linear progression; any non-cancelled status
 * can be moved to `cancelled` by an admin via the cancel endpoint).
 *
 * assigned → acknowledged → in_production → ready_for_dispatch → dispatched
 *      └──────────────────────────────────────────────────────→ cancelled
 */
export const ASSIGNMENT_STATUSES = [
  'assigned',
  'acknowledged',
  'in_production',
  'ready_for_dispatch',
  'dispatched',
  'cancelled',
] as const

export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number]

/** Dealer-writable transitions: each key → allowed next values from the dealer portal. */
export const DEALER_STATUS_TRANSITIONS: Record<AssignmentStatus, AssignmentStatus[]> = {
  assigned: ['acknowledged'],
  acknowledged: ['in_production'],
  in_production: ['ready_for_dispatch'],
  ready_for_dispatch: ['dispatched'],
  dispatched: [],
  cancelled: [],
}

/** Statuses that represent a live (non-terminal) assignment. */
export const ACTIVE_STATUSES: AssignmentStatus[] = [
  'assigned',
  'acknowledged',
  'in_production',
  'ready_for_dispatch',
  'dispatched',
]

/**
 * `sales_orders.payment_status` values that mean the order's payment was
 * received, i.e. the order may be assigned to a dealer.
 *
 *  - `captured`: what a real storefront payment produces. `storefront/lib/
 *    paymentSync.ts` writes the sales dictionary value mapped from the gateway
 *    transaction status (`SALES_PAYMENT_STATUS_BY_UNIFIED` in
 *    `storefront/lib/constants.ts`), and a successful Razorpay/Stripe payment
 *    maps to `captured`. The core `sales.payment_status` dictionary has no
 *    `paid` value at all.
 *  - `paid`: free-text value written only by the core sales demo seed
 *    (`seed/examples.js` `mapPaymentStatus`) and by test fixtures.
 *
 * Deliberately excluded: `authorized` (money held, not taken), `pending`,
 * `partial`, `unpaid`, `refunded`, `failed`, `canceled`, and a null status.
 * Redeclared locally instead of imported from `storefront`, per the
 * module-isolation convention.
 */
export const ASSIGNABLE_ORDER_PAYMENT_STATUSES = ['paid', 'captured'] as const

export const DEALER_ORDER_ASSIGNMENT_ENTITY_ID ='dealer_orders:dealer_order_assignment' as const
export const DEALER_ORDER_ASSIGNMENT_RESOURCE_KIND = 'dealer_orders.dealer_order_assignment' as const

export const DEALER_ORDER_ASSIGN_COMMAND = 'dealer_orders.assignments.assign' as const
export const DEALER_ORDER_REASSIGN_COMMAND = 'dealer_orders.assignments.reassign' as const
export const DEALER_ORDER_CANCEL_COMMAND = 'dealer_orders.assignments.cancel' as const
export const DEALER_ORDER_UPDATE_STATUS_COMMAND = 'dealer_orders.assignments.update_status' as const

/**
 * Dealer role names, created by `dealer_onboarding`'s setup. Redeclared
 * locally per the module-isolation convention (see
 * `dealer_org_rbac/lib/constants.ts` for the existing precedent) — do not
 * import role names across module boundaries.
 */
export const DEALER_OWNER_ROLE = 'dealer:owner' as const
export const DEALER_STAFF_ROLE = 'dealer:staff' as const
