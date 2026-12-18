import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../lib/api/errors'
import { ErrorState } from '../ErrorState'
import { DetailSkeleton, HomeSkeleton, ProductDetailSkeleton, RowListSkeleton } from '../skeletons'

const api = (status: number, message = `Request failed with status ${status}`) =>
  new ApiError(message, { code: 'unknown_error', status })

describe('ErrorState', () => {
  it('shows a friendly "waking up" screen for a 503, never the raw status text', () => {
    render(<ErrorState error={api(503)} onRetry={() => {}} />)
    expect(screen.getByText('Waking up the server')).toBeTruthy()
    expect(screen.queryByText(/status 503/)).toBeNull()
    expect(screen.getByText('Try again')).toBeTruthy()
  })

  it('shows "No connection" when the request itself failed (offline)', () => {
    render(<ErrorState error={new TypeError('Network request failed')} onRetry={() => {}} />)
    expect(screen.getByText('No connection')).toBeTruthy()
  })

  it('shows "Not found" without a retry button (trying again cannot help)', () => {
    render(<ErrorState error={api(404)} onRetry={() => {}} />)
    expect(screen.getByText('Not found')).toBeTruthy()
    expect(screen.queryByText('Try again')).toBeNull()
  })

  it('lets a screen override the title but keeps the classified explanation', () => {
    render(<ErrorState error={api(500)} title="Couldn't load gifts" onRetry={() => {}} />)
    expect(screen.getByText("Couldn't load gifts")).toBeTruthy()
    expect(screen.getByText(/Something went wrong on our end/)).toBeTruthy()
  })

  it('still works with just a message (older call sites)', () => {
    render(<ErrorState message="Payment was declined." />)
    expect(screen.getByText('Payment was declined.')).toBeTruthy()
    expect(screen.queryByText('Try again')).toBeNull()
  })

  it('calls onRetry when "Try again" is pressed', () => {
    const onRetry = jest.fn()
    render(<ErrorState error={api(503)} onRetry={onRetry} />)
    fireEvent.press(screen.getByText('Try again'))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('announces itself as an alert with the title and message', () => {
    render(<ErrorState error={api(503)} />)
    expect(screen.getByRole('alert')).toBeTruthy()
  })
})

describe('skeletons', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it.each([
    ['HomeSkeleton', <HomeSkeleton key="h" />, 'Loading Giftory'],
    ['RowListSkeleton', <RowListSkeleton key="r" label="Loading addresses" />, 'Loading addresses'],
    ['ProductDetailSkeleton', <ProductDetailSkeleton key="p" />, 'Loading product'],
    ['DetailSkeleton', <DetailSkeleton key="d" label="Loading order" />, 'Loading order'],
  ])('%s announces itself as loading', (_name, element, label) => {
    render(element)
    expect(screen.getByRole('progressbar', { name: label })).toBeTruthy()
  })

  it('explains a slow load after a few seconds (the server may be waking up)', () => {
    render(<HomeSkeleton />)
    expect(screen.queryByText(/server may be waking up/)).toBeNull()
    act(() => {
      jest.advanceTimersByTime(6500)
    })
    expect(screen.getByText(/server may be waking up/)).toBeTruthy()
  })
})
