import type { JSX } from 'react'
import React from 'react'
import { StyleSheet } from 'react-native'
import Animated from 'react-native-reanimated'
import { useTheme } from '../../theme'
import type { useCollapsingHeader } from './useCollapsingHeader'

export interface CollapsingHeaderProps {
  /** The object returned by `useCollapsingHeader()` for the scroll view this header floats above. */
  collapse: ReturnType<typeof useCollapsingHeader>
  children: React.ReactNode
}

/**
 * Floats `children` (normally a `ScreenHeader`) above a scroll view and slides it
 * away as the user scrolls down, back in as they scroll up. Render it AFTER the
 * scroll view and give the scroll view `paddingTop: collapse.height`.
 */
export function CollapsingHeader(props: CollapsingHeaderProps): JSX.Element {
  const { collapse, children } = props
  const theme = useTheme()

  return (
    <Animated.View
      style={[styles.floating, { backgroundColor: theme.colors.background }, collapse.style]}
      onLayout={collapse.onLayout}
    >
      {children}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  floating: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
})
