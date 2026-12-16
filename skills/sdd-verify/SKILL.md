---
name: sdd-verify
metadata:
  version: "0.3.0"
description: Review personal SDD implementation against the approved spec and inspect the actual diff when the user asks for sdd-verify.
---

Read sdd-status, the approved documents, current domain spec and actual changes from the recorded baseline including untracked files. Use the baseline shown by sdd-status. Review every affected rule and preserved behavior against code and assertions. Rerun relevant tests. Do not infer success from checked boxes.
Review the diff for correctness, missing cases, data loss, compatibility, authorization, errors and maintainability. Record severity, file and line, consequence, and a concrete fix for each finding. If none, name reviewed paths, evidence and residual risks. Report any scope gaps.
Write Coverage, Code review and Verdict in task.md under Evidence. Use BLOCKED for unresolved blockers, unverified requirements or failing tests. Use PASS only after all gates hold. Run sdd-verify and relay its actual result. A changed diff needs a fresh review. Never silently fix findings, merge or archive.
