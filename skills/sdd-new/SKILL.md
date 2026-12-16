---
name: sdd-new
metadata:
  version: "0.3.0"
description: Start a personal SDD feature when the user requests sdd-new. Create only the requirements draft.
---

Confirm the intended repository root. Check sdd-status --project <root> for an existing request before creating a draft. Treat update and uninstall feature requests as planning, never as commands to maintain the installed CLI.
For a new request, run sdd-new <slug> --project <root> once, deriving a short lowercase slug if needed. Read the existing domain spec and the generated requirements.md. State the goal, exclusions and observable examples. Use ADDED for new IDs, MODIFIED with the entire replacement rule, or REMOVED with a Reason: line. Keep existing IDs stable.
Edit only the current draft. Run sdd-status and show the file, assumptions and acceptance conditions. Stop for review. A revision request updates this draft only. Never approve it yourself.
