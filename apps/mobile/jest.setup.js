// Adds @testing-library/react-native's custom Jest matchers (toBeDisabled,
// toHaveTextContent, etc.) on top of the native-module mocks jest-expo's own
// preset setup already installs (expo-font, expo-haptics, and friends).
require('@testing-library/react-native/matchers');

// Native-module mocks for the gesture-driven tab bar (react-native-gesture-handler,
// react-native-reanimated 4 and react-native-worklets have no native side under Jest).
// Gesture Handler's detectors need Reanimated/native internals that don't exist under Jest, so
// stub the surface the app uses: `Gesture.Pan().onX(...)` chains return themselves and
// `GestureDetector` just renders its child. Real drag behaviour is verified on a device.
jest.mock('react-native-gesture-handler', () => {
  const RN = require('react-native');
  const chain = new Proxy(function () {}, { get: (_t, key) => (key === 'then' ? undefined : () => chain), apply: () => chain });
  return {
    __esModule: true,
    Gesture: new Proxy({}, { get: () => () => chain }),
    GestureDetector: ({ children }) => children,
    GestureHandlerRootView: RN.View,
  };
});
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
// Reanimated's own mock needs native internals under RN 0.88, so mock just the
// surface the app uses: shared values are plain `{ value }` boxes, animations
// resolve immediately, and animated styles are computed once.
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const RN = require('react-native');
  return {
    __esModule: true,
    default: { View: RN.View, Text: RN.Text, ScrollView: RN.ScrollView, FlatList: RN.FlatList, createAnimatedComponent: (C) => C },
    useSharedValue: (initial) => React.useRef({ value: initial }).current,
    useAnimatedStyle: (fn) => fn(),
    useReducedMotion: () => false,
    useAnimatedScrollHandler: () => () => {},
    withSpring: (to) => to,
    withTiming: (to) => to,
    withDelay: (_ms, anim) => anim,
    useAnimatedRef: () => ({ current: null }),
  };
});
