---
name: sdd-apply
metadata:
  version: "0.5.3"
description: Begin or resume implementation of a Light SDD change when the user explicitly requests sdd-apply. The command validates and approves the drafts first.
---

On an explicit sdd-apply request, locate the target repository and run `sdd-apply --project <root>`, with `--change <name>` if a change was specified. The command checks completeness and the last displayed revision before approving the drafts together. Use the revision the user reviewed.

- If the CLI reports an unseen or changed revision, run `sdd-status` for the same target, present the result and stop for fresh review. If it lists draft problems, fix those items, present the new revision and stop for review.
- While it reports a problem, do not assume another draft is ready and do not start implementation.

## Implement

If the command reports an authorized implementation with remaining tasks, read the approved documents from disk and follow `references/tdd.md`. A quick fix contains Tasks and Evidence in `bugfix.md`. Other changes use `task.md`.

Pin every subsequent command to `--project <root> --change <name>` from the result. Keep one coordinator for this change. For a checklist without a dependency graph, implement one unchecked task at a time in document order. If the document has a graph but the CLI shows no current wave while work remains, stop and check the CLI version or diagnostics.

## Execute the current wave

1. Use only the unfinished IDs under `当前批次`. Read each task's details, requirement references and Notes to identify prerequisites and file ownership. Check for shared outputs, test fixtures, and files one worker needs while another edits them. Serialize tasks within the wave when isolation is uncertain or the host cannot delegate. Respect user and host limits on parallelism.
2. For independent tasks, dispatch one implementation subagent per ID concurrently in the same turn, up to available capacity. Give each the project root, approved documents, exact task, prerequisite results, owned paths and TDD guide. Run a lone task directly. Keep each task's red, green and refactor steps in order.
3. Workers edit only their owned files. Never let workers edit SDD documents, check boxes, invoke workflow commands, stage or commit other work, or delegate further. Require the changed paths, actual commands, red assertion, green result, relevant regressions and blockers by ID. If a new shared write is needed, pause that task before editing.
4. Wait for all dispatched workers, including on partial failure. Inspect each diff and test result, reconcile with the current working tree and check for collisions. Run the combined regression suite once workers have stopped writing. Report every failure. Keep failed, unverified or conflicting work unchecked. Preserve independently verified successes for resume.
5. The coordinator alone records progress. Recheck `sdd-status` and the exact task text before writing. Stop on changed approval, unexpected progress or a stale wave. Append results by ID under the existing Evidence fields and mark only fully completed tasks `- [x]`. Never silently narrow or defer behavior. Rerun `sdd-status` and confirm the expected progress. On a blocker, pause before dispatching more work.
6. Check off the parent only when all its children are complete. Groups are summaries and receive no separate worker. Preserve the approved graph in its original position. Repeat with the reported pending IDs until the CLI reports TDD complete. Never launch a later wave while any earlier task is pending. On resume inspect partial edits and existing evidence before continuing.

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
