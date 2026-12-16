# Baseline and evidence discipline for sdd-impact

## Fix the baseline

- Default mode: the baseline commit the command prints, compared to the whole worktree, excluding `sdd/.local/`, `sdd/changes/`, `sdd/archive/` and `sdd/impact.md`, with renames counted as a deletion plus an addition:
  `git diff --no-renames <baseline> -- . ':(exclude)sdd/.local' ':(exclude)sdd/changes' ':(exclude)sdd/archive' ':(exclude)sdd/impact.md'`
- Untracked files: `git ls-files --others --exclude-standard` with the same exclusions.
- Branch comparison: the base commit you pass to `sdd-impact <base-commit>`. Confirm it instead of assuming main.
- Read the staged and unstaged changes separately as well: `git diff --cached` and `git diff`.
- Read the relevant untracked files so additions, deletions and renames are covered, and record a content fingerprint for related modifications.
- Never conclude "no changes" from a branch name or from one empty diff.
- Without a reliable baseline, state that this is a review of the current files and do not invent change sources.

## Trace from the diff outward

- Use the diff as the entry point and follow the real call chain, data flow and state flow to find upstream and downstream consumers, existing contracts and compatibility impact.
- Unmodified callers, configuration, data migrations and old clients can still be affected.
- Choose the paths to investigate by impact, failure cost and occurrence conditions. Generic checklists are leads; do not expand the scope mechanically.
- When the baseline or worktree ownership conflicts, propose a concrete choice and continue the checks that do not depend on it.

## Attribute and grade

- Attribute each finding as new, amplified, historical or unknown, based on a reliable comparison baseline.
- Technical debt needs file evidence and a statement of how the next concrete change keeps increasing the cost of understanding, modifying, verifying or coordinating.
- Record the command, working directory, target version, exit code and the actual observation.
- Keep static inference, actual execution and unverified items apart.
- Never score an unverified item as a confirmed fact, and never guess a missing external consumer.
