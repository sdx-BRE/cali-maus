---
name: slice-storage-repo
description: Use when a slice or review skill needs storage for slice files in the cat-racer repository (docs/agents/slices).
---

# Slice storage: `docs/agents/slices` in this repo

**Delegation guardrail:** This adapter spawns no agents; the caller owns delegation. Helpers use explicit Haiku by default or Sonnet for justified judgment, never model inheritance. Opus/Sol/other premium or unknown models require explicit user approval.

Defines the storage operations the `slice-*` skills call (`slice-next`, "Adapters"). `<repo>` is the cat-racer checkout; it is the only repo. Slice files are committed with the code, so every session (local or cloud) sees the same plan.

## locate

- **Ticket**: optional. A GitHub issue number from the arguments (`12` or `#12`), else `none`.
- **Slice file**: `docs/agents/slices/NNN-<slug>.md` with a `slice:` frontmatter field. With a slug in the arguments, the file ending in `-<slug>.md`. Without one, the files with `slice: open` and unchecked tasks: the one whose `Branch` or a section branch is checked out, else the lowest `NNN`.
- **New slice**: `NNN` is the next free three-digit number in `docs/agents/slices/`; `<slug>` is kebab-case and names the thing.

## review-locate

Given a PR's source branch, the slice file (including `slice: done`) whose `Branch` or a derived section branch matches it, read from that branch. Return the one match, no match, or all candidates; never pick one silently.

## context

`AGENTS.md`, `README.md`, the slice file, and every other file in `docs/agents/` the slice or `AGENTS.md` names.

## code-root

`<repo>`. The `## Repos` table has one row with path `.`. No repo needs the user's confirmation per commit.

## create

Write `docs/agents/slices/NNN-<slug>.md` with this frontmatter above the slice format:

```yaml
---
date: YYYY-MM-DD
ticket: none   # or the issue number
slice: open
---
```

The umbrella `Branch` is `feat/<slug>` (or `fix/<slug>` for a fix), created from `main`; `Target` is `main`.

## publish-plan

Commit the slice file as the first commit on `Branch` (`docs: plan <slug>`) and push it with `-u`. No separate branch or PR for the plan; the plan is reviewed in the umbrella PR.

## save

Write the file in place. Use `slice: blocked` while `## Blockers` has an entry, `slice: open` otherwise; keep `slice: done` on a finished slice unless asked to reopen it.

The main session commits slice-file changes on its own as `docs: update slice <slug>`, on the current section branch (or `Branch` without sections): at each section boundary and at the end of a run. Never inside a task commit, never by a worker.

## tick

The main session ticks the task's checkbox after verifying its commit and checks. Workers never edit the slice file. A tick is committed with the next `save` commit; an unchecked box is not proof that the code is missing (check the commits).

## capture

None.

## log

None.

## finish

Set `slice: done` and commit it with `save`.

## report

None: a review stays in the conversation.

## follow-ups

An unchecked `- [ ] <goal>: <idea>` in `docs/agents/follow-ups.md` (create it when missing). Planned: tick it and append ` → planned in <slice file name>`. Finished: tick it.

## glossary

`docs/agents/glossary.md`, one line per word: `**<word>**: <meaning>`. Ask the user before adding a word.

## ticket-link

`https://github.com/sdx-BRE/cat-racer/issues/<n>`; with `ticket: none` the PR descriptions get no `Ticket:` line.
