---
name: sdd-debug
metadata:
  version: "0.3.0"
description: Investigate a personal SDD bug or verify its cause when invoked by sdd-fix or sdd-continue.
---

Respect the current phase. During bugfix.md, reproduce via existing entry points, capture sanitized errors, frequency, recent changes and the earliest difference from a working path. Write one falsifiable hypothesis and a minimal test. If reproduction is unreliable, document missing evidence.
During design.md, change one variable in an isolated experiment, observe the result and trace the relevant call path. If disproved, record the counterexample and investigate another hypothesis. Reopen the problem draft if its scope changed. Explain the confirmed cause before proposing a fix. Preserve the original input, entry point and expected result for regression. Leave product edits and formal tests to the approved TDD stage.
