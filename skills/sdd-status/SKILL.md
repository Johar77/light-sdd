---
name: sdd-status
metadata:
  version: "0.5.3"
description: Show the current Light SDD stage, review files, approvals and next action when asked for sdd-status or SDD 进度.
---

Confirm the target repository. Use `--change <name>` for a named change and `--all` when the user asks to list changes or the default target is ambiguous.

Run `sdd-status --project <root>`. Include the review paths, revision, changed sections, stage, approvals and next step. Report the proposed execution waves during review, or the current wave and its pending IDs during implementation. Use the files at those paths when presenting a draft for approval.

Also report the gaps: what is missing, what was not checked, and which items are unverified.

- Report only what the command printed in this turn. Never describe work state with "should", "probably" or "seems to", and never relay a delegated agent's success without checking the diff.
- Point to the next step as guidance only. Never act on it.

Stop after reporting. Never advance, implement or approve on a status request.
