import { fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import FloatingTabBar, { ACTIVE_WEIGHT, focusAmount, tabRect } from '../FloatingTabBar'

const ROUTES = ['Home', 'Products', 'Cart', 'Account'].map((name) => ({ key: `${name}-key`, name }))

function setup(index = 0, defaultPrevented = false) {
  const navigation = {
    emit: jest.fn(() => ({ defaultPrevented })),
    navigate: jest.fn(),
  }
  const descriptors = Object.fromEntries(ROUTES.map((r) => [r.key, { options: {} }]))
  const props = {
    state: { index, routes: ROUTES, key: 'tabs', routeNames: ROUTES.map((r) => r.name), type: 'tab', stale: false },
    descriptors,
    navigation,
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
  } as unknown as BottomTabBarProps
  render(
    <GestureHandlerRootView>
      <SafeAreaProvider
        initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, bottom: 24, left: 0, right: 0 } }}
      >
        <FloatingTabBar {...props} />
      </SafeAreaProvider>
    </GestureHandlerRootView>,
  )
  return navigation
}

describe('FloatingTabBar', () => {
  it('renders a tab for every route and marks the focused one selected', () => {
    setup(1)
    expect(screen.getAllByRole('tab')).toHaveLength(4)
    expect(screen.getByRole('tab', { name: 'Products', selected: true })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Home', selected: false })).toBeTruthy()
  })

  it('navigates when an inactive tab is pressed', () => {
    const navigation = setup(0)
    fireEvent.press(screen.getByRole('tab', { name: 'Cart' }))
    expect(navigation.emit).toHaveBeenCalledWith(expect.objectContaining({ type: 'tabPress', target: 'Cart-key' }))
    expect(navigation.navigate).toHaveBeenCalledWith('Cart', undefined)
  })

  it('does not navigate when the focused tab is pressed', () => {
    const navigation = setup(2)
    fireEvent.press(screen.getByRole('tab', { name: 'Cart' }))
    expect(navigation.navigate).not.toHaveBeenCalled()
  })

  it('does not navigate when a tabPress listener prevents the default', () => {
    const navigation = setup(0, true)
    fireEvent.press(screen.getByRole('tab', { name: 'Account' }))
    expect(navigation.navigate).not.toHaveBeenCalled()
  })
})

// The drag maths: the pill and every tab are functions of one continuous position `t`.
describe('tab geometry', () => {
  const UNIT = 50
  const N = 4
  const TOTAL = UNIT * (N - 1 + ACTIVE_WEIGHT)
  const positions = [0, 0.25, 0.5, 1, 1.4, 2, 2.75, 3]

  it.each(positions)('keeps the bar a constant total width at t=%s', (t) => {
    const last = tabRect(N - 1, t, UNIT)
    expect(last.left + last.width).toBeCloseTo(TOTAL)
  })

  it.each(positions)('tiles the bar with no gaps or overlaps at t=%s', (t) => {
    for (let i = 0; i < N - 1; i++) {
      const a = tabRect(i, t, UNIT)
      expect(a.left + a.width).toBeCloseTo(tabRect(i + 1, t, UNIT).left)
    }
    expect(tabRect(0, t, UNIT).left).toBe(0)
  })

  it.each(positions)('has focus amounts that sum to 1 at t=%s', (t) => {
    const sum = Array.from({ length: N }, (_, i) => focusAmount(i, t)).reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1)
  })

  it.each([0, 1, 2, 3])('puts the pill (left = t * unit, width = ACTIVE_WEIGHT * unit) exactly on tab %s', (i) => {
    const rect = tabRect(i, i, UNIT)
    expect(rect.left).toBeCloseTo(i * UNIT)
    expect(rect.width).toBeCloseTo(ACTIVE_WEIGHT * UNIT)
  })
})
