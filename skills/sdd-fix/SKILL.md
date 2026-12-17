---
name: sdd-fix
metadata:
  version: "0.5.3"
description: Start a personal SDD defect when the user requests sdd-fix. Investigate the root cause and write bugfix.md, design.md and task.md in one pass.
---

Confirm the intended project root and run `sdd-fix <slug> --project <root>` once. The CLI creates bugfix.md, design.md and task.md with their review state. Use the paths it returns under `<root>/sdd/changes/<slug>/`. If the command is unavailable, fails, or returns a different path, report the blocker and stop.

For an explicitly requested quick fix, pass `--quick`. Write just `bugfix.md`, including root cause validation, the minimal fix, Tasks and Evidence. Keep it to a local Low-risk fix with no spec delta or API, table, message or configuration contract changes. If the scope expands, present the reason and use `sdd-continue --standard --change <name>` when the user requests the standard workflow. The tasks and evidence move to `task.md`; complete the generated design before re-review.

## Iron law

No fixes without root cause investigation first. If you have not completed phase 1, you cannot propose a fix. Symptom fixes are failure.

Investigate before proposing any fix. `references/debugging.md` carries the full checklists, the red flags and the three-strike rule.

1. **Root cause.** Read the whole error, including the complete stack trace with its line numbers, file paths and error codes. Reproduce through the existing entry point with a minimal case; if it is not reproducible, gather more data instead of guessing. Check recent changes: the Git diff, recent commits, new dependencies, configuration and environment. On multi-component paths, record what enters and leaves each boundary and verify that environment and configuration propagate, then run once to see where it breaks. Trace a bad value back to where it originates and fix at the source, not where the error appears.
2. **Pattern.** Find a working path with the same inputs and read it completely, not a skim. List every difference, however small, and do not assume that one cannot matter. Check the settings, the configuration, the environment and the assumptions it makes.
3. **Hypothesis.** State one falsifiable cause as "I think X is the root cause because Y" and write it down. Test it with the smallest possible change, one variable at a time, and record the observation. A failed hypothesis needs a new one, not another fix on top. If you do not understand something, say so.
4. **Fix plan.** Repair the root cause, not the symptom. A failing test must exist before the fix. One change at a time, no "while I'm here" improvements and no bundled refactoring. After three failed fixes, stop and question the architecture with the user instead of attempting a fourth.

If no root cause can be found, document what you investigated and propose handling plus monitoring, but treat "no root cause" as incomplete investigation until the evidence says otherwise.

## Write the three drafts

For a standard fix, write all three drafts in this turn:

- **bugfix.md**: reproduction, actual, expected and preserved behavior, related rules, and the investigation evidence (control, evidence, recent changes, hypothesis). If reproduction is unreliable, record the conditions you tried and the missing evidence.
- **design.md**: the confirmed cause under Root Cause Validation, then the smallest fix and its unit testing strategy.
- **task.md**: each behavior mapped to a failing test, the minimal change and the regression run. Leave the Evidence fields empty; execution fills them.
  Follow [execution waves](../sdd-continue/references/planning.md#execution-waves) for standard fixes. Keep each cause, fix and regression together. Show the proposed batches at review. A one-page quick fix uses the serial checklist by default.

Add a delta to bugfix.md only for an intentional rule change.

## Draft validity

`sdd-apply` checks the applicable drafts:

- **bugfix.md** keeps its `# ` title, the `Domain:` line and a `Related rules:` line holding rule IDs or `None`. Its four sections are Reproduction and Actual Behavior, Expected Behavior, Preserved Behavior and Investigation Evidence.
- **design.md** keeps all seven sections: Root Cause Validation, Architecture, Data Flow, Interfaces, Data Models, Error Handling and Unit Testing Strategy.
- **task.md** follows the Implementation Plan template. Group numbered tasks under Tasks and include requirement references. Place Task Dependency Graph immediately after Notes, followed by the seven Evidence fields. Fill the wave array with actual task IDs, including any checkpoint.
- No `{{...}}` placeholders, and no `TBD`, `unknown`, `none`, `n/a`, `-` or `待确认` as a value: the CLI reads them as unfinished.

## Present and stop

Run `sdd-status --project <root> --change <name>`, present the drafts, the evidence and the unresolved questions, then stop.

- A revision request updates only the requested draft.
- After the user reviews the displayed drafts, the next step is `sdd-apply`. To regenerate missing fix drafts, use `sdd-continue`.
- Never approve, apply or implement from this skill.
