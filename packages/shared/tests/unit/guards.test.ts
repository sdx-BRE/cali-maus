import { describe, expect, it } from 'vitest'
import { isListOf, isNullishNumber, isNullishString, isNumber, isOptionalNumber, isOptionalString, isOptionNumber, isOptionOf, isOptionString, isRecord, isString } from '../../src'

describe('isListOf', () => {
  it('accepts a list whose items all pass the guard, also an empty one', () => {
    expect(isListOf([1, 2], isNumber)).toBe(true)
    expect(isListOf([], isNumber)).toBe(true)
  })

  it('rejects a list with one item that fails the guard', () => {
    expect(isListOf([1, '2'], isNumber)).toBe(false)
  })

  it.each([
    ['an object with a length', { 0: 1, length: 1 }],
    ['null', null],
    ['a number', 1],
  ])('rejects %s', (_, value) => {
    expect(isListOf(value, isNumber)).toBe(false)
  })
})

describe('isRecord', () => {
  it('accepts objects and arrays', () => {
    expect(isRecord({})).toBe(true)
    expect(isRecord({ a: 1 })).toBe(true)
    expect(isRecord([])).toBe(true)
  })

  it('rejects null and non-objects', () => {
    expect(isRecord(null)).toBe(false)
    expect(isRecord(undefined)).toBe(false)
    expect(isRecord('text')).toBe(false)
    expect(isRecord(1)).toBe(false)
  })
})

describe('scalar guards', () => {
  it('isString and isNumber accept only their own type', () => {
    expect(isString('text')).toBe(true)
    expect(isString(1)).toBe(false)
    expect(isNumber(1)).toBe(true)
    expect(isNumber('1')).toBe(false)
  })

  it('the optional guards also accept undefined', () => {
    expect(isOptionalString(undefined)).toBe(true)
    expect(isOptionalString('text')).toBe(true)
    expect(isOptionalString(null)).toBe(false)
    expect(isOptionalNumber(undefined)).toBe(true)
    expect(isOptionalNumber(1)).toBe(true)
    expect(isOptionalNumber('1')).toBe(false)
  })

  it('the nullish guards also accept null', () => {
    expect(isNullishString(null)).toBe(true)
    expect(isNullishString(undefined)).toBe(true)
    expect(isNullishString('text')).toBe(true)
    expect(isNullishString(1)).toBe(false)
    expect(isNullishNumber(null)).toBe(true)
    expect(isNullishNumber(undefined)).toBe(true)
    expect(isNullishNumber(1)).toBe(true)
    expect(isNullishNumber('1')).toBe(false)
  })
})

describe('isOptionOf', () => {
  it('accepts an absent option and a present one whose value passes the guard', () => {
    expect(isOptionOf({ exist: false }, isNumber)).toBe(true)
    expect(isOptionOf({ exist: true, value: 1 }, isNumber)).toBe(true)
  })

  it('rejects a present option whose value fails the guard and non-options', () => {
    expect(isOptionOf({ exist: true, value: '1' }, isNumber)).toBe(false)
    expect(isOptionOf({ exist: 'yes' }, isNumber)).toBe(false)
    expect(isOptionOf(null, isNumber)).toBe(false)
  })

  it('isOptionString and isOptionNumber fix the value guard', () => {
    expect(isOptionString({ exist: true, value: 'a' })).toBe(true)
    expect(isOptionString({ exist: true, value: 1 })).toBe(false)
    expect(isOptionNumber({ exist: true, value: 1 })).toBe(true)
    expect(isOptionNumber({ exist: false })).toBe(true)
    expect(isOptionNumber({ exist: true, value: 'a' })).toBe(false)
  })
})
