import type { AsyncResult, Err, Guard, LogConfig, None, Ok, Option, ParseJsonError, Result, ResultOrOption, Some } from './types'
import { isResult } from './guards'

export function ok(): Ok<void>
export function ok<T>(value: T): Ok<T>
export function ok<T>(value?: T): Ok<T | void> {
  return value !== undefined
    ? { ok: true, value }
    : { ok: true, value: undefined }
}

export function err(): Err<void>
export function err<E>(error: E): Err<E>
export function err<E>(error?: E): Err<E | void> {
  return error !== undefined
    ? { ok: false, error }
    : { ok: false, error: undefined }
}

export function some<T>(value: T): Some<T> {
  return { exist: true, value }
}

export function none(): None {
  return { exist: false }
}

function tryLog(log?: LogConfig, error?: unknown) {
  if (log === undefined)
    return

  const args: unknown[] = log.method !== undefined ? [`[${log.method}]: ${log.message}`] : [log.message]
  if (error !== undefined)
    args.push(error)
  if (log.kind === 'error')
    console.error(...args)
  else
    console.warn(...args)
}

export async function safeAsync<T, E>(
  run: () => Promise<T>,
  mapError: (error: unknown) => E,
  log?: LogConfig,
): AsyncResult<T, E> {
  try {
    return ok(await run())
  }
  catch (error: unknown) {
    tryLog(log, error)
    return err(mapError(error))
  }
}

export async function tryAsync<T>(
  run: () => Promise<T | undefined | null>,
  log?: LogConfig,
): Promise<Option<T>> {
  try {
    const result = await run()
    if (result !== undefined && result !== null)
      return some(result)
    tryLog(log)
  }
  catch (error: unknown) {
    tryLog(log, error)
  }
  return none()
}

export function wrapSafe<T>(run: () => T): Result<T, unknown> {
  try {
    return ok(run())
  }
  catch (error: unknown) {
    return err(error)
  }
}

export function wrapOption<T>(value: T | undefined | null): Option<T> {
  return value !== undefined && value !== null ? some(value) : none()
}

export function findOption<T>(items: readonly T[], predicate: (item: T) => boolean): Option<T> {
  for (const item of items) {
    if (predicate(item))
      return some(item)
  }
  return none()
}

export function unwrapOrUndefined<T>(value: ResultOrOption<T>): T | undefined {
  return isResult(value)
    ? value.ok ? value.value : undefined
    : value.exist ? value.value : undefined
}

export function unwrapOr<T>(value: ResultOrOption<T>, or: T): T {
  return isResult(value)
    ? value.ok ? value.value : or
    : value.exist ? value.value : or
}

export function andThen<T, E, R, RE>(value: Result<T, E>, then: (value: T) => Result<R, RE>): Result<R, E | RE>
export function andThen<T, R>(value: Option<T>, then: (value: T) => Option<R>): Option<R>
export function andThen<T, R, RE>(value: Option<T>, then: (value: T) => Result<R, RE>): Result<R, RE> | None
export function andThen(
  value: ResultOrOption<unknown>,
  then: (value: unknown) => unknown,
): unknown {
  if (isResult(value))
    return value.ok ? then(value.value) : value
  return value.exist ? then(value.value) : value
}

export function andThenAsync<T, E, R, RE>(value: Result<T, E>, then: (value: T) => AsyncResult<R, RE>): AsyncResult<R, E | RE>
export function andThenAsync<T, R>(value: Option<T>, then: (value: T) => Promise<Option<R>>): Promise<Option<R>>
export function andThenAsync<T, R, RE>(value: Option<T>, then: (value: T) => AsyncResult<R, RE>): Promise<Result<R, RE> | None>
export async function andThenAsync(
  value: ResultOrOption<unknown>,
  then: (value: unknown) => Promise<ResultOrOption<unknown>>,
): Promise<ResultOrOption<unknown>> {
  if (isResult(value))
    return value.ok ? then(value.value) : value
  return value.exist ? then(value.value) : value
}

export function doThen<T>(value: ResultOrOption<T>, then: (value: T) => void): void {
  if (isResult(value)) {
    if (value.ok)
      then(value.value)
    return
  }

  if (value.exist)
    then(value.value)
}

export function map<T, E, U>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  return result.ok ? ok(fn(result.value)) : result
}

export function mapErr<T, E, F>(result: Result<T, E>, fn: (error: E) => F): Result<T, F> {
  return result.ok ? result : err(fn(result.error))
}

export function toResult<T, E>(value: Option<T>, error: E): Result<T, E> {
  return value.exist ? ok(value.value) : err(error)
}

export function toOpt<T>(result: Result<T, any>): Option<T> {
  return result.ok ? some(result.value) : none()
}

export function ensure<T>(value: unknown, guard: Guard<T>): Option<T> {
  return guard(value) ? some(value) : none()
}

export function safeParseJson<T>(content: string, guard: Guard<T>): Result<T, ParseJsonError> {
  const parsed = wrapSafe<unknown>(() => JSON.parse(content))

  if (!parsed.ok)
    return err({ kind: 'parse', error: parsed.error, payload: { content } })

  if (!guard(parsed.value))
    return err({ kind: 'guard', payload: { content } })

  return ok(parsed.value)
}
