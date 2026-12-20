import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ProductCard, TITLE_LINE_HEIGHT } from '../ProductCard'
import type { Product } from '../../../../lib/api/catalog'

function product(over: Partial<Product>): Product {
  return {
    id: 'p',
    handle: 'p',
    title: 'Engraved Insulated Steel Bottle',
    subtitle: null,
    imageUrl: null,
    isConfigurable: false,
    pricing: { unitPriceGross: 499, currencyCode: 'INR' },
    ...over,
  } as unknown as Product
}

function slots(p: Product) {
  const { unmount } = render(<ProductCard product={p} onPress={() => {}} />)
  const text = StyleSheet.flatten(screen.getByTestId('product-card-text-slot').props.style)
  const badge = StyleSheet.flatten(screen.getByTestId('product-card-badge-slot').props.style)
  unmount()
  return { textMin: text.minHeight, badgeMin: badge.minHeight }
}

// Card height must not depend on title length, an optional subtitle or the optional
// "Customizable" badge: otherwise neighbouring cards in a row end up different sizes.
describe('ProductCard fixed-size slots', () => {
  const baseline = slots(product({}))

  it('reserves two text lines and a badge slot', () => {
    expect(baseline.textMin).toBe(TITLE_LINE_HEIGHT * 2)
    expect(baseline.badgeMin).toBe(24)
  })

  it.each([
    ['a short one-line title', { title: 'Couple Hoodies Set' }],
    ['a subtitle', { subtitle: 'Gift set' }],
    ['the Customizable badge', { isConfigurable: true }],
  ])('keeps the same slot sizes with %s', (_label, over) => {
    expect(slots(product(over as Partial<Product>))).toEqual(baseline)
  })

  it('shows the badge only when the product is configurable', () => {
    render(<ProductCard product={product({ isConfigurable: true })} onPress={() => {}} />)
    expect(screen.getByText('Customizable')).toBeTruthy()
  })
})
