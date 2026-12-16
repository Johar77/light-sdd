---
name: sdd-continue
metadata:
  version: "0.3.0"
description: Advance exactly one reviewed personal SDD draft on sdd-continue or explicit approval. Handle edits and interrupted handoffs.
---

For edits, update only the requested document, preserve user changes, run sdd-status and present the revision. Do not approve a revision in the same turn.
On explicit user approval of the displayed draft, invoke sdd-continue exactly once. Do not refresh the displayed hash immediately before approving. A mismatch or validation failure stops the handoff. Report it and wait for review.
Read the approved dependencies and follow the returned stage:
- For design.md, use the six generated sections. For a bug, first follow the validation stage in ../sdd-debug/SKILL.md. Keep decisions tied to rules and preservation cases.
- For task.md, map each behavior to a failing test, a minimal change and regressions. Leave evidence for execution. Preserve valid work when revising.
- On TDD handoff, read ../sdd-tdd/SKILL.md and implement within the approved scope.
After editing a draft, run sdd-status and show its contents and review points. Warn that approving tasks starts implementation. Stop. Do not auto-approve, verify or archive.
