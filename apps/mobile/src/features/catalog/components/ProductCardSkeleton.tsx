import type { JSX } from 'react'
import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '../../../theme'
import { Card } from '../../../components/ui/Card'
import { Skeleton } from '../../../components/ui/Skeleton'
import { IMAGE_ASPECT_RATIO, TITLE_LINE_HEIGHT } from './ProductCard'

/**
 * Placeholder shaped like `ProductCard` (same wrapper/image/text proportions)
 * so the skeleton-to-real-content transition on first load doesn't jump.
 */
export function ProductCardSkeleton(): JSX.Element {
  const theme = useTheme()

  return (
    <View style={styles.wrapper}>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <Skeleton height={0} borderRadius={0} style={{ width: '100%', height: undefined, aspectRatio: IMAGE_ASPECT_RATIO }} />
        <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 }}>
          <View style={{ minHeight: TITLE_LINE_HEIGHT * 2 }}>
            <Skeleton width="90%" height={18} />
            <Skeleton width="60%" height={14} style={{ marginTop: theme.spacing(0.5) }} />
          </View>
          <View style={styles.footerRow}>
            <Skeleton width={64} height={16} />
            <View style={{ minHeight: 24, justifyContent: 'center' }}>
              <Skeleton width={70} height={20} borderRadius={theme.radii.sm} />
            </View>
          </View>
        </View>
      </Card>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    width: '48%',
    marginBottom: 20,
  },
  footerRow: {
    marginTop: 8,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 4,
  },
})
