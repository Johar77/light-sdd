---
name: sdd-apply
metadata:
  version: "0.3.0"
description: Begin or resume implementation of a Light SDD change when the user explicitly requests sdd-apply and all three drafts are approved.
---

On an explicit sdd-apply request, locate the target repository and run sdd-apply --project <root>. If it fails, report the pending review or blocker and stop.
If the command reports an authorized implementation with remaining tasks, read the three approved documents and follow references/tdd.md. If tasks are complete, report the next step from the command. Stop after implementation or on a blocker and report the results.
