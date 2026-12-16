---
name: sdd-continue
metadata:
  version: "0.4.0"
description: Confirm the reviewed requirements draft and generate design.md and task.md together on sdd-continue, or show the drafts waiting for apply.
---

Use the project root and the draft paths shown for the current review under `<root>/sdd/changes/`. For edits, update only the requested document, preserve user changes, run `sdd-status --project <root>` and present the revision. Do not approve a revision in the same turn.
On explicit user approval of the displayed requirements draft, invoke `sdd-continue --project <root>` exactly once. Do not refresh the displayed hash immediately before approving. If the command fails or a draft path is outside `<root>/sdd/changes/`, report the blocker and wait for review.
Read the approved requirements and complete the generated drafts:
- For design.md, use the generated sections. For a bug, first test the cause hypothesis by changing one variable in isolation, observe the result and trace the relevant call path. Record counterexamples and investigate another hypothesis if needed. Reopen bugfix.md if the scope changed. Explain the confirmed cause before proposing a fix and retain the original input, entry point and expected result for regression.
- For task.md, map each behavior to a failing test, a minimal change and regressions. Leave evidence for execution.
Run `sdd-status --project <root>`, report the review points of design.md and task.md, then stop. Revisions go through another status and review. Never approve design.md or task.md here; `sdd-apply` validates and approves them. Do not apply, implement, verify or archive.
