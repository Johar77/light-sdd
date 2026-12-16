---
name: sdd-tdd
metadata:
  version: "0.3.0"
description: Implement approved personal SDD tasks using red, green, refactor and regression checks. Invoked after the task approval handoff.
---

Check sdd-status for an authorized TDD stage. Read the three approved documents. Stop and request re-review if scope changes.
1. For one behavior, write the smallest failing test through the real entry point. For bugs use the recorded reproducer. Run it and confirm the expected assertion fails. A setup error or an already passing test is not red.
2. Make the smallest implementation change. Rerun the same test without weakening assertions. Investigate unexpected failures.
3. Refactor only while green. Rerun affected tests and preserved behavior. Repeat for remaining behaviors.
4. Check off actual progress. Record Command, Red, Green and Regression under Evidence in task.md, including rule IDs and actual results. Report blockers honestly. Leave Coverage, Code review and Verdict for sdd-verify. Never sync from this stage.
