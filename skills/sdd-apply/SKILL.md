---
name: sdd-apply
metadata:
  version: "0.4.0"
description: Begin or resume implementation of a Light SDD change when the user explicitly requests sdd-apply. The command validates and approves the drafts first.
---

On an explicit sdd-apply request, locate the target repository and run `sdd-apply --project <root>`. The command checks every unapproved draft for completeness and approves them together before authorizing implementation. If it lists problems, fix exactly those items in the drafts, show the result with `sdd-status --project <root>` and wait for review. Never work around a reported problem.
If the command reports an authorized implementation with remaining tasks, read the three approved documents and follow references/tdd.md. If tasks are complete, report the next step from the command. Stop after implementation or on a blocker and report the results.
