import type { Guard, Result } from '../../src'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  andThen,
  andThenAsync,
  doThen,
  ensure,
  err,
  findOption,
  isResult,
  map,
  mapErr,
  none,
  ok,
  safeAsync,
  safeParseJson,
  some,
  toOpt,
  toResult,
  tryAsync,
  unwrapOr,
  unwrapOrUndefined,
  wrapOption,
  wrapSafe,
} from '../../src'

const isNumber: Guard<number> = (value): value is number => typeof value === 'number'
function isPlant(value: unknown): value is { name: string } {
  return typeof value === 'object' && value !== null && 'name' in value && typeof value.name === 'string'
}

async function reject(message: string): Promise<never> {
  throw new Error(message)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('constructors', () => {
  it('builds ok and err with and without a payload', () => {
    expect(ok(1)).toEqual({ ok: true, value: 1 })
    expect(ok()).toEqual({ ok: true, value: undefined })
    expect(err('boom')).toEqual({ ok: false, error: 'boom' })
    expect(err()).toEqual({ ok: false, error: undefined })
  })

  it('builds some and none', () => {
    expect(some(1)).toEqual({ exist: true, value: 1 })
    expect(none()).toEqual({ exist: false })
  })

  it('wraps nullish values into an option', () => {
    expect(wrapOption(0)).toEqual(some(0))
    expect(wrapOption(undefined)).toEqual(none())
    expect(wrapOption(null)).toEqual(none())
  })
})

describe('findOption', () => {
  it('returns the first item that matches', () => {
    expect(findOption([1, 2, 3], item => item > 1)).toEqual(some(2))
  })

  it('returns none when no item matches or the list is empty', () => {
    expect(findOption([1, 2, 3], item => item > 5)).toEqual(none())
    expect(findOption([], () => true)).toEqual(none())
  })
})

describe('wrapSafe', () => {
  it('returns ok for a value and err for a thrown error', () => {
    expect(wrapSafe(() => 2)).toEqual(ok(2))
    const failure = new Error('boom')
    expect(wrapSafe(() => {
      throw failure
    })).toEqual(err(failure))
  })
})

const keep = (error: unknown): unknown => error

describe('safeAsync', () => {
  it('resolves ok with the value', async () => {
    expect(await safeAsync(async () => 1, keep)).toEqual(ok(1))
  })

  it('resolves err with the error that mapError makes of a rejection', async () => {
    expect(await safeAsync(async () => reject('a'), error => ({ code: 'Mapped', error })))
      .toEqual(err({ code: 'Mapped', error: new Error('a') }))
  })

  it('logs the failure as configured', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    await safeAsync(async () => reject('a'), keep, { message: 'failed' })
    await safeAsync(async () => reject('b'), keep, { method: 'load', message: 'failed', kind: 'error' })

    expect(warn).toHaveBeenCalledWith('failed', new Error('a'))
    expect(error).toHaveBeenCalledWith('[load]: failed', new Error('b'))
  })

  it('does not log without a config', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await safeAsync(async () => reject('a'), keep)
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('tryAsync', () => {
  it('resolves some for a value', async () => {
    expect(await tryAsync(async () => 1)).toEqual(some(1))
  })

  it('resolves none for undefined, null and a rejection', async () => {
    expect(await tryAsync(async () => undefined)).toEqual(none())
    expect(await tryAsync(async () => null)).toEqual(none())
    expect(await tryAsync(async () => reject('a'))).toEqual(none())
  })

  it('logs without an error argument when the value is undefined or null', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await tryAsync(async () => undefined, { message: 'missing' })
    await tryAsync(async () => null, { message: 'empty' })
    expect(warn).toHaveBeenNthCalledWith(1, 'missing')
    expect(warn).toHaveBeenNthCalledWith(2, 'empty')
  })
})

describe('unwrapping', () => {
  it('detects results and options', () => {
    expect(isResult(ok(1))).toBe(true)
    expect(isResult(some(1))).toBe(false)
  })

  it('unwraps to undefined when empty', () => {
    expect([ok(1), err('e'), some(2), none()].map(unwrapOrUndefined)).toEqual([1, undefined, 2, undefined])
  })

  it('unwraps with a fallback', () => {
    expect([ok(1), err('e'), some(2), none()].map(value => unwrapOr(value, 0))).toEqual([1, 0, 2, 0])
  })
})

describe('andThen', () => {
  it('chains a result and keeps an earlier failure', () => {
    expect(andThen(ok(1), value => ok(value + 1))).toEqual(ok(2))
    expect(andThen(err('e'), () => ok(2))).toEqual(err('e'))
  })

  it('chains an option and keeps none', () => {
    expect(andThen(some(1), value => some(value + 1))).toEqual(some(2))
    expect(andThen(none(), () => some(2))).toEqual(none())
  })

  it('crosses from option to result and keeps none as none', () => {
    expect(andThen(some(1), value => ok(value))).toEqual(ok(1))
    expect(andThen(some(1), () => err('e'))).toEqual(err('e'))
    expect(andThen(none(), () => ok(2))).toEqual(none())
  })
})

describe('andThenAsync', () => {
  it('runs the async step for ok and always returns a promise', async () => {
    const result = andThenAsync(ok(1), async value => ok(value + 1))
    expect(result).toBeInstanceOf(Promise)
    expect(await result).toEqual(ok(2))
  })

  it('keeps err and none as promises without running the step', async () => {
    const step = vi.fn(async () => ok(0))
    const failed = andThenAsync(err('e'), step)
    expect(failed).toBeInstanceOf(Promise)
    expect(await failed).toEqual(err('e'))
    expect(await andThenAsync(none(), step)).toEqual(none())
    expect(step).not.toHaveBeenCalled()
  })

  it('runs the async step for some and returns a promise of an option', async () => {
    const result = andThenAsync(some(1), async value => some(value + 1))
    expect(result).toBeInstanceOf(Promise)
    expect(await result).toEqual(some(2))
  })

  it('crosses from option to result', async () => {
    expect(await andThenAsync(some(1), async value => ok(value))).toEqual(ok(1))
  })
})

describe('doThen', () => {
  it('runs for ok and some only', () => {
    const run = vi.fn()
    doThen(ok(1), run)
    doThen(some(2), run)
    doThen(err('e'), run)
    doThen(none(), run)
    expect(run.mock.calls).toEqual([[1], [2]])
  })
})

describe('map', () => {
  it('transforms the value of an ok result', () => {
    expect(map(ok(1), value => value + 1)).toEqual(ok(2))
  })

  it('keeps an error and does not call the function', () => {
    const transform = vi.fn((value: number) => value + 1)
    const failure: Result<number, string> = err('e')

    expect(map(failure, transform)).toEqual(err('e'))
    expect(transform).not.toHaveBeenCalled()
  })
})

describe('mapErr', () => {
  it('transforms the error of an err result', () => {
    expect(mapErr(err('e'), error => error.toUpperCase())).toEqual(err('E'))
  })

  it('keeps a value and does not call the function', () => {
    const transform = vi.fn((error: string) => error.toUpperCase())
    const success: Result<number, string> = ok(1)

    expect(mapErr(success, transform)).toEqual(ok(1))
    expect(transform).not.toHaveBeenCalled()
  })
})

describe('conversions', () => {
  it('turns a result into an option', () => {
    expect(toOpt(ok(1))).toEqual(some(1))
    expect(toOpt(err('e'))).toEqual(none())
  })

  it('turns an option into a result, none into the given error', () => {
    expect(toResult(some(1), 'missing')).toEqual(ok(1))
    expect(toResult(none(), 'missing')).toEqual(err('missing'))
  })
})

describe('typeguards', () => {
  it('ensure keeps a value the guard accepts', () => {
    expect(ensure(1, isNumber)).toEqual(some(1))
    expect(ensure('1', isNumber)).toEqual(none())
  })

  it('safeParseJson returns the typed value', () => {
    expect(safeParseJson('{"name":"Aloe"}', isPlant)).toEqual(ok({ name: 'Aloe' }))
  })

  it('safeParseJson reports broken json as parse', () => {
    const result = safeParseJson('{', isPlant)
    expect(result).toMatchObject({ ok: false, error: { kind: 'parse', payload: { content: '{' } } })
  })

  it('safeParseJson reports a wrong shape as guard', () => {
    expect(safeParseJson('{"name":1}', isPlant)).toEqual(err({ kind: 'guard', payload: { content: '{"name":1}' } }))
  })
})
