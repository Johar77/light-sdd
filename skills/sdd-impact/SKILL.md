---
name: sdd-impact
metadata:
  version: "0.5.2"
description: Produce an independent or pre-sync Git impact report with file-level coverage, downstream consumers and rollout risks.
---

Run sdd-impact at the repository root. Without an active change it writes sdd/impact.md. Use sdd-impact --standalone to force that mode against HEAD, and pass a base commit as `sdd-impact <base-commit>` for a branch comparison; the two cannot be combined. Read the printed scope, Git diff --stat with the same exclusions and rename settings, staged and unstaged changes, and untracked files. Check whether unrelated work is present and flag it. Do not change the index.

## Baseline and evidence

`references/evidence.md` carries the baseline commands and the evidence grading.

- Use the baseline the command prints. When you pass a merge-base commit yourself, confirm it instead of assuming main.
- Read staged, unstaged and untracked changes separately, and read the relevant untracked files so additions, deletions and renames are all covered.
- Never conclude "no changes" from a branch name or from one empty diff.
- Without a reliable baseline, state that this is a review of the current files and do not invent change sources.
- When the baseline or worktree ownership conflicts, propose a concrete choice and continue the checks that do not depend on it.

## Fill the report

Fill the generated impact.md. Keep the snapshot, branch, baseline and all file rows.

- Verify every path and add a module, behavior change and compatibility judgment. The compatibility column accepts only `yes`, `no` or `n/a`; the module and change columns need real text, and every file in the printed scope needs its row with the exact path and type.
- Inspect the actual diff for API contracts, table schemas, message formats and configuration keys. Declare all four surfaces, each once, with `yes` or `no`; `n/a` is not accepted there, and rows for the same surface must agree.
- Every row needs a contract-or-reason cell and an evidence cell with real text. A changed surface also needs its consumer and the coordinated upgrade decision, one row per consumer.
- Trace shared methods to HTTP/RPC clients, MQ handlers, UI actions, jobs and external readers. Use the diff as the entry point and follow the real call chain, data flow and state flow.
- Fill the five impact subsections and all six chapters with real text. `unknown`, `n/a`, `none`, `-`, `待确认` and `未知` count as unfinished everywhere except the compatibility column, so a placeholder keeps the report in DRAFT and `sdd-sync` refuses it.
- Never guess a missing external consumer. Investigate, and if it stays unknown, stop and ask the user instead of writing a placeholder.

## Risk and attribution

- Prioritize permissions, data consistency and critical business flows by impact, failure cost and occurrence conditions. Generic checklists are leads, not a mandate to expand the scope.
- Attribute each risk as new, amplified, historical or unknown.
- `Risk:` must be exactly High, Medium or Low. `Rollout:` is always required; `Fallback:` and `Metrics:` are required when the risk is High.
- Technical debt needs file evidence and a statement of how the next change increases the cost of understanding, modifying, verifying or coordinating.
- Keep static inference, actual execution and unverified items apart, and record the command, working directory, target version, exit code and observation.

## Complete and validate

Complete all five dimensions and the rollback, regression and rollout sections. Include test data, expected outcomes and integration owners. High risk requires fallback, triggers and monitored thresholds. Separate observed facts from planned tests.

Use `--change <name>` for a specified change. Re-run `sdd-impact` to validate. On a new snapshot the command backs up the old report, keeps the available analysis, and marks changed rows for review. Check new and removed files, confirm or update the retained conclusions, and replace the `Review` placeholder with the outcome. Only an explicit `sdd-impact` or `sdd-sync` request starts this workflow. Do not archive here.
