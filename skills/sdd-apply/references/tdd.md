# Implement approved Light SDD tasks

The coordinator checks sdd-status for an authorized TDD stage and reads the approved documents from disk. For parallel work, each worker follows this cycle for its assigned task and returns evidence to the coordinator. Stop for re-review if the scope changes.

## Iron law

No production code without a failing test first. If you did not watch the test fail, you do not know if it tests the right thing.

Wrote code before the test? Delete it and start over.

- Do not keep it as "reference".
- Do not "adapt" it while writing tests.
- Do not look at it.
- Delete means delete.

## 1. Red

For one behavior, write the smallest failing test through the real entry point. For bugs, use the recorded reproducer.

- Before writing it, name the production change that would make this test fail.
- Derive the expectation independently: literals and hand-checked fixtures, never a value computed by the code under test.
- One thing per test. An "and" in the name means split it.
- Use real code. Mock only when unavoidable, and a mock earns no assertions.

Verify red. This step is mandatory.

- The test fails, not errors.
- The failure message is the expected one.
- It fails because the behavior is missing, not because of a typo or a setup error.

A setup error or an already passing test is not a valid red result. Test passes: you are testing existing behavior, so fix the test. Test errors: fix the error and rerun until it fails correctly.

## 2. Green

Make the smallest implementation change that passes the same test.

- Do not add features, refactor other code or "improve" beyond the test.
- Rerun the same test with its assertions intact.

Verify green. This step is mandatory.

- In a wave, workers run focused checks. The coordinator runs the project suite after workers finish so one worker's red test cannot contaminate another's green check.
- A scope statement in your task bounds the deliverable, not your verification.
- Every failure that run shows, including one you did not cause, goes in your report by name.
- A red test you watched scroll past and did not mention is a report falsified by omission.

## 3. Refactor

Refactor only while green. Keep the tests green and do not add behavior. Rerun the affected tests and the checks for preserved behavior. Return the result for the assigned task.

## 4. Record evidence

Only the coordinator checks off completed tasks and records the actual Command, Red, Green and Regression results under Evidence. Preserve earlier results and identify each task and applicable rules. Report blockers honestly. Leave Coverage, Code review and Verdict for sdd-verify.

- Each field appears exactly once, with a real value. `N/A`, `none`, `unknown`, `待确认`, `-` and `{{...}}` count as unfinished, and `sdd-verify` rejects them.
- Keep Verdict first in the default template and leave a blank line between fields. Put a brief result on each field line and use bullets for additional checks or failure details.
- Record exact commands or manual procedures once under Command, with a separate bullet per command when there are several. Include the working directory, checked version and exit status. Refer to those checks by name or a short identifier in Red, Green and Regression.
- Write results only inside `## Evidence`. Keep the approved `## Task Dependency Graph` intact. Check off the group when all of its children are complete.

## Verification checklist

- Every new function has a test.
- You watched it fail.
- It failed for the right reason.
- The implementation is minimal.
- The full suite is green.
- The output is clean, with no new warnings.
- Real code is used, not mocks that hide behavior.
- Boundary and error cases are covered.

Cannot check all boxes? You skipped TDD. Start over.

## When stuck

- Test too complicated: the design is too complicated. Simplify the interface.
- Must mock everything: the code is too coupled. Use dependency injection.
- Test setup is huge: extract helpers. Still complex? Simplify the design.

## Exceptions

Throwaway prototypes, generated code and configuration files may skip the cycle, and only with the user's permission. "Skip TDD just this once" is rationalization, not an exception.

## Mutation check

For each realistic mutation of the implementation, at least one test should fail. If none does, the test proves nothing.
