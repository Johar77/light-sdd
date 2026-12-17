---
name: sdd-sync
metadata:
  version: "0.5.3"
description: Synchronize approved personal SDD rules and archive a verified change on an explicit sdd-sync request.
---

Check sdd-status for the intended change and successful verification. Use the same `--change <name>` for status, analysis and sync when the user specified a target. If verification is stale or missing, stop for sdd-verify.

Load `../sdd-impact/SKILL.md` and run its complete analysis by default. Reuse a current report after checking its evidence. Do not skip consumer tracing. Stop for unresolved risks, missing consumers or an incomplete report: `sdd-sync` requires a report that passes for the current snapshot.

## What the command does

`sdd-sync` performs the merge and the archive itself, in one run. There is no window in which you edit the spec or the change folder by hand.

- It rechecks the verification stamp against the current diff, documents and check script, runs `sdd/check.mjs` if the project has one, and requires a passing impact report.
- It merges any approved delta into `sdd/specs/<domain>/spec.md` and moves the change to `sdd/archive/<date>-<name>/`. A quick fix archives `bugfix.md` and `impact.md` after the impact report confirms Low risk and unchanged contracts. `references/merge.md` carries the merge semantics and conflicts.
- It closes the change, so a second `sdd-sync` has no active change to work on. Do not plan a retry.

## Before running it

- Do not infer task completion from artifact status. The CLI counts only `x` and `X` checkbox markers, and it requires every task checked, all seven Evidence fields and `Verdict: PASS`.
- Never hand-edit `sdd/specs/` and never copy a delta into a spec. If a draft is wrong, revise it: that revokes the approvals and the verification, so it needs `sdd-apply` and then `sdd-verify` again.
- Run it inline and wait for it. Never delegate it to a background task.

## Report

Run sdd-sync once for the authorized change.

- If it reports a conflict or a failed check, report the exact message and stop. Do not work around it and do not claim the sync succeeded.
- After it succeeds, read the archive path it prints and the merged spec, then show the archive path, the rule changes, the gaps and the follow-ups.
- When the evidence is insufficient, say so instead of giving an unconditional pass.
- Never commit or publish automatically.
