---
name: branch-cleanup
description: Find branches whose work is already in main, locally and on origin, and print copy-paste commands to delete them. Use when the user asks to clean up, prune or delete merged, old or stale branches.
---

# Branch cleanup

Find the branches whose work is already in `main`, locally and on `origin`, and print the commands that delete them for the user to run in their own terminal. Claude reads and reports; it deletes nothing unless the user explicitly asks it to in that conversation. Keep open pull requests and unmerged work.

## Steps

1. Refresh: `git fetch --prune origin`. Retry network failures with backoff (2s, 4s, 8s, 16s). `--prune` also drops remote-tracking refs whose branch is already gone from origin. Claude may run these read-only commands and the fetch itself to build the list.
2. Protect: never delete `main`, `origin/HEAD`, or the current branch (`git branch --show-current`). If the current branch is a candidate, first run `git switch main && git pull --ff-only origin main`.
3. Find the merged branches. A branch counts as merged when either check holds:
   - Ancestry: its tip is contained in `origin/main`. Git sees this for merge commits and fast-forwards.
   - Pull request: its PR is merged, meaning `merged_at` is set. Squash and rebase merges leave no ancestor, so ancestry alone misses them. Get the merged head branches with the GitHub MCP tool `list_pull_requests` (`state: all`, read `head.ref` and `merged_at`), or with `gh` in the user's terminal (see Commands).
   Skip a branch with an open PR. Skip a branch whose PR was closed without merging. Skip any branch that is in neither set, and list it as unmerged.
4. Report a table: branch, how it counts as merged (ancestor or PR number), and what is kept and why. The user chooses which branches go.
5. Print the deletion commands from Commands, with the branch names filled in, as copy-paste blocks for the user's terminal. Use `git branch -d` locally, which refuses unmerged work. A branch merged by PR but not by ancestry (a squash merge) makes `-d` refuse; print `-D` for that one branch only, and only after the user confirms it by name. Print `git push origin --delete <branch> ...` for origin.
6. Always print the three local cleanup blocks from Commands (`[gone]` upstream, never pushed, and delete every local branch except `main`), in every run, even when the user asked only about remote branches. Print them after the remote commands.
7. End with the verify commands (`git fetch --prune origin`, `git branch -r`) for the user to run after deleting. Run the deletions yourself only when the user explicitly asks you to; then run the verify commands and report what remains.

## Commands

Merged remote branches, excluding `main` and `HEAD`:

```
git for-each-ref --format='%(refname:strip=3)' refs/remotes/origin --merged origin/main | grep -v -x -e main -e HEAD
```

Merged head branches of merged PRs, for the squash-merge check (needs `gh`):

```
gh pr list --state merged --limit 500 --json headRefName --jq '.[].headRefName'
```

Merged local branches, excluding `main` and the current branch:

```
git branch --merged origin/main | sed 's/^[* ]*//' | grep -v -x -e main -e "$(git branch --show-current)" | xargs -r git branch -d
```

Delete merged remote branches, using the names from the list above and confirmed by the user:

```
git push origin --delete <branch1> <branch2> <branch3>
```

Drop remote-tracking refs for branches already deleted on origin:

```
git fetch --prune origin
```

Local branches whose remote branch is gone (`[gone]`, deleted on origin), excluding `main`. Always print this block in every run: the user's clone is not visible to Claude, so it must be run in their terminal. It uses `-D`, which drops unmerged local commits; say so next to the block. bash / zsh:

```
git for-each-ref --format='%(refname:short) %(upstream:track)' refs/heads | awk '$2=="[gone]"{print $1}' | grep -v -x main | xargs -r git branch -D
```

Local branches that never had a remote (no upstream at all), excluding `main`. Always print this block in every run, with the same `-D` warning. bash / zsh:

```
git for-each-ref --format='%(refname:short)|%(upstream)' refs/heads | awk -F'|' '$2==""{print $1}' | grep -v -x main | xargs -r git branch -D
```

Delete every local branch except `main`. Always print this block in every run too, with the `-D` warning: it removes every local branch, including unmerged work, and is for a clone that only holds leftovers. fish:

```
for b in (git branch --format='%(refname:short)' | grep -v -x main)
    git branch -D $b
end
```

bash / zsh:

```
git branch --format='%(refname:short)' | grep -v -x main | xargs -r git branch -D
```

Drop leftover remote-tracking refs of a remote that no longer exists, such as `bundle/` (`git remote remove` fails when the remote is gone; fish):

```
for r in (git for-each-ref --format='%(refname)' refs/remotes/bundle)
    git update-ref -d $r
end
```

Print these commands with the branch names filled in, as copy-paste blocks in the order above. Never leave a placeholder in a command.
