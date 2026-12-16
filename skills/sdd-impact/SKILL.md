---
name: sdd-impact
metadata:
  version: "0.3.0"
description: Produce an independent or pre-sync Git impact report with file-level coverage, downstream consumers and rollout risks.
---

Run sdd-impact at the repository root. Without an active change it writes sdd/impact.md. Use sdd-impact --standalone to force that mode. For a branch comparison use sdd-impact <merge-base-commit> in standalone mode. Read the printed scope, Git diff --stat with the same exclusions and rename settings, staged and unstaged changes, and untracked files. Check whether unrelated work is present and flag it. Do not change the index.
Fill the generated impact.md. Keep the snapshot, branch, baseline and all file rows. Verify every path and add a module, behavior change and compatibility judgment. Inspect the actual diff for API contracts, table schemas, message formats and configuration keys. For each changed item add a yes row per consumer, naming the contract, concrete reader or caller, source evidence and coordinated upgrade decision. Trace shared methods to HTTP/RPC clients, MQ handlers, UI actions, jobs and external readers. For unchanged surfaces give evidence and use N/A in inapplicable cells. Never guess missing external consumers. Mark unknowns and stop sync pending confirmation.
Complete all five dimensions and the rollback, regression and rollout sections. Include test data, expected outcomes and integration owners. High risk requires fallback, triggers and monitored thresholds. Separate observed facts from planned tests. Re-run sdd-impact to validate. If scope changed, reconcile the refreshed draft with the saved previous copy. Do not archive.
