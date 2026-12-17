# Evidence and review discipline for sdd-verify

## Iron law

No completion claims without fresh verification evidence. If you have not run the verification command in this message, you cannot claim it passes.

## Gate function

1. **Identify** the command that proves the claim.
2. **Run** the full command, fresh and complete.
3. **Read** the full output, the exit code and the failure count.
4. **Verify** that the output supports the claim. If not, state the actual status with evidence.
5. **Only then** state the claim, with the evidence.

Skipping any step is not verifying.

## What each claim requires

| Claim | Requires | Not sufficient |
| --- | --- | --- |
| Tests pass | Test command output with 0 failures | A previous run, "should pass" |
| Build succeeds | Exit code 0 | Linter passing, logs look good |
| Bug fixed | The original symptom test passes | Code changed, assumed fixed |
| Regression test works | Red-green cycle verified | Test passes once |
| Agent completed | The VCS diff shows the changes | The agent reports "success" |
| Requirements met | A line-by-line checklist | Tests passing |

## Regression verification pattern

Write the test, run it and see it pass, revert the fix, run it again and see it fail, restore the fix, run it once more and see it pass.

## Red flags

Each of these means stop and verify:

- "should", "probably", "seems to"
- expressing satisfaction before verification
- trusting an agent's success report
- relying on partial verification
- any wording that implies success without having run the command

Violating the letter of these rules is violating the spirit of them.

## Recheck candidate findings

- **Correctness.** Start from the expected behavior and the relevant changed line. Check the caller and assertions that cover the scenario. Compare against the recorded baseline to establish what the change did to that behavior. For a project rule violation, cite the applicable instruction and explain the concrete deviation.
- **Security.** Identify the caller or role, protected operation or data, and relevant trust boundary. Follow the affected path and inspect existing controls, including validation, permission checks and configuration defaults. Record the affected security property, the conditions under which it fails and the consequence. Base findings on source evidence and existing defensive checks. Refer to secrets by name or location and redact their values.
- **Evidence.** Remove duplicates and candidates disproved by the code or project context. Keep material uncertainties in the unverified items, with the missing check and its effect on readiness. A static trace can support a confirmed finding when it establishes the full path. Label evidence as executed only when the cited check ran.

## Review output shape

- Overall conclusion: recommend merge, conditional, re-review after changes, or insufficient evidence.
- Scope and evidence: baseline, commands, exit codes, what was actually observed.
- Key findings by severity, each with file and line, trigger, mechanism, impact, attribution, evidence status, blocking or not, minimal fix and re-verification.
- Items still to be verified, listed separately from confirmed defects.
- Residual risks.

## Sources

- [Claude Code local code review](https://code.claude.com/docs/en/code-review-local) and the [official Code Review plugin](https://github.com/anthropics/claude-plugins-official/blob/main/plugins/code-review/README.md) informed the diff-focused correctness review, use of project instructions and history, and rechecking of candidates.
- [Claude Code `/security-review`](https://code.claude.com/docs/en/commands#before-you-ship) and the [official security review workflow](https://github.com/anthropics/claude-code-security-review#how-it-works) informed the change-scoped security review and false-positive checks.
