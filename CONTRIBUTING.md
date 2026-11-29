# Contributing

Thanks for helping with Cali-Maus. Ideas, bug reports and pull requests are welcome.

## Setup

```bash
pnpm install
pnpm dev
```

Use `pnpm` only, never `npm` or `yarn`, and never commit a `package-lock.json` or `yarn.lock`.

## Checks

Run this from the repository root before you open a pull request:

```bash
pnpm check:js
```

It runs the linter, the type-aware linter, the type check and the tests with their coverage minimum.

## Branches and commits

The short version; [`AGENTS.md`](AGENTS.md) has the full rules.

- Name a branch `<type>/<description>` with a lowercase, hyphenated description. Allowed types: `feat`, `fix`, `plan`, `refactor`, `chore`.
- Start a commit with `<type>: <slug>`, for example `feat: add race track`. The slug is imperative and lowercase, without a trailing period.
- Keep commits small and do not mix unrelated changes in one commit.

## Add a language

1. Fork the repository.
2. Copy `src/i18n/locales/en.json` in the same folder to a new file named with a BCP 47 code, for example `fr.json`.
3. Translate the values and keep the keys.
4. Open a pull request.

The new language then shows up by itself in the language list of the settings sheet and in the browser language detection (`import.meta.glob` in `src/i18n/index.ts`). `pnpm test` fails when a key is missing or extra (`tests/unit/i18n/index.test.ts`).

## Ideas and bugs

Open an issue: <https://github.com/sdx-BRE/cali-maus/issues>
