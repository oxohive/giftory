/**
 * Order detail — fetched via `getOrder(orderId)` (src/lib/api/orders.ts),
 * which works for a guest holding the `sf_order_access` cookie set during
 * TASK-07's checkout, or the owning signed-in customer. This screen is
 * reached either from a tracked order on AccountScreen (guest-only v1) or
 * from TASK-07's confirmation flow. Does not call `listMyOrders()` — see
 * TASK-08's Non-goals.
 */
import type { JSX } from 'react'
import { useCallback, useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { AccountStackParamList } from '../../../navigation/types'
import { getOrder, type OrderDetail } from '../../../lib/api/orders'
import { useTheme } from '../../../theme'
import { Badge } from '../../../components/ui/Badge'
import { Card } from '../../../components/ui/Card'
import { ErrorState } from '../../../components/ui/ErrorState'
import { LoadingState } from '../../../components/ui/LoadingState'
import { PriceText } from '../../../components/ui/PriceText'
import { ScreenHeader } from '../../../components/ui/ScreenHeader'
import { DetailSkeleton } from '../../../components/ui/skeletons'
import { retryTransient } from '../../../lib/api/retryPolicy'
import { CollapsingHeader } from '../../../components/ui/CollapsingHeader'
import { useCollapsingHeader } from '../../../components/ui/useCollapsingHeader'
import Animated from 'react-native-reanimated'

type Props = NativeStackScreenProps<AccountStackParamList, 'OrderDetail'>

/**
 * `status` is a free-form backend string (no fixed enum — see `Order`'s
 * `status: string` in `lib/api/orders.ts`), so tone is inferred heuristically
 * by keyword rather than switched on a known set of values.
 */
function badgeToneForStatus(status: string): 'info' | 'success' | 'warning' | 'danger' {
  const normalized = status.toLowerCase()
  if (normalized.includes('cancel') || normalized.includes('fail') || normalized.includes('refund')) {
    return 'danger'
  }
  if (
    normalized.includes('deliver') ||
    normalized.includes('paid') ||
    normalized.includes('complete') ||
    normalized.includes('confirm')
  ) {
    return 'success'
  }
  if (normalized.includes('pending') || normalized.includes('processing') || normalized.includes('ship')) {
    return 'warning'
  }
  return 'info'
}

/** Title-cases a free-form status string for display (e.g. "partially_refunded" -> "Partially Refunded"). */
function titleCaseStatus(status: string): string {
  return status
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

function formatPlacedAt(iso: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export default function OrderDetailScreen({ route, navigation }: Props): JSX.Element {
  const { orderId } = route.params
  const theme = useTheme()
  const collapse = useCollapsingHeader()
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [order, setOrder] = useState<OrderDetail | null>(null)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const detail = await retryTransient(() => getOrder(orderId))
      setOrder(detail)
    } catch (err) {
      setError(err)
    } finally {
      setIsLoading(false)
    }
  }, [orderId])

  useEffect(() => {
    load()
  }, [load])

  // Generic title — the body below already shows the real order number
  // prominently as its own heading.
  const screenHeader = <ScreenHeader title="Order" onBack={navigation.goBack} />

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {screenHeader}
        <DetailSkeleton label="Loading order" />
      </View>
    )
  }

  if (error || !order) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {screenHeader}
        <ErrorState
          error={error ?? undefined}
          title={error ? undefined : 'Order not found'}
          message={error ? undefined : "We couldn't find that order."}
          onRetry={load}
          fill
        />
      </View>
    )
  }

  const address = order.shippingAddress

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Animated.ScrollView
        onScroll={collapse.onScroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={[{ padding: theme.spacing(2) }, { paddingTop: collapse.height + theme.spacing(1) }]}
      >
      <Text style={[theme.typography.heading, { color: theme.colors.text }]}>{order.orderNumber}</Text>
      <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: theme.spacing(0.5) }]}>
        Placed {formatPlacedAt(order.placedAt)}
      </Text>

      <View style={[styles.row, { marginTop: theme.spacing(1.5) }]}>
        {order.status ? (
          <Badge label={titleCaseStatus(order.status)} tone={badgeToneForStatus(order.status)} />
        ) : null}
        {order.payment.status ? (
          <View style={{ marginLeft: theme.spacing(1) }}>
            <Badge
              label={`Payment: ${titleCaseStatus(order.payment.status)}`}
              tone={badgeToneForStatus(order.payment.status)}
            />
          </View>
        ) : null}
      </View>

      <Card style={{ marginTop: theme.spacing(2) }}>
        <Text style={[theme.typography.subheading, { color: theme.colors.text, marginBottom: theme.spacing(1) }]}>
          Items
        </Text>
        {order.lines.map((line, index) => (
          <View
            key={line.id}
            style={[
              styles.lineRow,
              index < order.lines.length - 1 && {
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.border,
                paddingBottom: theme.spacing(1),
                marginBottom: theme.spacing(1),
              },
            ]}
          >
            <View style={{ flex: 1, marginRight: theme.spacing(1) }}>
              <Text style={[theme.typography.body, { color: theme.colors.text }]}>{line.productTitle}</Text>
              <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: 2 }]}>
                Qty {line.quantity}
                {line.giftWrap ? ' · Gift wrapped' : ''}
              </Text>
              {line.giftMessage ? (
                <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: 2 }]}>
                  "{line.giftMessage}"
                </Text>
              ) : null}
            </View>
            <PriceText amountMajor={line.unitPriceMajor} currencyCode={order.currencyCode} />
          </View>
        ))}
      </Card>

      <Card style={{ marginTop: theme.spacing(2) }}>
        <Text style={[theme.typography.subheading, { color: theme.colors.text, marginBottom: theme.spacing(1) }]}>
          Delivery
        </Text>
        <Text style={[theme.typography.body, { color: theme.colors.text }]}>{address.fullName}</Text>
        <Text style={[theme.typography.body, { color: theme.colors.text }]}>
          {address.line1}
          {address.line2 ? `, ${address.line2}` : ''}
        </Text>
        <Text style={[theme.typography.body, { color: theme.colors.text }]}>
          {address.city}, {address.state} {address.postalCode}
        </Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: theme.spacing(0.5) }]}>
          {address.phone}
        </Text>
      </Card>

      <Card style={{ marginTop: theme.spacing(2) }}>
        <Text style={[theme.typography.subheading, { color: theme.colors.text, marginBottom: theme.spacing(1) }]}>
          Total
        </Text>
        <View style={styles.row}>
          <Text style={[theme.typography.body, { color: theme.colors.textMuted }]}>Grand total</Text>
          <PriceText amountMajor={order.grandTotalGrossMajor} currencyCode={order.currencyCode} />
        </View>
      </Card>
      </Animated.ScrollView>
      <CollapsingHeader collapse={collapse}>{screenHeader}</CollapsingHeader>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
})
