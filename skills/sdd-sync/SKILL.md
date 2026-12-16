---
name: sdd-sync
metadata:
  version: "0.3.0"
description: Synchronize approved personal SDD rules and archive a verified change on an explicit sdd-sync request.
---

Check sdd-status for the intended change and successful verification. If stale or missing, stop for sdd-verify. Load ../sdd-impact/SKILL.md and run its complete analysis by default. Reuse a current report after checking its evidence. Do not skip consumer tracing. Stop for unresolved risks, missing consumers or an incomplete report.
Run sdd-sync once for the authorized change. It rechecks verification and impact against the current diff before merging rules and archiving. Report conflicts without overwriting user edits. Show the archive path and rule changes. Never commit or publish automatically.
