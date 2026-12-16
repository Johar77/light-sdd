# Merge semantics and conflicts for sdd-sync

`sdd-sync` performs the merge and the archive. This file explains what it does, so you can predict the result, explain it and recognize a conflict instead of working around it.

## Delta semantics

- **ADDED**: a new rule block. The command rejects it when the ID already exists in the main spec.
- **MODIFIED**: the whole replacement rule, body plus every scenario that survives the change. The command rejects it when the ID is missing.
- **REMOVED**: the whole block is deleted from the main spec.
- A capability that does not exist in the main spec accepts ADDED only. Never invent a missing requirement to satisfy a MODIFIED.

## What the merged spec looks like

- Rules the delta does not mention stay, in the main spec's existing order.
- The delta headers never appear in the main spec; only rule blocks do.
- The main spec's existing title and purpose stay as they are.
- A change with no delta rules leaves the spec untouched, so the merged spec never contains an empty requirements section.

## Conflicts

The command stops without archiving when:

- the main spec changed after the change was created, so a touched rule no longer matches the recorded snapshot
- an ADDED ID already exists, or a MODIFIED or REMOVED ID does not
- the impact report is missing, stale or incomplete
- the verification stamp no longer matches the diff, the documents or `sdd/check.mjs`
- `sdd/check.mjs` exits non-zero, or files change while it runs

Report the exact message and stop. Never edit `sdd/specs/` by hand, never copy a delta file into a spec, and never rerun the command hoping for a different result. Revising an approved draft revokes its approvals and the verification, so it needs `sdd-apply` and `sdd-verify` again.

## After a successful run

- Read the archive path the command prints and the merged spec.
- Report which rules were added, replaced or removed, and anything the delta did not cover.
- Preserve user annotations and still-valid findings. Close a resolved item only with the evidence that resolved it.
- If something is unclear, ask. Never commit or publish.
