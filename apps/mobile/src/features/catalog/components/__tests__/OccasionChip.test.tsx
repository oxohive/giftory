import { fireEvent, render, screen } from '@testing-library/react-native'
import { OccasionChip, occasionIcon } from '../OccasionChip'
import type { Occasion } from '../../../../lib/api/occasions'

const occasion = (over: Partial<Occasion> = {}): Occasion => ({ code: 'birthday', label: 'Birthday', sortOrder: 1, ...over })

describe('OccasionChip', () => {
  it('shows the label and reports presses', () => {
    const onPress = jest.fn()
    render(<OccasionChip occasion={occasion()} selected={false} onPress={onPress} />)
    expect(screen.getByText('Birthday')).toBeTruthy()
    fireEvent.press(screen.getByRole('button', { name: 'Shop Birthday' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('marks the selected occasion', () => {
    render(<OccasionChip occasion={occasion()} selected onPress={() => {}} />)
    expect(screen.getByRole('button', { name: 'Shop Birthday', selected: true })).toBeTruthy()
  })
})

describe('occasionIcon', () => {
  it('has a distinct icon for each seeded occasion', () => {
    const codes = ['birthday', 'anniversary', 'wedding', 'baby_shower', 'graduation', 'valentines', 'festival', 'corporate', 'thank_you']
    const icons = codes.map(occasionIcon)
    expect(new Set(icons).size).toBe(codes.length)
    expect(icons).not.toContain('gift-outline')
  })

  it('falls back to a gift for a code it does not know (new occasions never break)', () => {
    expect(occasionIcon('brand_new_occasion')).toBe('gift-outline')
    expect(occasionIcon('other')).toBe('gift-outline')
  })
})
