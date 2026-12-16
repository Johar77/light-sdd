# Writing design.md and task.md

Write for an engineer who has not seen this codebase or this spec. What they cannot know is what you decided: which files, which names and signatures, which values from the spec, and which tests prove each task.

## Scope check

Each plan should produce working, testable software on its own. If the approved documents cover several independent subsystems, say so and suggest separate changes instead of one plan.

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

- **Files**: `Create:`, `Modify: path:line-range`, `Test:`.
- **Interfaces**: what the task consumes and what it produces. A task's implementer sees only their own task; this block is how they learn the names and types neighboring tasks use.
- **Steps**, each with its check.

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
