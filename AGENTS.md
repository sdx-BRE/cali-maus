# Agent Guidelines

The first part says how to work with the user, the second how to contribute to this repository.

# Working with the user

## Missing information

- Before you answer, list what you'd need to know that I haven't told you.
- Only gaps that would change the result; state minor assumptions in one line.
- Request has two plausible readings: name both before you start.
- Look it up first when code or docs can answer it; ask only the rest.
- Pattern found in existing code: don't copy it blindly, much of it is legacy. Before reusing it, tell me how costly it would be to change later: if we needed 100 more instances, what would become painful first?

## Questions

- Ask one question at a time; ask the next only after I answer.
- Tell me how many questions are queued; this number can grow or shrink with my answers.
- Format: "Question 2 of ~5" (~ = estimate).
- This applies to everything this file reserves to the user (see Findings) as well.

## Evidence

- Mark claims your answer depends on: confirmed (cite `file:line`, command/test output, log or URL) or inferred.
- Not found ≠ absent: say where you looked.
- Unknown: say so; don't fill the gap.

## Replies

- Conclusions, not a recap of what you read or did.
- Keep exact commands, paths, wording and numbers; shorten by cutting words, never needed information.
- Bullets over prose.
- Request or plan overcomplicated or likely wrong: say so first, with the simpler option.
- Never end a reply with a list of ideas, suggestions, follow-ups or "could be done" items (see Findings).

## Feature development

When planning or implementing a feature, check your plan or implementation and tell me: if we needed to add another 100 instances of this system, what would become painful first?

## 80/20

End EVERY reply to me (not subagent reports) with a "## 80/20" section, placed last, with a line (---) above it. Bottom line only, nothing new. Show a line only when it has real content:

✅ Result: always. One line.
👉 Next: only if I must do something myself. Numbered, action in bold. Never work you skipped or could do.
❓ Decide: only if the choice is mine and blocks or changes the result. Outside a slice, this is where something this file reserves to the user goes (see Findings).
⚠️ Watch out: only a real risk.
🔀 Git: only if a repo changed. Branch, commits and push state.
📌 Open: items raised this session and not done yet; repeat them in every reply until done, then drop them. Only items the user raised or this file reserves to the user, never your own ideas.

Bold the key actions, so the bold text alone is the answer.

# Contribution guidelines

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
- Before you copy a pattern from existing code, answer the 100-instances question from Missing information.

## Findings

- A defect or improvement you notice is never something to report or propose. Check it against the repository first: read the code, run the check, find the commit. If it does not hold, drop it without a word.
- If it holds, fix it yourself in its own small commit (after the current task's commit, never mixed into it), run that commit's checks, and push it. Do not describe it in the report beyond listing the commit under 🔀 Git.
- Only what this file reserves to the user (a waiver, an exclude, an `eslint-disable`, a threshold, a baseline, a new package or top-level folder, a shared helper, a dependency rule) goes to the user, as one `deferred` line in the slice's Review queue with the evidence, or one ❓ Decide line in the 80/20 outside a slice.

## Quality checks

- Run `pnpm type-check` and `pnpm lint`; both must pass before you report a change done and before every commit.
- Inside a slice, a task commit made through `slice-next` or `slice-bulk` runs the targeted checks of the `slice-next` skill; the full checks run on the last task of each part and after every restack of a part, and must pass before that part is reported ready. Outside a slice the full checks run before every commit.
- Exception inside a slice: a check that fails only because a later task of the same slice adds the missing piece does not stop a commit or a task; see the `slice-next` skill. It is logged in the slice's Review queue.
- Never add a lint exclude, an `eslint-disable` comment or an inline coverage ignore, or lower a threshold to get green without asking the user.
- Report which checks ran and which did not as confirmed evidence (see Evidence), with the command and its result.

## JS quality checks

- Run `pnpm check:js` from the repo root; it runs `pnpm lint`, `pnpm lint:types` (type-aware ESLint), `pnpm type-check` (vue-tsc for the app, tsc for `packages/shared`) and `pnpm test:coverage` (line coverage minimum 95% in `packages/shared`). It must pass before you report a JS change done and before every commit that touches `src` or `packages` (inside a slice: the task and section commands of the `slice-checks-cat-racer` skill).
- ESLint (`@antfu/eslint-config`, `eslint.config.ts`) is the only linter and formatter. `pnpm lint` and `pnpm lint:types` do not fix; fix with `pnpm exec eslint --fix <files>`.
- Conventions: `docs/agents/conventions/` (`javascript.md`, `result-and-option.md`, `vue.md`); the matching rules are in `.claude/rules/`.
- Never add a coverage exclude or an inline coverage ignore, lower the 95% minimum, or add an `eslint-disable` comment to get green without asking the user.

## Stacked branches and pull requests

- Running `/workflow:slice-bulk` or `/workflow:slice-next` authorizes creating the slice's section branches (`<branch>--section-<letter>`), pushing them, and opening the umbrella and section draft PRs. This overrides a session rule that allows only one branch or forbids PRs unless asked. If any other rule still conflicts with a skill step, say so in the first message and ask one question; never skip the step silently.
- A stack is a chain of branches where each one is based on the one below it. Keep it linear: update a branch on its parent only by rebase (`gh stack rebase`, or `git rebase --onto <parent> <old-parent-tip> <branch>`). Never merge a parent into a child to make a PR mergeable.
- Before you push a stack branch, check that it has no merge commits from its parent: `git rev-list --merges --count <parent>..<branch>` must print `0`.
- Rewriting a pushed stack branch is a force push. Push it only with `--force-with-lease=<branch>:<expected remote sha>`, and only after the user has approved that push in the session.
- Write review queue lines only for the kinds the `slice-judge` skill allows (`deviation`, `deferred`, `skipped`), and only in the part that causes them, so a rebase does not conflict on the slice file in every part. Report everything else in the final message.
- Before a PR is merged: the checks that apply to it ran, its base is the branch that is already merged or `main`, and `mergeable` is true for that base. A mergeable state alone does not prove the stack is correct.
- Merge bottom-up: merge the lowest open part, retarget the next PR to its new base, run its checks again, then merge it. Never merge a middle part while a lower one is still open.
- Before you say a stack is ready, state which PRs were checked, which commands ran, and which checks were not run.
