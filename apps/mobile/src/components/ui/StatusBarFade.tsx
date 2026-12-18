import type { JSX } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '../../theme'

const BANDS = 10
/** Extra fade below the status bar itself (px). The header's own top padding is empty, so nothing is dimmed. */
const EXTRA = 10

/**
 * A soft fade from the app background to transparent behind the system status bar, so
 * content that scrolls up under the (now fully hiding) header never collides with the
 * clock and icons. Built from stacked translucent bands, so it needs no gradient library.
 * Render once, above the navigator. Non-interactive.
 */
export function StatusBarFade(): JSX.Element {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const height = insets.top + EXTRA

  return (
    <View pointerEvents="none" style={[styles.wrap, { height }]}>
      {Array.from({ length: BANDS }, (_, i) => (
        <View
          key={i}
          style={{ flex: 1, backgroundColor: theme.colors.background, opacity: 1 - i / (BANDS - 1) }}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
})
