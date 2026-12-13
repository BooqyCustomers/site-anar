import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import DishAllergens from './DishAllergens'

describe('DishAllergens', () => {
  it("shows the dish's allergens from Booqy as one line in Swedish", () => {
    render(<DishAllergens item={{ allergens: ['fish', 'soy'] }} />)
    expect(screen.getByText('Innehåller: Fisk, Soja')).toHaveClass('menu-allergens')
  })

  it('names all the EU codes the kit knows, in the order Booqy sends them', () => {
    render(<DishAllergens item={{ allergens: ['milk', 'gluten', 'sulphites'] }} />)
    expect(screen.getByText('Innehåller: Mjölk, Gluten, Svaveldioxid och sulfiter')).toBeInTheDocument()
  })

  it('leaves out a code the kit does not know instead of showing the code', () => {
    render(<DishAllergens item={{ allergens: ['fish', 'martians'] }} />)
    expect(screen.getByText('Innehåller: Fisk')).toBeInTheDocument()
  })

  it('shows nothing for a dish with no allergens, an empty list or only unknown codes', () => {
    const { container, rerender } = render(<DishAllergens item={{}} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<DishAllergens item={{ allergens: [] }} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<DishAllergens item={{ allergens: ['martians'] }} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('takes an extra class from the page', () => {
    render(<DishAllergens item={{ allergens: ['eggs'] }} className="extra" />)
    expect(screen.getByText('Innehåller: Ägg')).toHaveClass('menu-allergens', 'extra')
  })
})
