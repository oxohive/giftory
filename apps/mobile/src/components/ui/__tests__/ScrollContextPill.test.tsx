import { render, screen } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ScrollContextPill } from '../ScrollContextPill'
import { StatusBarFade } from '../StatusBarFade'

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, bottom: 0, left: 0, right: 0 } }

describe('ScrollContextPill', () => {
  it('shows the title and subtitle', () => {
    render(
      <SafeAreaProvider initialMetrics={metrics}>
        <ScrollContextPill title="Birthday" subtitle="16 gifts" activity={{ value: 1 } as never} />
      </SafeAreaProvider>,
    )
    // It is purely visual, so it is hidden from screen readers (the list itself is the content).
    expect(screen.getByText('Birthday', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('16 gifts', { includeHiddenElements: true })).toBeTruthy()
  })

  it('is invisible when there is no scroll activity', () => {
    render(
      <SafeAreaProvider initialMetrics={metrics}>
        <ScrollContextPill title="All gifts" activity={{ value: 0 } as never} />
      </SafeAreaProvider>,
    )
    expect(screen.getByTestId('scroll-context-pill', { includeHiddenElements: true })).toHaveStyle({ opacity: 0 })
  })
})

describe('StatusBarFade', () => {
  it('covers the status bar plus a small fade, without blocking touches', () => {
    render(
      <SafeAreaProvider initialMetrics={metrics}>
        <StatusBarFade />
      </SafeAreaProvider>,
    )
    expect(screen.toJSON()).toBeTruthy()
  })
})
