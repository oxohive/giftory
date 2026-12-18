import type { JSX } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import type { SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '../../theme'

export interface ScrollContextPillProps {
  /** What the user is looking at, e.g. "Birthday" or "All gifts". */
  title: string
  /** Secondary line, e.g. "16 gifts". */
  subtitle?: string
  /** `activity` from `useCollapsingHeader()`: 1 while scrolling, fades to 0 shortly after. */
  activity: SharedValue<number>
}

/**
 * A small floating "where you are" pill (Google Photos style) that appears at the top
 * while the user scrolls and fades away shortly after they stop. It sits where the
 * header was, so it takes over the space the hidden header leaves. Non-interactive.
 */
export function ScrollContextPill(props: ScrollContextPillProps): JSX.Element {
  const { title, subtitle, activity } = props
  const theme = useTheme()
  const insets = useSafeAreaInsets()

  const style = useAnimatedStyle(() => ({
    opacity: activity.value,
    transform: [{ translateY: (1 - activity.value) * -8 }],
  }))

  return (
    <Animated.View
      testID="scroll-context-pill"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.wrap, { top: insets.top + theme.spacing(1) }, style]}
    >
      <View style={[styles.pill, { backgroundColor: theme.colors.selectedBackground }, theme.elevation.sm]}>
        <Text style={[theme.typography.label, { color: theme.colors.selectedText }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[theme.typography.caption, { color: theme.colors.selectedText, opacity: 0.8 }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 2,
  },
  pill: {
    maxWidth: '70%',
    minWidth: 140,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 24,
  },
})
