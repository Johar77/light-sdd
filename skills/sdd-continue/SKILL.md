---
name: sdd-continue
metadata:
  version: "0.5.3"
description: Confirm the reviewed requirements draft and generate design.md and task.md together on sdd-continue, or show the drafts waiting for apply.
---

Use the project root and the draft paths shown for the current review under `<root>/sdd/changes/`.

Carry `--change <name>` through all commands for a named review. On an explicit `--standard` request, promote the quick fix and complete its new design from the preserved investigation and repair notes, then present the revised drafts for review.

## Edits and approval

- For edits, update only the requested document, preserve user changes, run `sdd-status --project <root>` and present the revision. Do not approve a revision in the same turn.
- On a feature, an explicit user approval of the displayed requirements draft is the signal to invoke `sdd-continue --project <root>` exactly once. It confirms that draft and generates design.md and task.md together. Do not refresh the displayed hash immediately before approving.
- On a fix there is no confirmation gate: `sdd-continue` approves nothing and only creates a draft that is missing. The three drafts come from `sdd-fix`, and the next step after review is `sdd-apply`.
- If the command fails or a draft path is outside `<root>/sdd/changes/`, report the blocker and wait for review.
- Re-read the approved dependencies from disk, not from conversation memory. Files may have changed since you last saw them.
- If the context is unclear, ask the user before creating anything.
- The generated sections and CLI instructions are constraints for you, not content for the file. Never copy them into the draft.

## design.md

Use the generated sections: Architecture, Data Flow, Interfaces, Data Models, Error Handling and Unit Testing Strategy, plus Root Cause Validation on a fix.

Never rewrite a draft the user has already reviewed. If design.md is missing on a fix, investigate the cause first under `../sdd-fix/SKILL.md` and its debugging reference, then write it; reopen bugfix.md if the scope changed.

## task.md

Write the tasks for an engineer who has not seen this codebase or this spec. `references/planning.md` carries the full structure and the self-review.

- A task is the smallest unit that carries its own test cycle and is worth a fresh reviewer's gate. Fold setup, configuration, scaffolding and documentation into the task whose deliverable needs them. Split only where a reviewer could meaningfully reject one task while approving its neighbor.
- Each step is one action with a checkable result: write the failing test, confirm it fails, make the minimal change, confirm it passes, run the regression.
- Each task names its files (create, modify with path and lines, test) and its interfaces (what it consumes and produces).
- Follow [execution waves](references/planning.md#execution-waves). Derive the batches from code and design, write the explicit wave array, then show the preview and explain the order at review.
- State the global constraints copied verbatim from the approved documents, and name the review focus: the input classes or failure modes the spec implies but no task's tests exercise.
- Map each behavior to a failing test, a minimal change and regressions. Leave evidence for execution.
- Use Overview, Tasks, Notes, Task Dependency Graph and Evidence in template order. Nest numbered tasks under their groups and include requirement references. Leave the seven Evidence fields for execution and review.
- No "TBD", no "handle edge cases", no "add appropriate validation", no "write tests for the above", and no type or function name that no task defines.
- Do not write function bodies. A plan longer than the code it describes has written the code instead.

## Self-review before presenting

- Spec coverage: point to a task for every rule and list any gap.
- Step scan: every step lets the implementer write exactly one reasonable thing.
- Type consistency: the same type, signature and property name means the same thing in every task.
- Review focus is present and real.
- Proportion: the plan is a set of decisions, not a transcript of the program.

## Present and stop

Run `sdd-status --project <root>`, report the review points of design.md and task.md, then stop.

- Revisions go through another status and review.
- Never approve design.md or task.md here; `sdd-apply` validates and approves them.
- Do not apply, implement, verify or archive.
