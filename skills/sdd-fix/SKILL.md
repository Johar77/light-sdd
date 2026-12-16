---
name: sdd-fix
metadata:
  version: "0.3.0"
description: Start a personal SDD defect when the user requests sdd-fix. Prepare the problem statement before design.
---

Run sdd-fix <slug> at the project root. Read the generated bugfix.md and related domain rules. Reproduce through the existing entry point, record the actual, expected and preserved behavior, and compare with a working case. Capture sanitized errors, frequency, recent changes and the first observed divergence. Record a falsifiable cause hypothesis and a minimal experiment. If reproduction is unreliable, record the missing evidence. Add a delta only for an intentional rule change.
Run sdd-status, present evidence and unresolved questions, then stop for review. Do not write design, tests or product code yet.
