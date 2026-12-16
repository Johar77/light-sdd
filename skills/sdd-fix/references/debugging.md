# Systematic debugging for sdd-fix

Use this while investigating a defect. The rule that governs everything below: no fixes without root cause investigation first.

## Phase 1: root cause investigation

Read the error completely.

- Stack traces in full, with line numbers, file paths and error codes.
- The exact message, not a paraphrase of it.

Reproduce before you theorize.

- Use the existing entry point with a minimal case.
- If it is not reproducible, gather more data. Do not guess.
- Record frequency and the conditions you tried when reproduction is unreliable.

Check what changed recently.

- `git diff` and recent commits on the affected path.
- New dependencies, configuration changes, environment differences.

Instrument multi-component paths. For each component boundary:

- log what data enters the component
- log what data exits the component
- verify that environment and configuration propagate
- check state at each layer

Run once to gather evidence showing where it breaks, then analyze that evidence to identify the failing component.

Trace backwards. Where does the bad value originate? What called this with the bad value? Keep tracing up until you find the source. Never fix just where the error appears.

## Phase 2: pattern analysis

- Find a working path that takes the same inputs.
- Read the reference implementation completely. Do not skim.
- List every difference, however small.
- Do not assume "that can't matter".
- Check settings, configuration, environment and the assumptions the working path makes.

## Phase 3: hypothesis and testing

- State it clearly: "I think X is the root cause because Y". Write it down.
- Make the smallest possible change to test the hypothesis.
- One variable at a time.
- Record the observation, including counterexamples.
- A failed hypothesis needs a new hypothesis. Do not add more fixes on top.
- If you do not understand something, say "I don't understand X" instead of guessing.

## Phase 4: fix plan

- A failing test must exist before the fix.
- One change at a time.
- No "while I'm here" improvements.
- No bundled refactoring.

Three-strike rule:

- Fewer than three failed fixes: return to phase 1 and re-analyze with the new information.
- Three or more: stop and question the architecture. Each fix revealing new shared state or coupling in a different place is a wrong architecture, not a failed hypothesis. Discuss with the user before attempting more fixes.

## Red flags

Each of these means stop and return to phase 1:

- "Quick fix for now, investigate later"
- "Just try changing X and see if it works"
- "It's probably X, let me fix that"
- "One more fix attempt" when two or more have already failed
- "Skip the test, I'll manually verify"
- Proposing a solution before tracing the data flow

The user's signals count too: "stop guessing", "is that not happening?", or a request to think harder all mean an assumption went unverified.

## When no root cause can be found

1. Document what you investigated.
2. Propose appropriate handling: retry, timeout, a clear error message.
3. Propose monitoring or logging for the condition.

Most "no root cause" cases are incomplete investigation. Say which evidence is still missing.
