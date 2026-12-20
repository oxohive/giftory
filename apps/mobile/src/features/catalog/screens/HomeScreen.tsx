import type { JSX } from 'react'
import React, { useCallback, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { CatalogStackParamList } from '../../../navigation/types'
import { useTheme } from '../../../theme'
import { ErrorState } from '../../../components/ui/ErrorState'
import { EmptyState } from '../../../components/ui/EmptyState'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { PriceText } from '../../../components/ui/PriceText'
import { ProductImage } from '../../../components/ui/ProductImage'
import Animated from 'react-native-reanimated'
import { HeroSkeleton, HomeSkeleton, ProductRailSkeleton } from '../../../components/ui/skeletons'
import { useCollapsingHeader } from '../../../components/ui/useCollapsingHeader'
import { ScreenHeader } from '../../../components/ui/ScreenHeader'
import { IconButton } from '../../../components/ui/IconButton'
import { useOccasions } from '../hooks/useOccasions'
import { useProducts } from '../hooks/useProducts'
import { useCart } from '../../cart/hooks/useCart'
import { useSingleTapNavigation } from '../../../lib/useSingleTapNavigation'
import { OccasionChip } from '../components/OccasionChip'
import { ProductCard } from '../components/ProductCard'
import type { Occasion } from '../../../lib/api/occasions'

type Props = NativeStackScreenProps<CatalogStackParamList, 'Home'>

const HERO_QUERY = { pageSize: 1, sort: 'newest' as const }
const COLLECTION_QUERY = { pageSize: 7, sort: 'newest' as const }

/**
 * Relies on the app-wide `QueryClientProvider` mounted once in `App.tsx`
 * (TASK-09) — no local provider wrapper needed here.
 *
 * Layout follows the "Home - Featured Gift" design mockup
 * (Supporting-document/GIFTORY.zip): masthead + search entry point, a
 * horizontal occasion pill row (replacing the old 2-column tile grid), one
 * featured hero product, and a horizontal mini collection row below it.
 * Every section is backed by data this app already fetches elsewhere
 * (occasions, products, cart) — no new backend capability. Deliberately
 * NOT included because they'd require features this app doesn't have:
 * a "Namaste, {name}" greeting (guest mode has no customer name), a
 * notifications bell (no notifications feature), and decorative ingredient
 * chips on the hero (no such field on `Product`).
 */
/** Time-of-day greeting (guest mode has no customer name to address). */
function greeting(now = new Date()): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/** Flat card: no shadow, so cards sit on the ivory page as a quiet tonal surface. */
const flatCard = { shadowOpacity: 0, elevation: 0 } as const

export default function HomeScreen({ navigation }: Props): JSX.Element {
  const theme = useTheme()
  const { guard } = useSingleTapNavigation()
  const { data: occasions, isLoading: occasionsLoading, isError: occasionsError, error, refetch } = useOccasions()
  const { data: hero, isLoading: heroLoading, error: heroError, refetch: refetchHero } = useProducts(HERO_QUERY)
  const {
    data: collection,
    isLoading: collectionLoading,
    error: collectionError,
    refetch: refetchCollection,
  } = useProducts(COLLECTION_QUERY)
  const { cart } = useCart()
  const header = useCollapsingHeader()
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await Promise.allSettled([refetch(), refetchHero(), refetchCollection()])
    } finally {
      setRefreshing(false)
    }
  }, [refetch, refetchHero, refetchCollection])

  const goToOccasion = guard((occasion: Occasion) => {
    navigation.navigate('ProductList', { occasion: occasion.code })
  })

  const goToAllProducts = guard(() => {
    navigation.navigate('ProductList', undefined)
  })

  /** The search bar on Home opens Products with its search box focused (and the keyboard up). */
  const goToSearch = guard(() => {
    navigation.navigate('ProductList', { focusSearch: Date.now() })
  })

  const goToProduct = guard((handle: string) => {
    navigation.navigate('ProductDetail', { handle })
  })

  const goToCart = guard(() => navigation.getParent()?.navigate('Cart'))

  const cartCount = cart?.totals.itemCount ?? 0

  const screenHeader = (
    <ScreenHeader
      title="Giftory"
      titleIcon="gift"
      rightAction={
        <IconButton
          icon="bag-handle-outline"
          size="sm"
          accessibilityLabel={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
          onPress={goToCart}
          badgeCount={cartCount}
        />
      }
    />
  )

  // Loading / error / empty keep the normal header and a proper frame (before, the bare error
  // text sat under the status bar with no header at all).
  if (occasionsLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        {screenHeader}
        <ScrollView scrollEnabled={false} showsVerticalScrollIndicator={false}>
          <HomeSkeleton />
        </ScrollView>
      </View>
    )
  }

  if (occasionsError) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        {screenHeader}
        <ErrorState error={error} onRetry={() => refetch()} fill />
      </View>
    )
  }

  if (!occasions || occasions.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        {screenHeader}
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState
            title="No occasions available right now"
            description="Check back soon, or browse the full catalog instead."
            action={<Button title="Browse all gifts" onPress={goToAllProducts} />}
          />
        </View>
      </View>
    )
  }

  const heroProduct = hero?.items[0]
  const collectionProducts = (collection?.items ?? []).filter((p) => p.id !== heroProduct?.id).slice(0, 6)

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Animated.ScrollView
        onScroll={header.onScroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.scroll, { paddingTop: header.height }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
            progressViewOffset={header.height}
          />
        }
      >
      <View style={{ paddingHorizontal: 16, marginTop: theme.spacing(1) }}>
        <Text style={[theme.typography.label, styles.overline, { color: theme.colors.textMuted }]}>{greeting()}</Text>
        <Text
          style={[
            theme.typography.display,
            { color: theme.colors.text, marginTop: theme.spacing(0.5), fontSize: 30, lineHeight: 36 },
          ]}
        >
          Find the perfect gift
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Search gifts, hampers, and occasions"
        onPress={goToSearch}
        style={[
          pressableStyles.full,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            marginHorizontal: 16,
            marginTop: theme.spacing(3),
          },
        ]}
      >
        <Ionicons name="search" size={theme.sizes.icon.sm} color={theme.colors.textMuted} />
        <Text style={[theme.typography.body, { color: theme.colors.textMuted, marginLeft: theme.spacing(1) }]}>
          Search gifts, hampers, occasions…
        </Text>
      </Pressable>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: theme.spacing(3) }}
        contentContainerStyle={[styles.chipRow, styles.rowStretch]}
      >
        {occasions.map((occasion) => (
          <OccasionChip
            key={occasion.code}
            occasion={occasion}
            selected={false}
            onPress={() => goToOccasion(occasion)}
          />
        ))}
      </ScrollView>

      {heroLoading ? (
        <View style={{ marginTop: theme.spacing(4), paddingHorizontal: 16 }}>
          <HeroSkeleton />
        </View>
      ) : heroError && !heroProduct ? (
        <View style={{ marginTop: theme.spacing(4), paddingHorizontal: 16 }}>
          <ErrorState error={heroError} title="Couldn't load featured gifts" onRetry={() => refetchHero()} />
        </View>
      ) : heroProduct ? (
        <View style={{ marginTop: theme.spacing(4) }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View ${heroProduct.title}`}
            onPress={() => goToProduct(heroProduct.handle)}
          >
          <Card style={[{ padding: 0, overflow: 'hidden' }, flatCard]}>
            <ProductImage
              uri={heroProduct.imageUrl}
              aspectRatio={1.25}
              style={{ borderRadius: 0 }}
              accessibilityLabel={heroProduct.title}
            />
            <View style={{ padding: theme.spacing(2) }}>
              <Text style={[theme.typography.label, styles.overline, { color: theme.colors.selectedText }]}>
                CURATOR'S PICK
              </Text>
              <View style={[styles.heroFooter, { marginTop: theme.spacing(1) }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[theme.typography.subheading, { color: theme.colors.text }]} numberOfLines={2}>
                    {heroProduct.title}
                  </Text>
                  <View style={{ marginTop: theme.spacing(0.5) }}>
                    <PriceText
                      amountMajor={heroProduct.pricing.unitPriceGross}
                      currencyCode={heroProduct.pricing.currencyCode}
                      style={theme.typography.subheading}
                    />
                  </View>
                </View>
                <IconButton
                  icon="arrow-forward"
                  size="sm"
                  variant="primary"
                  accessibilityLabel={`View ${heroProduct.title}`}
                  onPress={() => goToProduct(heroProduct.handle)}
                />
              </View>
            </View>
          </Card>
          </Pressable>
        </View>
      ) : null}

      {collectionLoading ? (
        <View style={{ marginTop: theme.spacing(4) }}>
          <View style={{ paddingHorizontal: 16 }}>
            <Text style={[theme.typography.subheading, { color: theme.colors.text }]}>More to discover</Text>
          </View>
          <View style={{ marginTop: theme.spacing(1.5), paddingLeft: 16 }}>
            <ProductRailSkeleton />
          </View>
        </View>
      ) : collectionError && collectionProducts.length === 0 ? (
        <View style={{ marginTop: theme.spacing(4), paddingHorizontal: 16 }}>
          <ErrorState error={collectionError} title="Couldn't load more gifts" onRetry={() => refetchCollection()} />
        </View>
      ) : collectionProducts.length > 0 ? (
        <View style={{ marginTop: theme.spacing(4) }}>
          <View style={styles.sectionHeaderRow}>
            <View>
              <Text style={[theme.typography.subheading, { color: theme.colors.text }]}>More to discover</Text>
              <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                Fresh arrivals, handpicked
              </Text>
            </View>
            <Text
              onPress={goToAllProducts}
              style={[theme.typography.caption, { color: theme.colors.primary, fontWeight: '700' }]}
            >
              View all
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[{ marginTop: theme.spacing(1.5) }, styles.rowStretch]}
          >
            {collectionProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onPress={() => goToProduct(product.handle)}
                style={styles.collectionCard}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={{ marginTop: theme.spacing(4) }}>
        <Button title="Browse all gifts" variant="secondary" onPress={goToAllProducts} />
      </View>
      </Animated.ScrollView>

      <Animated.View
        style={[styles.floatingHeader, { backgroundColor: theme.colors.background }, header.style]}
        onLayout={header.onLayout}
      >
        {screenHeader}
      </Animated.View>
    </View>
  )
}

const pressableStyles = StyleSheet.create({
  full: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
})

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  chipRow: {
    paddingRight: 16,
  },
  // Horizontal ScrollView rows default to `alignItems: 'stretch'` on their
  // cross axis — without pinning this to `flex-start`, every row item
  // stretches to fill whatever ambiguous height Yoga resolves for the row
  // (confirmed on-device: product cards in "More to discover" ballooned to
  // fill the rest of the screen instead of staying card-sized).
  rowStretch: {
    alignItems: 'flex-start',
  },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  overline: {
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  collectionCard: {
    width: 228,
    marginRight: 14,
    marginBottom: 0,
  },
})
