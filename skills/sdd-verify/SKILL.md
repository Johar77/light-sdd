---
name: sdd-verify
metadata:
  version: "0.5.3"
description: Review personal SDD implementation against the approved spec and inspect the actual diff when the user asks for sdd-verify.
---

Verification is a gate, not advice: `sdd-sync` refuses to run unless the recorded verification still matches the current diff, the documents and the project check script. Never implement tasks, merge or archive during verification. See [review guidance](references/review.md) for the gate function, finding checks and output shape.

## Fix the scope and the baseline

Read sdd-status, the approved documents, the current domain spec and the actual changes from the recorded baseline, including untracked files.

Carry `--change <name>` through status and verification when the user specified a target.

- Use the baseline sdd-status shows as the authoritative comparison base. Confirm that commit instead of assuming main.
- Read the same scope the CLI prints: `git diff --no-renames <baseline> -- . ':(exclude)sdd/.local' ':(exclude)sdd/changes' ':(exclude)sdd/archive' ':(exclude)sdd/impact.md'`, plus `git ls-files --others --exclude-standard` with the same exclusions for untracked files.
- Never conclude "no changes" from a branch name or from one empty diff.

## Restate the contract before reading the code

Independently restate the business goal, the in-scope acceptance conditions, the expected behavior and the invariants from the approved documents. Keep confirmed requirements, design tradeoffs and assumptions apart.

- Do not infer that a requirement is satisfied because the code or a test expects it.
- If the requirements and the design conflict, list the impact and the open questions instead of lowering the acceptance bar.

## Review

Review every affected rule and preserved behavior against code and assertions. Rerun the relevant tests. Do not infer success from checked boxes or from the task list alone.

Use the recorded baseline and the same review scope for both correctness and security.

### Correctness

- Review the diff for incorrect behavior, missing cases, data loss, compatibility, error handling and maintainability. Check applicable project instructions and cite the specific rule when reporting a violation.
- Construct counterexamples: boundary values, exceptions, concurrency and state races, retries and idempotency, partial failure and recovery.
- Follow affected callers, configuration, migrations and older clients where their behavior may change. Check performance at scale where relevant. Use the baseline and, when helpful, Git history to determine whether the diff introduced or amplified an issue.

### Security

- Identify whether the diff changes a security-sensitive path or control. Review affected trust boundaries, including input handling, authentication, authorization and tenant isolation, secrets and sensitive data, and security-relevant configuration or dependencies.
- Trace each candidate from the relevant entry point to the affected operation or data. Check the actual guards, defaults and deployment assumptions. Identify the security property at risk and the impact if the control fails.
- Summarize the security paths reviewed under `Code review`. If no security-sensitive path changed, record what you inspected to reach that conclusion.

## Findings

Record each finding with severity, file and real line, trigger condition, mechanism, impact, attribution, evidence status, whether it blocks, the minimal fix and how to re-verify.

- Recheck each candidate against its callers, existing guards, tests and applicable project rules. Report a confirmed finding when the evidence supports the trigger, mechanism and impact. Record unresolved checks with their missing evidence and effect on readiness.
- Severity: P0 blocking, P1 important, P2 suggestion. Base severity on impact and record confidence through the evidence status.
- Attribution: new, amplified, historical or unknown. A historical issue blocks only when it affects this delivery.
- No vague suggestions such as "consider reviewing".

## Evidence discipline

- Record exact commands or manual procedures once under Command, including the working directory, target version and exit code. Record the actual observation in the relevant result field and refer to the check by name or a short identifier.
- Keep static inference, actual execution and unverified items apart.
- Never score a skipped or partially verified check as passing. If an applicable check was skipped, do not claim readiness.
- For a REMOVED rule, read the baseline rule from the domain spec first. Never search by name alone, never report a removed rule as "not found", and never count an unsearched removal as passing.
- Never modify the reviewed source or tests to make the review pass. Put temporary probes in an isolated location. If the host refuses to run a verification, record the limitation instead of bypassing it.

## Verdict

Write Coverage, Code review and Verdict under Evidence in `task.md`, or in `bugfix.md` for a quick fix.

- Each of the seven Evidence fields appears exactly once with a real value. `N/A`, `none`, `unknown`, `待确认`, `-` and `{{...}}` count as unfinished.
- Keep Verdict first in the default template, with a blank line between fields. Write a brief summary on the Coverage and Code review field lines. Use bullets below for individual rule results, findings and remaining risks when they need detail.
- `Verdict:` must be exactly `PASS` or `BLOCKED`. The CLI accepts nothing else, and `sdd-sync` refuses a change whose Verdict is not `PASS`.
- Use BLOCKED for unresolved blockers, unverified requirements or failing tests. Use PASS only after all gates hold.
- State one conclusion in your message to the user, not in the field: recommend merge, conditional, re-review after changes, or insufficient evidence.

Run sdd-verify and relay its actual result. The command clears the recorded verification before it checks, so a failed run leaves the change unverified and needing another run. A changed diff needs a fresh review. Never silently fix findings, merge or archive.
