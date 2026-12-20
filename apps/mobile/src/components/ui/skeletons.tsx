import type { JSX } from 'react'
import React, { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useTheme } from '../../theme'
import { Card } from './Card'
import { Skeleton } from './Skeleton'

/** After this long still loading, tell the customer why it is slow (the server may be waking up). */
const SLOW_AFTER_MS = 6000

/** True once the component has been mounted for `ms` (i.e. a load is taking unusually long). */
export function useSlowLoad(ms: number = SLOW_AFTER_MS): boolean {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), ms)
    return () => clearTimeout(timer)
  }, [ms])
  return slow
}

/**
 * Wrapper for a page-shaped skeleton: announces "loading" to screen readers and, if the load
 * drags on, shows a calm note. The backend scales to zero when idle, so the first load after
 * a quiet period can take up to a minute; without the note it just looks frozen.
 */
export function SkeletonScreen(props: { children: React.ReactNode; label?: string }): JSX.Element {
  const { children, label = 'Loading' } = props
  const theme = useTheme()
  const slow = useSlowLoad()

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={styles.fill}>
      {children}
      {slow ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[theme.typography.caption, styles.slowNote, { color: theme.colors.textMuted }]}
        >
          Still loading… the server may be waking up. This can take up to a minute.
        </Text>
      ) : null}
    </View>
  )
}

/** Hero ("Curator's pick") card placeholder: full-bleed image, then the text area. */
export function HeroSkeleton(): JSX.Element {
  const theme = useTheme()
  return (
    <Card style={{ padding: 0, overflow: 'hidden', shadowOpacity: 0, elevation: 0 }}>
      <Skeleton height={0} borderRadius={0} style={{ width: '100%', height: undefined, aspectRatio: 1.25 }} />
      <View style={{ padding: theme.spacing(2) }}>
        <Skeleton width={110} height={12} />
        <View style={styles.heroFooter}>
          <View style={{ flex: 1 }}>
            <Skeleton width="70%" height={20} />
            <Skeleton width={90} height={18} style={{ marginTop: theme.spacing(1) }} />
          </View>
          <Skeleton width={44} height={44} borderRadius={22} />
        </View>
      </View>
    </Card>
  )
}

/** Horizontal rail of product cards (matches Home's "More to discover" row). */
export function ProductRailSkeleton(props: { count?: number }): JSX.Element {
  const { count = 3 } = props
  const theme = useTheme()
  return (
    <View style={styles.rail}>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} style={[styles.railCard, { padding: 0, overflow: 'hidden', shadowOpacity: 0, elevation: 0 }]}>
          <Skeleton height={0} borderRadius={0} style={{ width: '100%', height: undefined, aspectRatio: 1 }} />
          <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 }}>
            <View style={{ minHeight: 42 }}>
              <Skeleton width="90%" height={18} />
              <Skeleton width="60%" height={14} style={{ marginTop: theme.spacing(0.5) }} />
            </View>
            <Skeleton width={64} height={16} style={{ marginTop: theme.spacing(1) }} />
          </View>
        </Card>
      ))}
    </View>
  )
}

/** The whole Home page: headline, search bar, occasion chips, hero and a product rail. */
export function HomeSkeleton(): JSX.Element {
  const theme = useTheme()
  return (
    <SkeletonScreen label="Loading Giftory">
      <View style={{ paddingHorizontal: 16, marginTop: theme.spacing(1) }}>
        <Skeleton width={110} height={12} />
        <Skeleton width="85%" height={30} style={{ marginTop: theme.spacing(1) }} />
      </View>
      <Skeleton
        height={52}
        borderRadius={theme.radii.pill}
        style={{ marginTop: theme.spacing(3), marginHorizontal: 16 }}
      />
      <View style={styles.chips}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.occasion}>
            <Skeleton width={64} height={64} borderRadius={32} />
            <Skeleton width={52} height={12} style={{ marginTop: theme.spacing(1) }} />
          </View>
        ))}
      </View>
      <View style={{ paddingHorizontal: 16, marginTop: theme.spacing(4) }}>
        <HeroSkeleton />
      </View>
      <View style={{ paddingHorizontal: 16, marginTop: theme.spacing(4) }}>
        <Skeleton width={150} height={20} />
        <Skeleton width={120} height={12} style={{ marginTop: theme.spacing(0.75) }} />
      </View>
      <View style={{ marginTop: theme.spacing(1.5), paddingLeft: 16 }}>
        <ProductRailSkeleton />
      </View>
    </SkeletonScreen>
  )
}

/** A vertical list of card rows (cart lines, saved addresses, shipping options, orders). */
export function RowListSkeleton(props: { rows?: number; label?: string }): JSX.Element {
  const { rows = 3, label } = props
  const theme = useTheme()
  return (
    <SkeletonScreen label={label}>
      <View style={{ padding: theme.spacing(2), gap: theme.spacing(1.5) }}>
        {Array.from({ length: rows }, (_, i) => (
          <Card key={i} style={{ shadowOpacity: 0, elevation: 0 }}>
            <View style={styles.row}>
              <Skeleton width={56} height={56} borderRadius={theme.radii.md} />
              <View style={{ flex: 1, marginLeft: theme.spacing(1.5) }}>
                <Skeleton width="70%" height={18} />
                <Skeleton width="45%" height={14} style={{ marginTop: theme.spacing(0.75) }} />
              </View>
              <Skeleton width={56} height={18} />
            </View>
          </Card>
        ))}
      </View>
    </SkeletonScreen>
  )
}

/** Product detail page: hero image, title, price, description lines and the add-to-cart button. */
export function ProductDetailSkeleton(): JSX.Element {
  const theme = useTheme()
  return (
    <SkeletonScreen label="Loading product">
      <View style={{ padding: theme.spacing(2) }}>
        <Skeleton height={0} borderRadius={theme.radii.xl} style={{ width: '100%', height: undefined, aspectRatio: 1 }} />
        <Skeleton width="75%" height={26} style={{ marginTop: theme.spacing(2) }} />
        <Skeleton width={110} height={22} style={{ marginTop: theme.spacing(1.5) }} />
        <View style={{ marginTop: theme.spacing(2), gap: theme.spacing(1) }}>
          <Skeleton width="100%" height={14} />
          <Skeleton width="95%" height={14} />
          <Skeleton width="60%" height={14} />
        </View>
        <Skeleton width="100%" height={52} borderRadius={theme.radii.pill} style={{ marginTop: theme.spacing(3) }} />
      </View>
    </SkeletonScreen>
  )
}

/** Order / confirmation detail: heading, a summary card and a few line rows. */
export function DetailSkeleton(props: { label?: string }): JSX.Element {
  const theme = useTheme()
  return (
    <SkeletonScreen label={props.label}>
      <View style={{ padding: theme.spacing(2), gap: theme.spacing(1.5) }}>
        <Skeleton width="55%" height={26} />
        <Skeleton width="35%" height={14} />
        <Card style={{ shadowOpacity: 0, elevation: 0 }}>
          <Skeleton width="40%" height={18} />
          <View style={{ marginTop: theme.spacing(1.5), gap: theme.spacing(1) }}>
            <Skeleton width="100%" height={14} />
            <Skeleton width="90%" height={14} />
            <Skeleton width="70%" height={14} />
          </View>
        </Card>
        <Card style={{ shadowOpacity: 0, elevation: 0 }}>
          <View style={{ gap: theme.spacing(1.25) }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.lineRow}>
                <Skeleton width="55%" height={14} />
                <Skeleton width={60} height={14} />
              </View>
            ))}
          </View>
        </Card>
      </View>
    </SkeletonScreen>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  slowNote: {
    textAlign: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  rail: {
    flexDirection: 'row',
    gap: 14,
  },
  railCard: {
    width: 228,
  },
  chips: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 24,
  },
  occasion: {
    width: 76,
    alignItems: 'center',
    marginRight: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
})
