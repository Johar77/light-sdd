# Implementation Plan: {{Change title}}

## Overview

{{Describe the behavior to deliver, the components involved and how they fit together.}}

## Tasks

- [ ] 1. {{Shared contract or prerequisite}}
  - [ ] 1.1 {{Define the shared behavior used by the following tasks}}
    - Write a failing test in `{{test file}}` for {{expected behavior}}.
    - Implement {{contract}} in `{{shared file}}` and rerun the test.
    - _Requirements: {{Rule ID}}_

- [ ] 2. {{Implement the dependent components}}
  - [ ] 2.1 {{First independently testable behavior}}
    - Reproduce {{failure}} in `{{first test file}}`.
    - Update `{{first implementation file}}` and verify {{expected result}}.
    - _Requirements: {{Rule IDs}}_

  - [ ] 2.2 {{Second independently testable behavior}}
    - Cover {{edge case}} in `{{second test file}}` with a failing assertion.
    - Update `{{second implementation file}}` and verify {{expected result}}.
    - _Requirements: {{Rule IDs}}_

- [ ] 3. Final checkpoint
  - [ ] 3.1 {{Verify the integrated behavior and preserved behavior}}
    - Run {{integration and regression checks}} and confirm {{expected results}}.
    - _Requirements: {{Rule IDs}}_

## Notes

- {{Explain the ordering constraints and which tasks can run independently.}}
- {{Identify shared resources and the regression risks to review.}}

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["3.1"] }
  ]
}
```

## Evidence

Verdict: {{PASS or BLOCKED}}

Red: {{brief result with the failing assertion, actual and expected values}}

Green: {{brief result of rerunning the same test after the change}}

Regression: {{summary of preservation checks and results}}

Coverage: {{summary of rule coverage, with implementation, tests and results in bullets as needed}}

Code review: {{summary of findings, with reviewed scope, severity, resolutions and residual risks in bullets as needed}}

Command: {{exact command or manual procedure, or a short summary with each command listed below}}
