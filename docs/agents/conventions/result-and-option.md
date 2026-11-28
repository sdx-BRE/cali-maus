# Result, Option and typeguards

The types and helpers live in `packages/shared` and are imported from `@cat-racer/shared`. Never redefine them in an app. They make failure and absence visible in the type, so the compiler enforces that every caller handles them.

## `Result<T, E>`

Replaces the concept of `throw new Error()`.

- Shape: `{ ok: true, value: T } | { ok: false, error: E }`, built with `ok(value)` and `err(error)`. Narrow with `result.ok`.
- `E` can hold any value. Often it makes sense to put an `Error` in it, for example to keep the stack trace for debugging, but it does not have to be one. For errors a caller must tell apart, use a discriminated union with a `kind` field (`ParseJsonError` is one).
- Return a `Result` from a function that can fail in an expected way; do not throw for that case. Our code never throws, programmer errors included (`.claude/rules/result-option.md`): a bug shows up as a failing test or a type error, not as an exception at run time.
- An async function that returns a `Result` is typed `AsyncResult<T, E>`, never `Promise<Result<T, E>>`. This holds for function signatures, interface members and callback types alike. ESLint enforces it (`no-restricted-syntax`).

## `Option<T>`

Replaces the concept of `null` **and** `undefined`.

- Shape: `{ exist: true, value: T } | { exist: false }`, built with `some(value)` and `none()`. Narrow with `option.exist`.
- Return an `Option` for a value that may be absent; never return `null` or `undefined` to mean "nothing".
- `wrapOption(value)` turns a `T | null | undefined` from outside code into an `Option<T>`.
- `findOption(items, predicate)` answers the first item that matches as `some(item)`, or `none()`; use it instead of `Array.find`, which answers `undefined`.
- Vue component props are the one exception: an optional prop is `prop?: T` (`undefined` when a caller omits it), never `Option`. Anything the component derives from the prop is an `Option`.

Both types are checked by the compiler, so usage is enforced on the type level and not by convention alone.

## Wrapping code that throws

At the edge, where code throws or rejects, turn it into a value and pass that on:

- `wrapSafe(() => ...)`: sync, returns a `Result`.
- `safeAsync(async () => ..., mapError)`: async, returns a `Result` (`AsyncResult`); `mapError` turns the caught value into the error type.
- `tryAsync(async () => ...)`: async, returns an `Option`; `null`, `undefined`, a rejection and a throw all become `none()`.
- The async helpers take an optional `LogConfig` (`message`, optional `method`, `kind: 'warn' | 'error'`) to log the failure.

## Combining

`andThen` chains a synchronous step that returns a `Result` or `Option` (`Result` to `Result`, `Option` to `Option`, `Option` to `Result`). An async step goes through `andThenAsync`, which takes a `Result` or `Option` and always returns a promise, also for `err` and `none`. `doThen` runs a side effect on success. `map` transforms the value of a `Result` and keeps an error as it is. `mapErr` transforms the error and keeps a value as it is. `unwrapOr` and `unwrapOrUndefined` leave the wrapper. `toOpt` turns a `Result` into an `Option`, and `toResult(option, error)` turns an `Option` into a `Result`: a value becomes `ok`, `none` becomes `err(error)`. `isResult` tells the two apart.

## Typeguards

- A `Guard<T>` is `(value: unknown) => value is T`. Write guards without `any`. A schema from a library (zod, yup) can serve as one once such a library is added; none is a dependency today.
- Read untyped input (JSON bodies, `postMessage` data, storage) with `safeParseJson(content, guard)` or `ensure(value, guard)`. On success the value has the guarded type. `ParseJsonError.kind` is `'parse'` for invalid JSON and `'guard'` for a wrong shape.
- Put guards in files of their own that hold nothing but guards, one file per concept: `worker-guards.ts` for the answers of a worker, `http-guards.ts` for the answers of an API, `guards.ts` for guards several consumers share. Put the types they guard in a types file (`http-types.ts`) so the guards and the code that uses them do not import each other. Never define a guard inline in the code that uses it. ESLint (`no-restricted-syntax`) enforces both halves: a type predicate (`value is T`) is only allowed in `guards.ts` or `*-guards.ts` (test files are exempt), and those files may contain only guards and imports.
- Never use `as T` or `JSON.parse(...) as T` to get a type from untyped input.

## No throw, enforced

Production code under `src` and `packages/*/src` never throws and never calls `Promise.reject`. ESLint enforces it with `no-restricted-syntax` (the `ThrowStatement` and `Promise.reject` selectors, `noThrow` in `eslint.config.ts`). Tests are exempt. Where outside code throws or rejects, wrap it as described in "Wrapping code that throws".

The same code never uses `null` or `undefined` as a value and never casts with `as` or `<T>` (`as const` is allowed). ESLint enforces it with `no-restricted-syntax` (`noNullish` and `noAssertion` in `eslint.config.ts`). The wrappers in `packages/shared/src/result.ts` and the guards files may meet `null` and `undefined`; tests are exempt from both.
