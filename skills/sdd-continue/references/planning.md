# Writing design.md and task.md

Write for an engineer who has not seen this codebase or this spec. What they cannot know is what you decided: which files, which names and signatures, which values from the spec, and which tests prove each task.

## Scope check

Each plan should produce working, testable software on its own. Independent parts of the same change can run together.

## File structure

- Each file has one clear responsibility.
- Files that change together live together. Split by responsibility, not by technical layer.
- In an existing codebase, follow established patterns. Do not unilaterally restructure.

## Task right-sizing

- A task is the smallest unit that carries its own test cycle and is worth a fresh reviewer's gate.
- Fold setup, configuration, scaffolding and documentation steps into the task whose deliverable needs them.
- Split only where a reviewer could meaningfully reject one task while approving its neighbor.
- Each task ends with an independently testable deliverable.

## Step granularity

Each step is one action with a checkable result:

1. Write the failing test.
2. Run it and confirm it fails for the expected reason.
3. Make the smallest implementation change.
4. Run it again and confirm it passes.
5. Run the regression scope.

A step is done when the implementer can write exactly one reasonable thing from it. That is the whole requirement: unambiguous, not complete.

## What a task contains

- Name project-relative paths in backticks in the task details. Include the files created, changed and tested.
- **Interfaces**: what the task consumes and what it produces. A task's implementer sees only their own task; this block is how they learn the names and types neighboring tasks use.
- **Steps**, each with its check.

## Execution waves

Adapt the generated plan to the actual change. Replace the example groups and waves together. A small fix may need only one task and one wave.

- Begin with `# Implementation Plan: <title>` and a brief `## Overview`. Under `## Tasks`, group related work with `- [ ] 1. <group>` and indent each `- [ ] 1.1 <behavior>` by two spaces. Use four spaces for its detail bullets. Include concrete file paths in backticks, the failing assertion, implementation and regression checks. End each behavior with `- _Requirements: RF-001, RF-002_` using the approved rule IDs.
- Infer dependencies from the design, code, shared artifacts, affected files and test fixtures. Put prerequisites first. Keep each behavior's test cycle together. Group only independent tasks with disjoint files and safe test environments in one wave. Schedule a checkpoint after all work it checks.
- In `## Notes`, explain ordering constraints, shared resources and review focus. Keep the seven Light SDD evidence fields together in the final `## Evidence` section.
- Place `## Task Dependency Graph` immediately after `## Notes`, before `## Evidence`. Use a fenced JSON object. Write the actual schedule into the file. Use consecutive numeric wave IDs starting at zero and string task IDs. Include each executable task exactly once, including checkpoints. Omit group IDs when their children are scheduled.

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["3.1"] }
  ]
}
```

Here 1.1 defines a contract, 2.1 and 2.2 implement independent consumers and 3.1 verifies integration. Compare the `sdd-status` preview with the intended order before review. Preserve existing plans on resume.

## Plan-level sections

- **Global constraints**: one line each, with exact values copied verbatim from the approved documents. Every task's requirements implicitly include this section.
- **Review focus**: the input classes or failure modes the spec implies but no task's tests exercise.

## What not to write

- Zero-decision lines: "TBD", "handle edge cases", "add appropriate validation", "write tests for the above", a type or function no task defines.
- Function bodies. A body appears only for an algorithm that the signature and tests do not determine.

## Self-review

Run these five checks before presenting:

1. **Spec coverage.** Can you point to a task that implements each rule? List any gaps.
2. **Step scan.** Does any step leave the implementer guessing?
3. **Type consistency.** A function called `clearLayers()` in one task and `clearFullLayers()` in another is a bug.
4. **Review focus.** Is it stated, and does it name real gaps?
5. **Proportion.** A plan several times longer than the spec it implements is a transcript of the program, not a plan.
