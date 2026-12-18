import { useCallback, useState } from 'react'
import type { LayoutChangeEvent } from 'react-native'
import {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** How long the header takes to settle fully open or closed once you let go (ms). */
const SETTLE_MS = 180
/** How long after scrolling stops before `activity` fades back to 0 (ms). */
const ACTIVITY_LINGER_MS = 1000

/**
 * "Hide on scroll down, show on scroll up" header, like Google Photos.
 *
 * The header floats above a scroll view. While you drag, it slides away at the
 * same speed as your finger (scroll down) and slides back at the same speed
 * (scroll up), so it never jumps. When you let go it settles fully open or
 * fully closed, whichever is nearer. It is always fully open at the top of the
 * list. When hidden it is gone completely: content scrolls up under the status
 * bar, as in Google Photos.
 *
 * Usage:
 *   const header = useCollapsingHeader()
 *   <Animated.ScrollView onScroll={header.onScroll} scrollEventThrottle={16}
 *      contentContainerStyle={{ paddingTop: header.height }}>…</Animated.ScrollView>
 *   <Animated.View style={[header.style, { position: 'absolute', top: 0, left: 0, right: 0 }]}
 *      onLayout={header.onLayout}><ScreenHeader …/></Animated.View>
 */
export function useCollapsingHeader() {
  const insetTop = useSafeAreaInsets().top

  // Measured header height. State for the scroll view's top padding; a shared
  // value so the scroll worklet can read it without a re-render.
  const [height, setHeight] = useState(insetTop + 68)
  const measured = useSharedValue(insetTop + 68)
  const hidden = useSharedValue(0)
  const lastY = useSharedValue(0)
  // 0 when idle, 1 while the user is scrolling (fades out shortly after they stop). Drives
  // `ScrollContextPill`; harmless if unused.
  const activity = useSharedValue(0)
  const active = useSharedValue(0)

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const h = Math.round(e.nativeEvent.layout.height)
      measured.value = h
      setHeight(h)
    },
    [measured],
  )

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      const y = e.contentOffset.y
      const delta = y - lastY.value
      lastY.value = y
      if (y > 0 && active.value !== 1) {
        active.value = 1
        activity.value = withTiming(1, { duration: 120 })
      }
      // Slide away by exactly the amount scrolled, until the whole header is gone.
      const max = measured.value
      if (y <= 0) hidden.value = 0
      else hidden.value = Math.min(max, Math.max(0, hidden.value + delta))
    },
    onEndDrag: (e) => {
      // A fling keeps scrolling, so wait for the momentum to end before settling.
      if (Math.abs(e.velocity?.y ?? 0) > 0.1) return
      active.value = 0
      activity.value = withDelay(ACTIVITY_LINGER_MS, withTiming(0, { duration: 300 }))
      const max = measured.value
      if (lastY.value > 0) hidden.value = withTiming(hidden.value > max / 2 ? max : 0, { duration: SETTLE_MS })
    },
    onMomentumEnd: () => {
      active.value = 0
      activity.value = withDelay(ACTIVITY_LINGER_MS, withTiming(0, { duration: 300 }))
      const max = measured.value
      if (lastY.value > 0) hidden.value = withTiming(hidden.value > max / 2 ? max : 0, { duration: SETTLE_MS })
    },
  })

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -hidden.value }] }))

  return { onScroll, style, onLayout, height, activity }
}
