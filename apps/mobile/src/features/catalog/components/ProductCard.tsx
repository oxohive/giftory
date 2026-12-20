import type { JSX } from 'react'
import React from 'react'
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native'
import { useTheme } from '../../../theme'
import { Card } from '../../../components/ui/Card'
import { PriceText } from '../../../components/ui/PriceText'
import { Badge } from '../../../components/ui/Badge'
import { ProductImage } from '../../../components/ui/ProductImage'
import type { Product } from '../../../lib/api/catalog'

/** Card title line height (px); the text slot always reserves exactly two of these. */
export const TITLE_LINE_HEIGHT = 21
/** Product photos are square (width : height = 1 : 1) and as wide as the card. */
export const IMAGE_ASPECT_RATIO = 1

export interface ProductCardProps {
  product: Product
  onPress: () => void
  /** Overrides the default 2-col-grid wrapper sizing — used for horizontal rows (e.g. Home's mini collection). */
  style?: StyleProp<ViewStyle>
}

/** A single product tile in the Product List grid. */
export function ProductCard(props: ProductCardProps): JSX.Element {
  const { product, onPress, style } = props
  const theme = useTheme()

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={product.title}
      style={[styles.wrapper, style]}
    >
      {/* Photo-first: the image runs edge to edge across the top of the card (the card clips its rounded corners), and only the text area is padded. */}
      <Card style={{ padding: 0, overflow: 'hidden', shadowOpacity: 0, elevation: 0 }}>
        <ProductImage
          uri={product.imageUrl}
          aspectRatio={IMAGE_ASPECT_RATIO}
          style={styles.image}
          accessibilityLabel={product.title}
        />
        <View style={styles.body}>
        {/*
          Fixed-height slots so every card is the same size whatever the data:
          the text slot always holds exactly two lines (a 2-line title, OR a
          1-line title plus its subtitle) and the badge slot is reserved even
          when a product has no "Customizable" badge. Without this, card
          height followed title length / optional subtitle / optional badge, so
          neighbouring cards ended up different sizes.
        */}
        <View testID="product-card-text-slot" style={[styles.textSlot, { marginTop: theme.spacing(1), minHeight: TITLE_LINE_HEIGHT * 2 }]}>
          <Text
            style={[theme.typography.subheading, { color: theme.colors.text, fontSize: 15, lineHeight: TITLE_LINE_HEIGHT }]}
            numberOfLines={product.subtitle ? 1 : 2}
          >
            {product.title}
          </Text>
          {product.subtitle ? (
            <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]} numberOfLines={1}>
              {product.subtitle}
            </Text>
          ) : null}
        </View>
        <View style={styles.footerRow}>
          <PriceText amountMajor={product.pricing.unitPriceGross} currencyCode={product.pricing.currencyCode} />
          <View testID="product-card-badge-slot" style={styles.badgeSlot}>{product.isConfigurable ? <Badge label="Customizable" /> : null}</View>
        </View>
        </View>
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    width: '48%',
    marginBottom: 20,
  },
  image: {
    width: '100%',
    borderRadius: 0,
  },
  body: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
  },
  textSlot: {
    justifyContent: 'flex-start',
  },
  /** Height of a `Badge` (caption line + vertical padding), reserved when there is no badge. */
  badgeSlot: {
    minHeight: 24,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  footerRow: {
    marginTop: 8,
    // Stacked, not side-by-side: on a 2-col grid card (~160px wide) there
    // isn't room for a price AND a "Customizable" pill in one row without
    // one of them spilling past the card edge — confirmed on-device.
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 4,
  },
})
