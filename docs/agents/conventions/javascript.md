# JavaScript

- Name `.ts` files in kebab-case (`race-track.ts`) and components in PascalCase `.vue` files (`RaceTrack.vue`).
- Use named exports; no default exports except where a framework requires one (for example `vite.config.ts`).
- The app keeps its code in `src/`. Shared code lives in `packages/shared`, imported as `@cat-racer/shared` (a dependency `"@cat-racer/shared": "workspace:*"`); it has no runtime dependencies and knows nothing about Vue or the app.
- Typeguards live in files of their own, one file per concept, and hold nothing but guards (`guards.ts`, `<concept>-guards.ts`). A file that needs the guarded types imports them from a types file, so the guard file and the code that uses it never import each other. ESLint (`no-restricted-syntax`) enforces it: a type predicate outside a guards file is an error, and a guards file may hold only guards and imports.
- A function parameter never has an inline object type (`input: { speed: number }`). Give it a named `interface` or `type` (a union of named types is fine); compose small ones with `&`. ESLint enforces it, test files included.
- Tests of `packages/shared` live in `packages/shared/tests/unit/`, mirroring `src/`, with a 95% line coverage threshold in `packages/shared/vitest.config.ts`. No `*.test.ts` under `src/`.
- Never add a coverage exclude, an inline coverage ignore or an `eslint-disable` comment, and never lower the threshold, without asking the user.
- Result, Option and typeguards (`@cat-racer/shared`) have their own rules in [result-and-option.md](result-and-option.md).
- Run `pnpm check:js` before reporting a JS change done: `pnpm lint`, `pnpm lint:types`, `pnpm type-check` (vue-tsc for the app, tsc for `packages/shared`) and `pnpm test:coverage`.
