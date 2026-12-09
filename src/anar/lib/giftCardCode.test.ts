import { describe, expect, it } from 'vitest'
import { caretInFormatted, formatGiftCardCode, giftCodeCharacters, isInsertion, significantBefore } from './giftCardCode'

describe('formatGiftCardCode', () => {
  it('puts a dash after every fourth character', () => {
    expect(formatGiftCardCode('abcdefghijklmnop')).toBe('ABCD-EFGH-IJKL-MNOP')
    expect(formatGiftCardCode('abcdefgh')).toBe('ABCD-EFGH')
    expect(formatGiftCardCode('abcde')).toBe('ABCD-E')
    expect(formatGiftCardCode('abc')).toBe('ABC')
    expect(formatGiftCardCode('')).toBe('')
  })

  it('shows the dash as soon as the fourth character is typed, but not when deleting', () => {
    expect(formatGiftCardCode('abcd', true)).toBe('ABCD-')
    expect(formatGiftCardCode('abcdefgh', true)).toBe('ABCD-EFGH-')
    expect(formatGiftCardCode('abcdefghijkl', true)).toBe('ABCD-EFGH-IJKL-')
    // Backspace on "ABCD-" leaves "ABCD": the dash must be able to go
    expect(formatGiftCardCode('abcd', false)).toBe('ABCD')
  })

  it('has no dash after the last character: the code is 16 long', () => {
    expect(formatGiftCardCode('abcdefghijklmnop', true)).toBe('ABCD-EFGH-IJKL-MNOP')
  })

  it('cuts at 16 characters and ignores spaces and every kind of dash', () => {
    expect(formatGiftCardCode('abcdefghijklmnopqrst')).toBe('ABCD-EFGH-IJKL-MNOP')
    expect(formatGiftCardCode('abcd efgh ijkl mnop')).toBe('ABCD-EFGH-IJKL-MNOP')
    expect(formatGiftCardCode('abcd-efgh-ijkl-mnop')).toBe('ABCD-EFGH-IJKL-MNOP')
    // en dash, em dash, minus sign and a no-break space, as they arrive from a mail or a document
    expect(formatGiftCardCode('abcd\u2013efgh\u2014ijkl\u2212mnop')).toBe('ABCD-EFGH-IJKL-MNOP')
    expect(formatGiftCardCode('abcd\u00a0efgh')).toBe('ABCD-EFGH')
    expect(formatGiftCardCode('  -- ')).toBe('')
  })

  it('keeps digits and upper-cases letters, and is the same for text that is already right', () => {
    expect(formatGiftCardCode('a1b2c3d4')).toBe('A1B2-C3D4')
    expect(formatGiftCardCode('ABCD-1234-EFGH-5678')).toBe('ABCD-1234-EFGH-5678')
  })

  it('gives only the characters of the code', () => {
    expect(giftCodeCharacters('ab cd-ef')).toBe('ABCDEF')
    expect(giftCodeCharacters('x'.repeat(30))).toHaveLength(16)
  })
})

describe('the cursor', () => {
  it('counts only the characters of the code before the cursor', () => {
    expect(significantBefore('ABCD-EF', 7)).toBe(6)
    expect(significantBefore('ABCD-EF', 5)).toBe(4)
    expect(significantBefore('abcdef', 2)).toBe(2)
    expect(significantBefore('', 0)).toBe(0)
  })

  it('stands after the same character in the formatted text', () => {
    expect(caretInFormatted('ABCD-EFGH', 2, true)).toBe(2)
    // six characters of the code are "ABCD" and "EF": the dash in between is in the text, so the cursor is at 7
    expect(caretInFormatted('ABCD-EFGH', 6, true)).toBe(7)
    expect(caretInFormatted('ABCD-EFGH', 0, true)).toBe(0)
    expect(caretInFormatted('ABCD-EFGH', 99, true)).toBe(9)
  })

  it('goes past a dash that was just put in when typing, and stays before it when deleting', () => {
    expect(caretInFormatted('ABCD-', 4, true)).toBe(5)
    expect(caretInFormatted('ABCD-EFGH', 4, true)).toBe(5)
    expect(caretInFormatted('ABCD', 4, false)).toBe(4)
    expect(caretInFormatted('ABCD-EFGH', 4, false)).toBe(4)
  })
})

describe('isInsertion', () => {
  it('is true for typing, pasting and unknown, false for deleting', () => {
    expect(isInsertion('insertText')).toBe(true)
    expect(isInsertion('insertFromPaste')).toBe(true)
    expect(isInsertion(undefined)).toBe(true)
    expect(isInsertion('deleteContentBackward')).toBe(false)
    expect(isInsertion('deleteByCut')).toBe(false)
  })
})
