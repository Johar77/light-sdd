---
name: sdd-continue
metadata:
  version: "0.3.0"
description: Advance exactly one reviewed personal SDD draft on sdd-continue or explicit approval. Handle edits and interrupted handoffs.
---

For edits, update only the requested document, preserve user changes, run sdd-status and present the revision. Do not approve a revision in the same turn.
On explicit user approval of the displayed draft, invoke sdd-continue exactly once. Do not refresh the displayed hash immediately before approving. A mismatch or validation failure stops the handoff. Report it and wait for review.
Read the approved dependencies and follow the returned stage:
- For design.md, use the generated sections. For a bug, first test the cause hypothesis by changing one variable in isolation, observe the result and trace the relevant call path. Record counterexamples and investigate another hypothesis if needed. Reopen the problem draft if the scope changed. Explain the confirmed cause before proposing a fix and retain the original input, entry point and expected result for regression. Keep decisions tied to rules and preservation cases.
- For task.md, map each behavior to a failing test, a minimal change and regressions. Leave evidence for execution. Preserve valid work when revising.
- After task approval, report the pending apply stage and hand control back to the user. Starting implementation requires a separate sdd-apply request.
After editing a draft, run sdd-status and show its contents and review points. Stop. Do not auto-approve, apply, verify or archive.
