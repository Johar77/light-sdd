---
name: sdd-fix
metadata:
  version: "0.4.0"
description: Start a personal SDD defect when the user requests sdd-fix. Investigate the root cause and write bugfix.md, design.md and task.md in one pass.
---

Confirm the intended project root and run `sdd-fix <slug> --project <root>` once. The CLI creates bugfix.md, design.md and task.md with their review state. Use the paths it returns under `<root>/sdd/changes/<slug>/`. If the command is unavailable, fails, or returns a different path, report the blocker and stop.
Investigate before proposing any fix:
1. Root cause. Read the whole error, reproduce through the existing entry point with a minimal case, and check recent changes. On multi-component paths, record what enters and leaves each boundary to locate where it breaks.
2. Pattern. Find a working path with the same inputs, read it completely, and list every difference.
3. Hypothesis. State one falsifiable cause and test it by changing a single variable in isolation. Record the observation. A failed hypothesis needs a new one, not another fix.
4. Fix plan. Repair the root cause, not the symptom. One change at a time, no bundled refactoring.
Then write all three drafts in this turn:
- bugfix.md: reproduction, actual, expected and preserved behavior, related rules, and the investigation evidence (control, evidence, recent changes, hypothesis). If reproduction is unreliable, record the missing evidence.
- design.md: the confirmed cause under Root Cause Validation, then the smallest fix and its unit testing strategy.
- task.md: each behavior mapped to a failing test, the minimal change and the regression run. Leave the Evidence fields empty; execution fills them.
Add a delta to bugfix.md only for an intentional rule change.
Run `sdd-status --project <root>`, present the three drafts, the evidence and unresolved questions, then stop. A revision request updates only the requested draft. Never approve, apply or implement.
