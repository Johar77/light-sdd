---
name: sdd-new
metadata:
  version: "0.5.3"
description: Start a personal SDD feature when the user requests sdd-new. Clarify the request with the user first, then create only the requirements draft.
---

Confirm the intended project root. Run `sdd-status --project <root>` to check for an existing request before creating a draft. If a change with the intended slug already exists, continue that change instead of creating a new one. Never pass `--update` or `--uninstall` to `sdd-new`; those belong to `sdd update` and `sdd uninstall`.

## Clarify before creating anything

Load `../sdd-explore/SKILL.md` and run its clarification with the user. The request for `sdd-new` already authorizes creating the requirements draft, so do not ask for permission to create it — ask only for what you still need to understand.

- Ask before creating anything when the request contains ambiguity that would materially affect scope, externally observable behavior, compatibility or acceptance criteria.
- For minor details, make a reasonable assumption and record it in the draft instead of asking.
- Read the existing domain spec and the code, tests and configuration the request touches before you ask, so you never ask the user to repeat facts you can verify.
- If the request turns out to be several independent projects, say so and agree on an order before creating a draft.
- Stop asking once the material ambiguity is resolved. The draft is where the remaining assumptions are recorded for review.

## Create the draft

Run `sdd-new <slug> --project <root>` once, deriving a short lowercase slug from the description if needed. Use the draft path returned by the CLI at `<root>/sdd/changes/<slug>/requirements.md`. If a command is unavailable, fails, or reports a draft outside `<root>/sdd/changes/`, report the blocker and stop. The CLI creates the draft and its review state together; never scaffold the directory by hand.

## Write the draft

Read the existing domain spec and edit only the generated draft.

- State the goal, the exclusions and the observable examples.
- Use ADDED for new IDs, MODIFIED with the entire replacement rule, or REMOVED with a Reason: line. Keep existing IDs stable.
- Keep three things apart in the draft: confirmed requirements, code facts, and your assumptions. Give each assumption its reason so the user can reject it.
- Do not lower an acceptance condition because the current implementation behaves differently. If the request conflicts with an existing rule, surface the conflict instead of silently deciding which one is right.
- Record every unresolved question that still affects scope, observable behavior, compatibility or acceptance. A temporary exception needs its scope and its exit condition.

## Draft validity

`sdd-continue` and `sdd-apply` reject a draft that fails these checks, so write them right the first time:

- Keep the `# ` title and the `Domain:` line. The domain is a lowercase slug of letters, digits and hyphens, and it names the spec directory `sdd/specs/<domain>/spec.md`.
- A feature needs at least one rule. A rule header is `### <ID> <name>`, where the ID starts with a letter and uses only letters, digits, underscores and hyphens. IDs are unique inside the draft and stable across changes.
- Delta sections are `## ADDED`, `## MODIFIED` and `## REMOVED`, each with at least one rule, and nothing follows them: any other `## ` heading after the first delta section is rejected. Put the prose before the deltas.
- A `MODIFIED` rule carries the whole replacement rule, not a diff. A `REMOVED` rule needs a `Reason:` line.
- No `{{...}}` placeholders, and no `TBD`, `unknown`, `none`, `n/a`, `-` or `待确认` as a value: the CLI reads them as unfinished.

## Present and stop

Run `sdd-status --project <root>` and show the file, the assumptions, the acceptance conditions and the open questions. Stop for review.

- A revision request updates this draft only.
- Never approve it yourself. Approval covers what the user was shown, and answering questions is not approval.
- Once the user confirms it, `sdd-continue` generates design.md and task.md together, and `sdd-apply` validates and approves both.
