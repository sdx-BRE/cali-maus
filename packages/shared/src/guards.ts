import type { Guard, Option, Result, ResultOrOption } from './types'

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isResult<T, E = any>(value: ResultOrOption<T, E>): value is Result<T, E> {
  return 'ok' in value
}

export const isString: Guard<string> = (value): value is string => typeof value === 'string'

export const isNumber: Guard<number> = (value): value is number => typeof value === 'number'

// Value-first, like isOptionOf: a guard file may hold only guards, and a factory
// that returns a Guard is not one of them under no-restricted-syntax.
export function isListOf<T>(value: unknown, isItem: Guard<T>): value is T[] {
  return Array.isArray(value) && value.every(isItem)
}

export function isOptionOf<T>(value: unknown, isValue: Guard<T>): value is Option<T> {
  return isRecord(value) && (value.exist === false || (value.exist === true && isValue(value.value)))
}

export const isOptionalString: Guard<string | undefined> = (value): value is string | undefined =>
  value === undefined || isString(value)

export const isOptionalNumber: Guard<number | undefined> = (value): value is number | undefined =>
  value === undefined || isNumber(value)

export const isNullishString: Guard<string | null | undefined> = (value): value is string | null | undefined =>
  value === null || isOptionalString(value)

export const isNullishNumber: Guard<number | null | undefined> = (value): value is number | null | undefined =>
  value === null || isOptionalNumber(value)

export const isOptionString: Guard<Option<string>> = (value): value is Option<string> => isOptionOf(value, isString)

export const isOptionNumber: Guard<Option<number>> = (value): value is Option<number> => isOptionOf(value, isNumber)
