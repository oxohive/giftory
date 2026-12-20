import type { ComponentProps, JSX } from 'react'
import React, { useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useTheme } from '../../theme'
import { classifyApiError, type ErrorReason } from '../../lib/api/errors'
import { useReducedMotion } from '../../lib/useReducedMotion'
import { Button } from './Button'

type IoniconName = ComponentProps<typeof Ionicons>['name']

/** How long the "trying again in Ns" countdown runs before the screen retries by itself. */
export const AUTO_RETRY_SECONDS = 10

export interface ErrorStateProps {
  /** Text to show. Optional when `error` is given (it is then derived from the error). */
  message?: string
  /**
   * The raw error from a query/mutation. Preferred over `message`: it is classified (offline /
   * server waking up / not found / ...) into a friendly title, message and icon, so a sleeping
   * backend reads "Oops! We'll be right back", not "Request failed with status 503".
   */
  error?: unknown
  title?: string
  onRetry?: () => void
  /** Fill the available space and centre vertically. Use when the error replaces a whole screen. */
  fill?: boolean
  /**
   * Retry by itself every few seconds with a visible countdown. Defaults to on for "server is
   * waking up" and "offline" (waiting fixes those), off for everything else.
   */
  autoRetry?: boolean
}

const ICONS: Record<ErrorReason, IoniconName> = {
  waking: 'moon-outline',
  offline: 'cloud-offline-outline',
  server: 'sad-outline',
  hiccup: 'sync-outline',
  notFound: 'search-outline',
  auth: 'alert-circle-outline',
  client: 'alert-circle-outline',
}

/**
 * Friendly, consistent error block: a softly pulsing icon, a human title, a calm explanation, and
 * "Try now". When waiting is the fix (server waking up, offline) it also retries by itself with a
 * "Trying again in 8s..." countdown, so a customer can simply wait.
 */
export function ErrorState(props: ErrorStateProps): JSX.Element {
  const { error, onRetry, fill } = props
  const theme = useTheme()
  const reducedMotion = useReducedMotion()

  const classified = error !== undefined ? classifyApiError(error) : undefined
  const title = props.title ?? classified?.title
  const message = props.message ?? classified?.message ?? 'Something went wrong. Please try again.'
  const showRetry = !!onRetry && (classified ? classified.retryable : true)

  const autoRetry =
    showRetry && (props.autoRetry ?? (classified?.reason === 'waking' || classified?.reason === 'offline'))

  const reason = classified?.reason
  const icon: IoniconName = reason ? ICONS[reason] : 'alert-circle-outline'
  const tint =
    reason === 'waking' || reason === 'hiccup'
      ? theme.colors.accent
      : reason === 'offline'
        ? theme.colors.warning
        : reason === 'notFound'
          ? theme.colors.textMuted
          : theme.colors.danger

  // Countdown to the next automatic retry.
  const [seconds, setSeconds] = useState(AUTO_RETRY_SECONDS)
  const retryRef = useRef(onRetry)
  retryRef.current = onRetry
  useEffect(() => {
    if (!autoRetry) return
    setSeconds(AUTO_RETRY_SECONDS)
    const id = setInterval(() => setSeconds((s) => s - 1), 1000)
    return () => clearInterval(id)
  }, [autoRetry])
  useEffect(() => {
    if (autoRetry && seconds <= 0) {
      retryRef.current?.()
      setSeconds(AUTO_RETRY_SECONDS)
    }
  }, [seconds, autoRetry])

  // Gentle "breathing" pulse on the icon (skipped when the OS asks for reduced motion).
  const pulse = useRef(new Animated.Value(1)).current
  useEffect(() => {
    if (reducedMotion) {
      pulse.setValue(1)
      return
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [pulse, reducedMotion])

  return (
    <View
      style={[styles.container, fill ? styles.fill : null]}
      accessible
      accessibilityRole="alert"
      accessibilityLabel={title ? `${title}. ${message}` : message}
    >
      <Animated.View style={[styles.iconWrap, { backgroundColor: `${tint}1F`, transform: [{ scale: pulse }] }]}>
        <Ionicons name={icon} size={theme.sizes.icon.lg + 8} color={tint} />
      </Animated.View>
      {title ? (
        <Text style={[theme.typography.heading, { color: theme.colors.text, textAlign: 'center', marginTop: theme.spacing(2.5) }]}>
          {title}
        </Text>
      ) : null}
      <Text
        style={[
          theme.typography.body,
          { color: theme.colors.textMuted, textAlign: 'center', marginTop: title ? theme.spacing(1) : theme.spacing(2.5) },
        ]}
      >
        {message}
      </Text>
      {autoRetry ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[theme.typography.caption, { color: theme.colors.textMuted, textAlign: 'center', marginTop: theme.spacing(2) }]}
        >
          {`Trying again in ${Math.max(seconds, 0)}s…`}
        </Text>
      ) : null}
      {showRetry ? (
        <View style={{ marginTop: autoRetry ? theme.spacing(1.5) : theme.spacing(3), minWidth: 160 }}>
          <Button title={autoRetry ? 'Try now' : 'Try again'} onPress={onRetry} variant="secondary" />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  fill: {
    flex: 1,
  },
  iconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
