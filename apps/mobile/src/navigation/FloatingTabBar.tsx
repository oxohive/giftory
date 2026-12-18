import { useCallback, useEffect, useRef, useState } from 'react'
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native'
import type { LayoutChangeEvent } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import type { SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useTheme } from '../theme'

const TAB_ICONS = {
  Home: { focused: 'home', unfocused: 'home-outline' },
  Products: { focused: 'pricetag', unfocused: 'pricetag-outline' },
  Cart: { focused: 'cart', unfocused: 'cart-outline' },
  Account: { focused: 'person', unfocused: 'person-outline' },
} as const

type TabName = keyof typeof TAB_ICONS

const BAR_MARGIN_H = 16
const BAR_MARGIN_BOTTOM = 12
const BAR_PADDING = 6
const ROW_HEIGHT = 48
const PILL_INSET = 2
const ICON_SIZE = 22
const ICON_LABEL_GAP = 6
/** The focused tab is this many times as wide as an unfocused one (2 → 40% of a 4-tab bar). */
export const ACTIVE_WEIGHT = 2
const SETTLE_SPRING = { damping: 18, stiffness: 190, mass: 0.9 }
const PRESS_SPRING = { damping: 14, stiffness: 260, mass: 0.6 }
/** How far ahead (seconds) a flick is projected when choosing the tab to land on. */
const FLICK_LOOKAHEAD = 0.1

/**
 * How "focused" tab `i` is at continuous position `t`: 1 when `t === i`,
 * falling linearly to 0 one tab away. The values for all tabs always sum to 1.
 */
export function focusAmount(i: number, t: number) {
  'worklet'
  return Math.max(0, 1 - Math.abs(t - i))
}

/** Left edge and width of tab `i` at position `t`, in px. `unit` is an unfocused tab's width. */
export function tabRect(i: number, t: number, unit: number) {
  'worklet'
  let left = 0
  for (let j = 0; j < i; j++) left += unit * (1 + (ACTIVE_WEIGHT - 1) * focusAmount(j, t))
  return { left, width: unit * (1 + (ACTIVE_WEIGHT - 1) * focusAmount(i, t)) }
}

/**
 * Floating bottom tab bar in the iOS style: a pill that you can touch and drag
 * across the bar. It follows your finger, the tabs under it widen and reveal
 * their labels as it passes, and on release it springs to the tab you were
 * nearest (a quick flick carries it further). Plain taps work as before.
 *
 * One shared value, `t`, is the pill's continuous position (0 = first tab,
 * `count - 1` = last). Every visual is a pure function of `t`, so dragging,
 * flicking and tapping all animate through the same path and nothing can fall
 * out of sync:
 *  - widths: the `focusAmount`s of all tabs sum to 1, so the bar's total width
 *    is constant (`unit * (count - 1 + ACTIVE_WEIGHT)`) and the pill's left edge
 *    is simply `t * unit`;
 *  - icon: cross-fades between its outline and filled glyphs;
 *  - label: fades in and slides into place as its tab becomes focused.
 *
 * Why this replaced `react-native-animated-nav-tab-bar` (see
 * `spec/mobile/IMPLEMENTATION-NOTES.md`): that library placed its pill from
 * per-tab measurements (it drifted over the neighbouring tab), set no font
 * family (labels used the device's system font), and only applied a safe-area
 * offset behind an iOS-only "is this an iPhone X" screen-size check, so
 * Android gesture-navigation devices got no inset. It had no drag support.
 * Here the bottom offset is the real safe-area inset on both platforms and
 * labels use the theme typography.
 */
export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const reduceMotion = useReducedMotion()
  const count = state.routes.length

  const t = useSharedValue(state.index)
  const unit = useSharedValue(0)
  const press = useSharedValue(0)
  const startT = useSharedValue(0)
  const lastNear = useSharedValue(state.index)

  const [labelWidths, setLabelWidths] = useState<number[]>(() => state.routes.map(() => 0))
  const [keyboardVisible, setKeyboardVisible] = useState(false)

  // The gesture callbacks outlive a render, so they read the latest props through a ref.
  const latest = useRef({ state, navigation, reduceMotion })
  latest.current = { state, navigation, reduceMotion }

  const animateTo = useCallback(
    (target: number) => {
      t.value = latest.current.reduceMotion ? withTiming(target, { duration: 120 }) : withSpring(target, SETTLE_SPRING)
    },
    [t],
  )

  // Taps, hardware back, deep links: whenever the focused tab changes, glide to it.
  useEffect(() => {
    lastNear.value = state.index
    animateTo(state.index)
  }, [state.index, animateTo, lastNear])

  // A floating bar sitting on top of the keyboard covers the focused field.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  const selectionHaptic = useCallback(() => {
    Haptics.selectionAsync().catch(() => {})
  }, [])

  /** Called when a drag ends: go to the chosen tab, or glide back if a listener vetoes it. */
  const commit = useCallback(
    (target: number) => {
      const { state: s, navigation: nav } = latest.current
      if (target === s.index) return
      const route = s.routes[target]
      const event = nav.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
      if (event.defaultPrevented) animateTo(s.index)
      else nav.navigate(route.name, route.params)
    },
    [animateTo],
  )

  const pan = Gesture.Pan()
    // A tap must still reach the tab buttons: only claim the touch once it clearly moves sideways.
    .activeOffsetX([-8, 8])
    .onBegin(() => {
      startT.value = t.value
      press.value = withSpring(1, PRESS_SPRING)
    })
    .onUpdate((e) => {
      if (unit.value <= 0) return
      // The pill's left edge is `t * unit`, so one unit of finger travel is one tab.
      const next = Math.min(count - 1, Math.max(0, startT.value + e.translationX / unit.value))
      t.value = next
      const near = Math.round(next)
      if (near !== lastNear.value) {
        lastNear.value = near
        scheduleOnRN(selectionHaptic)
      }
    })
    .onEnd((e) => {
      if (unit.value <= 0) return
      const projected = t.value + (e.velocityX / unit.value) * FLICK_LOOKAHEAD
      const target = Math.min(count - 1, Math.max(0, Math.round(projected)))
      t.value = withSpring(target, SETTLE_SPRING)
      scheduleOnRN(commit, target)
    })
    .onFinalize(() => {
      press.value = withSpring(0, PRESS_SPRING)
    })

  const pillStyle = useAnimatedStyle(() => ({
    width: ACTIVE_WEIGHT * unit.value - PILL_INSET * 2,
    transform: [{ translateX: t.value * unit.value + PILL_INSET }, { scale: 1 + 0.05 * press.value }],
  }))

  if (keyboardVisible) return null

  const onRowLayout = (e: LayoutChangeEvent) => {
    unit.value = e.nativeEvent.layout.width / (count - 1 + ACTIVE_WEIGHT)
  }

  const labelOf = (key: string, name: string) => {
    const { options } = descriptors[key]
    return typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? name)
  }

  return (
    <View
      style={[
        styles.outer,
        // Opaque on purpose: the tab container has no background of its own, so a
        // transparent wrapper shows the OS window (white) behind the floating bar.
        { paddingBottom: insets.bottom + BAR_MARGIN_BOTTOM, backgroundColor: theme.colors.background },
      ]}
    >
      <View
        accessibilityRole="tablist"
        style={[styles.bar, { backgroundColor: theme.colors.navBarBackground }, theme.elevation.md]}
      >
        <GestureDetector gesture={pan}>
          <View style={styles.row} onLayout={onRowLayout}>
            <Animated.View
              pointerEvents="none"
              style={[styles.pill, { backgroundColor: theme.colors.navBarActiveDot }, pillStyle]}
            />
            {state.routes.map((route, index) => {
              const label = labelOf(route.key, route.name)
              const { options } = descriptors[route.key]
              return (
                <TabCell
                  key={route.key}
                  index={index}
                  t={t}
                  unit={unit}
                  name={route.name as TabName}
                  label={label}
                  labelWidth={labelWidths[index] ?? 0}
                  focused={state.index === index}
                  activeColor={theme.colors.navBarBackground}
                  inactiveColor={theme.colors.navBarInactive}
                  labelStyle={theme.typography.label}
                  accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                  testID={options.tabBarTestID}
                  onPress={() => {
                    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
                    if (state.index !== index && !event.defaultPrevented) navigation.navigate(route.name, route.params)
                  }}
                  onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
                />
              )
            })}
            {/* Invisible measurers: each label's natural width, so the icon + label group can be centred. */}
            {state.routes.map((route, index) => (
              <Text
                key={`measure-${route.key}`}
                numberOfLines={1}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[theme.typography.label, styles.label, styles.measurer]}
                onLayout={(e) => {
                  const w = Math.ceil(e.nativeEvent.layout.width)
                  setLabelWidths((prev) => (prev[index] === w ? prev : prev.map((p, i) => (i === index ? w : p))))
                }}
              >
                {labelOf(route.key, route.name)}
              </Text>
            ))}
          </View>
        </GestureDetector>
      </View>
    </View>
  )
}

interface TabCellProps {
  index: number
  t: SharedValue<number>
  unit: SharedValue<number>
  name: TabName
  label: string
  labelWidth: number
  focused: boolean
  activeColor: string
  inactiveColor: string
  labelStyle: object
  accessibilityLabel: string
  testID?: string
  onPress: () => void
  onLongPress: () => void
}

function TabCell(props: TabCellProps) {
  const { index, t, unit, name, label, labelWidth, focused, activeColor, inactiveColor } = props
  const icon = TAB_ICONS[name]

  const cellStyle = useAnimatedStyle(() => {
    const { left, width } = tabRect(index, t.value, unit.value)
    return { left, width }
  })

  /** Icon + label are centred as one group; the label's share of the group grows with focus. */
  const iconStyle = useAnimatedStyle(() => {
    const { width } = tabRect(index, t.value, unit.value)
    const group = ICON_SIZE + focusAmount(index, t.value) * (ICON_LABEL_GAP + labelWidth)
    return { left: (width - group) / 2 }
  })

  const labelAnimated = useAnimatedStyle(() => {
    const { width } = tabRect(index, t.value, unit.value)
    const focus = focusAmount(index, t.value)
    const group = ICON_SIZE + focus * (ICON_LABEL_GAP + labelWidth)
    return { left: (width - group) / 2 + ICON_SIZE + ICON_LABEL_GAP, opacity: focus * focus }
  })

  const filledStyle = useAnimatedStyle(() => ({ opacity: focusAmount(index, t.value) }))
  const outlineStyle = useAnimatedStyle(() => ({ opacity: 1 - focusAmount(index, t.value) }))

  return (
    <Animated.View style={[styles.cell, cellStyle]}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={props.accessibilityLabel}
        testID={props.testID}
        onPress={props.onPress}
        onLongPress={props.onLongPress}
        style={StyleSheet.absoluteFill}
      >
        <Animated.View pointerEvents="none" style={[styles.icon, iconStyle]}>
          <Animated.View style={[StyleSheet.absoluteFill, outlineStyle]}>
            <Ionicons name={icon.unfocused} color={inactiveColor} size={ICON_SIZE} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, filledStyle]}>
            <Ionicons name={icon.focused} color={activeColor} size={ICON_SIZE} />
          </Animated.View>
        </Animated.View>
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
          style={[props.labelStyle, styles.label, styles.cellLabel, { color: activeColor, width: labelWidth }, labelAnimated]}
        >
          {label}
        </Animated.Text>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: BAR_MARGIN_H,
  },
  bar: {
    borderRadius: (ROW_HEIGHT + BAR_PADDING * 2) / 2,
    padding: BAR_PADDING,
  },
  row: {
    height: ROW_HEIGHT,
  },
  pill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: ROW_HEIGHT / 2,
  },
  cell: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  icon: {
    position: 'absolute',
    top: (ROW_HEIGHT - ICON_SIZE) / 2,
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  label: {
    fontSize: 13,
    lineHeight: 16,
  },
  cellLabel: {
    position: 'absolute',
    top: (ROW_HEIGHT - 16) / 2,
  },
  measurer: {
    position: 'absolute',
    opacity: 0,
    left: 0,
    top: 0,
  },
})
