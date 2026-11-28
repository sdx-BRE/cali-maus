export interface Ok<T> { ok: true, value: T }

export interface Err<E> { ok: false, error: E }

export type Result<T, E> = Ok<T> | Err<E>

export type AsyncResult<T, E> = Promise<Result<T, E>>

export interface Some<T> { exist: true, value: T }

export interface None { exist: false }

export type Option<T> = Some<T> | None

export type ResultOrOption<T, E = any> = Result<T, E> | Option<T>

export type AsyncArray<T> = Promise<Array<T>>

export type Scalar = string | number | boolean | null | undefined | symbol | bigint

export type Guard<T> = (value: unknown) => value is T

export interface LogConfig {
  method?: string
  message: string
  payload?: unknown
  kind?: 'warn' | 'error'
}

export type ParseJsonError
  = | { kind: 'parse', error: unknown, payload: { content: string } }
    | { kind: 'guard', payload: { content: string } }
