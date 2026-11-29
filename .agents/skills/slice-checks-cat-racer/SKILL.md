---
name: slice-checks-cat-racer
description: Use when a slice or review skill needs a checks adapter for the cat-racer repository.
---

# Slice checks: cat-racer

**Delegation guardrail:** This adapter spawns no agents; the caller owns delegation. Helpers use explicit Haiku by default or Sonnet for justified judgment, never model inheritance. Opus/Sol/other premium or unknown models require explicit user approval; adapter lane capacity is not spending approval.

Defines the checks operations of the `slice-*` skills (`slice-next`, "Adapters"). `<repo>` is the cat-racer checkout. Run every command from the repo root (`cd <repo> && ...` in one Bash call). Use `pnpm` only, never `npm` (`AGENTS.md`, "Package manager").

Checks call ESLint directly (`pnpm exec eslint`) so they control the files and flags. ESLint (`@antfu/eslint-config`) is the only linter and formatter; there is no oxlint or oxfmt.

## setup

Once per session: `pnpm install --frozen-lockfile` when `node_modules/` is missing or older than `pnpm-lock.yaml`. A failing setup makes the checks "not run" (`slice-judge` "Red checks"); it ends nothing.

## task

The quick checks for the paths one task changed (`<files>`: the changed `.ts`, `.vue`, `.js` and `.mjs` files):

- `pnpm exec eslint --max-warnings=0 <files>`
- `ESLINT_TYPE_AWARE=1 pnpm exec eslint --max-warnings=0 <files>`
- `pnpm type-check`

When the repo has a unit test script (`test`, `test:unit`), also run it filtered to the specs of the changed files. Today that is `pnpm exec vitest run <spec files>` (the `test` script, filtered).

## section

The full gate at the end of a section, and after a restack:

- `pnpm lint`
- `pnpm lint:types`
- `pnpm type-check`
- the unit test script over the repo, when one exists
- `pnpm build-only`

## not-here

Reported as not run, never attempted: anything that needs a real browser session of the user (manual play-testing, performance on the user's devices). End-to-end tests run here only when the repo has a script for them and Playwright's preinstalled Chromium is available.

## lanes

2. Type check and build are CPU-bound; more lanes slow each other down.

## review-policy

None beyond `AGENTS.md`.

## checklist

The `section` checks that did not run or ran red in the slice (with the reason from the runs), a manual play-test of the changed behaviour in `pnpm dev`, and the PR's CI state when the repo has CI (forge `ci-for-sha`).
