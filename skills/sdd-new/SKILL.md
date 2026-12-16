---
name: sdd-new
metadata:
  version: "0.4.0"
description: Start a personal SDD feature when the user requests sdd-new. Create only the requirements draft.
---

Confirm the intended project root. Run `sdd-status --project <root>` to check for an existing request before creating a draft. Treat update and uninstall feature requests as planning only.
For a new request, run `sdd-new <slug> --project <root>` once, deriving a short lowercase slug if needed. Use the draft path returned by the CLI at `<root>/sdd/changes/<slug>/requirements.md`. If a command is unavailable, fails, or reports a draft outside `<root>/sdd/changes/`, report the blocker and stop. The CLI creates the draft and its review state together.
Read the existing domain spec and edit only the generated draft. State the goal, exclusions and observable examples. Use ADDED for new IDs, MODIFIED with the entire replacement rule, or REMOVED with a Reason: line. Keep existing IDs stable.
Run `sdd-status --project <root>` and show the file, assumptions and acceptance conditions. Stop for review. A revision request updates this draft only. Never approve it yourself. Once the user confirms it, `sdd-continue` generates design.md and task.md together, and `sdd-apply` validates and approves both.
