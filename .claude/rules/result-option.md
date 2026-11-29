---
paths: src/**/*.ts, src/**/*.vue, packages/**/*.ts, packages/**/*.vue
---

Our JavaScript and TypeScript never `throw` and never use `null` or `undefined` as a value. Return a `Result` for an expected failure and an `Option` for an absent value (`docs/agents/conventions/result-and-option.md`). Vue component props are the one exception: an optional prop is `prop?: T` and a caller omits it, so the component sees `undefined`. Never type a prop as `Option`.

Only three places may use them:

1. A wrapper of an external API that throws or returns `null`/`undefined`: `wrapSafe`, `safeAsync`, `tryAsync`, `wrapOption`, and the helpers in `packages/shared/src/result.ts` that build the types.
2. A Vue template attribute that Vue omits when it is `undefined` (`:href`, `:role`, `:aria-*`).
3. An optional Vue component prop, `prop?: T` in `defineProps`, with no `Option` wrapper and no default that stands in for `undefined`.

Test doubles in tests may throw. ESLint enforces `throw`, `null`, `undefined` and `as` casts in production code; tests are not linted for them. Before you report a change done, search the test lines you changed for `throw`, `null` and `undefined`; each one must be one of the cases above or a test double.
