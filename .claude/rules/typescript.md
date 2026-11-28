---
paths: **/*.ts, **/*.vue
---

Follow the Result, Option and typeguard rules in `docs/agents/conventions/result-and-option.md`: import them from `@cat-racer/shared`, return `Result` instead of throwing and `Option` instead of `null` or `undefined`, and read untyped input with `safeParseJson` or `ensure` and a `Guard`, never with `as`. Put typeguards in files of their own that hold nothing but guards, one file per concept (`guards.ts`, `<concept>-guards.ts`), never next to the code that uses them (ESLint enforces it). Details: `docs/agents/conventions/javascript.md`. Give a function parameter a named type or interface (or a union of them), never an inline object type (ESLint enforces it); compose small types with `&`. Type an async function that returns a `Result` as `AsyncResult<T, E>`, never `Promise<Result<T, E>>`.
