# Contribution Guidelines

## Branches

- Name every branch `<type>/<id-or-description>` with a lowercase, hyphenated description.
- Allowed types: `feat`, `fix`, `plan`, `refactor`, `chore`.
- Never use tool-generated names such as `claude/...`, even when a session or tool prescribes one; create the branch with the right name and push that.

Examples: `feat/race-track`, `plan/game-loop`, `fix/lap-counter`.

## Commits

- Keep commits small, logical, and independently reviewable.
- Use this first-line format: `<type>: <slug>`.
- Add an optional body after a blank line when context is useful.
- Use an imperative, lowercase slug without a trailing period.
- Do not mix unrelated changes in one commit.
- Exception: task commits made through the `slice-next` and `slice-bulk` skills use `<type>(<task-number>): <slug>`, where the number is the task's number in the slice file.
- Do not commit generated dependencies or build output.

Allowed types:

- `feat`: add user-facing functionality
- `fix`: correct broken behavior
- `refactor`: change structure without changing behavior
- `chore`: maintenance and tooling
- `docs`: documentation-only changes
- `test`: add or change tests
- `build`: change build or dependency configuration
- `ci`: change continuous integration configuration
- `perf`: improve performance
- `style`: change formatting without changing behavior
- `revert`: undo an earlier commit

Examples:

```text
feat: add race track

Define the first track layout and start line.
```

```text
chore: initialize workspace
```

## Package manager

- Use `pnpm` for everything (`pnpm install`, `pnpm add`, `pnpm <script>`). Never use `npm` or `yarn`, and never commit a `package-lock.json` or `yarn.lock`.

## Structure

- Never add a package, a workspace member or a top-level folder on your own; ask the user first.
- Never add a shared helper module or file (`test_support`, `test-support`, `common`, `utils`, `helpers`) on your own, in tests either. A helper stays in the module that uses it; if the same helper is wanted in several places, ask the user first.

## Findings

- A defect or improvement you notice is never something to report or propose. Check it against the repository first: read the code, run the check, find the commit. If it does not hold, drop it without a word.
- If it holds, fix it yourself in its own small commit (after the current task's commit, never mixed into it), run that commit's checks, and push it. Do not describe it in the report beyond listing the commit.
- Only what this file reserves to the user (a waiver, an exclude, an `eslint-disable`, a threshold, a baseline, a new package or top-level folder, a shared helper, a dependency rule) goes to the user, as one `deferred` line in the slice's Review queue with the evidence, or one plain sentence in the report outside a slice.
- Never end a report with a list of ideas, suggestions, follow-ups or "could be done" items.

## Quality checks

- Run `pnpm type-check` and `pnpm lint`; both must pass before you report a change done and before every commit.
- Inside a slice, a task commit made through `slice-next` or `slice-bulk` runs the targeted checks of the `slice-next` skill; the full checks run on the last task of each part and after every restack of a part, and must pass before that part is reported ready. Outside a slice the full checks run before every commit.
- Exception inside a slice: a check that fails only because a later task of the same slice adds the missing piece does not stop a commit or a task; see the `slice-next` skill. It is logged in the slice's Review queue.
- Never add a lint exclude, an `eslint-disable` comment or an inline coverage ignore, or lower a threshold to get green without asking the user.

## Stacked branches and pull requests

- A stack is a chain of branches where each one is based on the one below it. Keep it linear: update a branch on its parent only by rebase (`gh stack rebase`, or `git rebase --onto <parent> <old-parent-tip> <branch>`). Never merge a parent into a child to make a PR mergeable.
- Before you push a stack branch, check that it has no merge commits from its parent: `git rev-list --merges --count <parent>..<branch>` must print `0`.
- Rewriting a pushed stack branch is a force push. Push it only with `--force-with-lease=<branch>:<expected remote sha>`, and only after the user has approved that push in the session.
- Write review queue lines only for the kinds the `slice-judge` skill allows (`deviation`, `deferred`, `skipped`), and only in the part that causes them, so a rebase does not conflict on the slice file in every part. Report everything else in the final message.
- Before a PR is merged: the checks that apply to it ran, its base is the branch that is already merged or `main`, and `mergeable` is true for that base. A mergeable state alone does not prove the stack is correct.
- Merge bottom-up: merge the lowest open part, retarget the next PR to its new base, run its checks again, then merge it. Never merge a middle part while a lower one is still open.
- Before you say a stack is ready, state which PRs were checked, which commands ran, and which checks were not run.
