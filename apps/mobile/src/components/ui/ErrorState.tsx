import type { ComponentProps, JSX } from 'react'
import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useTheme } from '../../theme'
import { classifyApiError } from '../../lib/api/errors'
import { Button } from './Button'

type IoniconName = ComponentProps<typeof Ionicons>['name']

export interface ErrorStateProps {
  /** Text to show. Optional when `error` is given (it is then derived from the error). */
  message?: string
  /**
   * The raw error from a query/mutation. Preferred over `message`: it is classified (no
   * connection / server waking up / not found / …) into a friendly title, message and icon,
   * so a cold backend shows "Waking up the server", not "Request failed with status 503".
   */
  error?: unknown
  title?: string
  onRetry?: () => void
  /** Fill the available space and centre vertically. Use when the error replaces a whole screen. */
  fill?: boolean
}

/**
 * Friendly, consistent error block: icon, title, calm explanation and a "Try again"
 * button. Replaces the bare red text that used to appear (it also sat under the status bar).
 */
export function ErrorState(props: ErrorStateProps): JSX.Element {
  const { error, onRetry, fill } = props
  const theme = useTheme()

  const classified = error !== undefined ? classifyApiError(error) : undefined
  const title = props.title ?? classified?.title
  const message = props.message ?? classified?.message ?? 'Something went wrong. Please try again.'
  const showRetry = !!onRetry && (classified ? classified.retryable : true)

  let icon: IoniconName = 'alert-circle-outline'
  let tint = theme.colors.danger
  if (classified?.waking) {
    icon = 'time-outline'
    tint = theme.colors.accent
  } else if (classified?.kind === 'network') {
    icon = 'cloud-offline-outline'
    tint = theme.colors.warning
  } else if (classified?.title === 'Not found') {
    icon = 'search-outline'
    tint = theme.colors.textMuted
  }

  return (
    <View
      style={[styles.container, fill ? styles.fill : null]}
      accessible
      accessibilityRole="alert"
      accessibilityLabel={title ? `${title}. ${message}` : message}
    >
      <View style={[styles.iconWrap, { backgroundColor: `${tint}1F` }]}>
        <Ionicons name={icon} size={theme.sizes.icon.lg} color={tint} />
      </View>
      {title ? (
        <Text style={[theme.typography.subheading, { color: theme.colors.text, textAlign: 'center', marginTop: theme.spacing(2) }]}>
          {title}
        </Text>
      ) : null}
      <Text
        style={[
          theme.typography.body,
          { color: theme.colors.textMuted, textAlign: 'center', marginTop: title ? theme.spacing(0.75) : theme.spacing(2) },
        ]}
      >
        {message}
      </Text>
      {showRetry ? (
        <View style={{ marginTop: theme.spacing(2.5), minWidth: 160 }}>
          <Button title="Try again" onPress={onRetry} variant="secondary" />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fill: {
    flex: 1,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
