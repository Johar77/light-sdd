---
name: sdd-status
metadata:
  version: "0.5.1"
description: Show the current Light SDD stage, review files, approvals and next action when asked for sdd-status or SDD 进度.
---

Confirm the target repository. If several changes or candidate roots exist and you cannot locate one uniquely, ask which one instead of guessing.

Run sdd-status --project <root>. Show the root, the current draft paths, the stage, the approvals and the next step.

Also report the gaps: what is missing, what was not checked, and which items are unverified.

- Report only what the command printed in this turn. Never describe work state with "should", "probably" or "seems to", and never relay a delegated agent's success without checking the diff.
- Point to the next step as guidance only. Never act on it.

Stop after reporting. Never advance, implement or approve on a status request.
