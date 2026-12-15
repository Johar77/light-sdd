# Change impact

## 1. Overview
Change: refund-filter
Branch: refund-filter
Baseline: e41102cea0c6f4893ad64410929c0da4296b56d3
Snapshot: 17bbc149a8a3d24f51b262bc2292bf3d945f3eb8280de41ae5c660283e2435be
Services: Refund list fixture
Summary: Filter by status and reset the page only when status changes

## 2. File inventory
| Module | File or class | Type | Change | Backward compatible |
| --- | --- | --- | --- | --- |
| src | src/refund-list.mjs | Modified | Filter by status and reset the page only when status changes | yes |
| test | test/refund-list.test.mjs | Added | Assert page and returned IDs | yes |

## 3. Impact analysis
For each changed contract, identify every consumer, evidence and coordinated upgrade. Use one row per consumer and contract. For unchanged surfaces, state why.

| Surface | Changed | Contract or reason | Consumer | Evidence | Coordinated change |
| --- | --- | --- | --- | --- | --- |
| API contract | no | Existing query shape | N/A | test/fixture.mjs fetchList | N/A |
| Table schema | no | In-memory array | N/A | test/fixture.mjs refunds | N/A |
| Message format | no | No messaging | N/A | src/refund-list.mjs | N/A |
| Configuration | no | No flags | N/A | src/refund-list.mjs | N/A |

### Callers
The standard status selector and pagination both call updateList.
No HTTP, RPC or MQ clients in this local fixture. No coordinated upgrade.
### Dependencies
fetchList reads the supplied query. No external API, cache, database or topic.
### Data
No persisted data, indexes or backfill. Input objects must remain unchanged.
### Configuration and deployment
No flags or phased dependencies. Ship the function with its caller.
### Non-functional impact
One query per action. No SQL, new telemetry or permission changes.

## 4. Compatibility and rollback
Keep the same function signature. Revert the changed module if pagination breaks. No dual writes or data repair.

## 5. Regression scope
Run the fixture tests. Switch pending page 4 to approved and expect R5 on page 1. Advance pending page 1 to page 2 and expect R2. No external integration or load test needed for the in-memory fixture.

## 6. Risk and rollout
Risk: Low
Rollout: Run both regression cases before release.
Fallback: Revert if a status switch keeps page 4 or ordinary paging resets.
Metrics: Zero incorrect page requests in the fixture tests.
