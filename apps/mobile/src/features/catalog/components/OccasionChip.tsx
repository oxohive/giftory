import type { ComponentProps, JSX } from 'react'
import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useTheme } from '../../../theme'
import { ProductImage } from '../../../components/ui/ProductImage'
import type { Occasion } from '../../../lib/api/occasions'

type IoniconName = ComponentProps<typeof Ionicons>['name']

export interface OccasionChipProps {
  occasion: Occasion
  selected: boolean
  onPress: () => void
}

/** A simple line icon per occasion code; anything unknown (new occasions) falls back to a gift. */
const OCCASION_ICONS: Record<string, IoniconName> = {
  birthday: 'balloon-outline',
  anniversary: 'heart-outline',
  wedding: 'diamond-outline',
  baby_shower: 'happy-outline',
  graduation: 'school-outline',
  valentines: 'rose-outline',
  festival: 'sparkles-outline',
  corporate: 'briefcase-outline',
  thank_you: 'ribbon-outline',
}

export function occasionIcon(code: string): IoniconName {
  return OCCASION_ICONS[code] ?? 'gift-outline'
}

const SIZE = 64
const LABEL_WIDTH = 76

/**
 * One tile in Home's "shop by occasion" strip: a round thumbnail (the occasion's photo when it
 * has one, otherwise a warm tinted circle with a line icon) with its label underneath, like the
 * "People" row in Google Photos. Replaces the earlier pill chips.
 */
export function OccasionChip(props: OccasionChipProps): JSX.Element {
  const { occasion, selected, onPress } = props
  const theme = useTheme()

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Shop ${occasion.label}`}
      style={styles.base}
    >
      <View
        style={[
          styles.circle,
          {
            backgroundColor: theme.colors.selectedBackground,
            borderColor: selected ? theme.colors.primary : 'transparent',
          },
        ]}
      >
        {occasion.imageUrl ? (
          <ProductImage uri={occasion.imageUrl} style={styles.image} accessibilityLabel={occasion.label} />
        ) : (
          <Ionicons name={occasionIcon(occasion.code)} size={26} color={theme.colors.selectedText} />
        )}
      </View>
      <Text
        style={[theme.typography.caption, styles.label, { color: selected ? theme.colors.primary : theme.colors.text }]}
        numberOfLines={2}
      >
        {occasion.label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    width: LABEL_WIDTH,
    alignItems: 'center',
    marginRight: 8,
  },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
  },
  label: {
    marginTop: 8,
    textAlign: 'center',
    fontWeight: '600',
    minHeight: 32,
  },
})
