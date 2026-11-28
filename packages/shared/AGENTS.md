# `@cat-racer/shared`

- Plain TypeScript with no runtime dependencies; consumers import the source (`exports` points at `src/index.ts`), so there is no build step. Keep it free of app and Vue code.
- `src/types.ts` holds the types, `src/result.ts` the helpers; export everything new through `src/index.ts`.
- `Result` discriminates on `ok`, `Option` on `exist`. The keys must never overlap, because `isResult` relies on it.
- Guards take `unknown`, never `any`. They live in `src/guards.ts` and hold nothing but guards; never define a guard in another file.
- Tests live in `tests/unit/`, mirroring `src/`. Run `pnpm --filter @cat-racer/shared test:coverage` (95% lines, no excludes) and `pnpm check:js` before reporting done.
- What the types mean and how to use them: `docs/agents/conventions/result-and-option.md`.
- Result/Option rule: `.claude/rules/result-option.md`.
