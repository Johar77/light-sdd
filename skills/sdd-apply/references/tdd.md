# Implement approved Light SDD tasks

Check sdd-status for an authorized TDD stage. Read the approved requirements.md or bugfix.md, design.md and task.md. Stop for re-review if the scope changes.

1. For one behavior, write the smallest failing test through the real entry point. For bugs, use the recorded reproducer. Run it and confirm the expected assertion fails. A setup error or an already passing test is not a valid red result.
2. Make the smallest implementation change. Rerun the same test with its assertions intact. Investigate unexpected failures.
3. Refactor while green, then rerun affected tests and checks for preserved behavior. Repeat for the remaining tasks.
4. Check off completed tasks. Record the actual Command, Red, Green and Regression results under Evidence, citing rule IDs where applicable. Report blockers. Leave Coverage, Code review and Verdict for sdd-verify.
