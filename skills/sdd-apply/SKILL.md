---
name: sdd-apply
metadata:
  version: "0.5.2"
description: Begin or resume implementation of a Light SDD change when the user explicitly requests sdd-apply. The command validates and approves the drafts first.
---

On an explicit sdd-apply request, locate the target repository and run `sdd-apply --project <root>`, with `--change <name>` if a change was specified. The command checks completeness and the last displayed revision before approving the drafts together. Use the revision the user reviewed.

- If the CLI reports an unseen or changed revision, run `sdd-status` for the same target, present the result and stop for fresh review. If it lists draft problems, fix those items, present the new revision and stop for review.
- While it reports a problem, do not assume another draft is ready and do not start implementation.

## Implement

If the command reports an authorized implementation with remaining tasks, read the approved documents from disk and follow `references/tdd.md`. A quick fix contains Tasks and Evidence in `bugfix.md`. Other changes use `task.md`.

- Work one task at a time and keep code changes minimal and scoped to that task.
- Before editing a checkbox, confirm the checkbox text at that path still matches the task. If it does not, rerun `sdd-status --project <root>` and use the refreshed location.
- Mark a task `- [x]` only when its specified behavior is fully implemented, not when it is partially done or deferred. Then rerun `sdd-status --project <root>` and confirm the progress changed.
- Never silently narrow, defer or simplify away specified behavior.

## Pause conditions

Stop and report instead of guessing when:

- a task is unclear
- the implementation exposes a design problem: propose updating the drafts
- the work goes beyond the approved scope: surface the added scope and ask, do not absorb it silently
- an error or blocker appears
- the user interrupts

A pause report names what is done, the blocker, and the options: continue, revise the drafts, stop, or another approach. Then ask what to do.

## Finish

If tasks are complete, report the next step from the command. Leave Coverage, Code review and Verdict to sdd-verify. Stop after implementation or on a blocker and report the results. Never sync from this stage.
