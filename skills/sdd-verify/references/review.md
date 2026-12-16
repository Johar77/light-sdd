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

## Review output shape

- Overall conclusion: recommend merge, conditional, re-review after changes, or insufficient evidence.
- Scope and evidence: baseline, commands, exit codes, what was actually observed.
- Key findings by severity, each with file and line, trigger, mechanism, impact, attribution, evidence status, blocking or not, minimal fix and re-verification.
- Items still to be verified, listed separately from confirmed defects.
- Residual risks.
