# Change impact

## 1. Overview
Change: {{change}}
Branch: {{branch}}
Baseline: {{base}}
Snapshot: {{snapshot}}
Services: {{affected services}}
Summary: {{what changed and why}}

## 2. File inventory
| Module | File or class | Type | Change | Backward compatible |
| --- | --- | --- | --- | --- |
{{files}}

## 3. Impact analysis
For each changed contract, identify every consumer, evidence and coordinated upgrade. Use one row per consumer and contract. For unchanged surfaces, state why.

| Surface | Changed | Contract or reason | Consumer | Evidence | Coordinated change |
| --- | --- | --- | --- | --- | --- |
| API contract | {{yes/no}} | {{details}} | {{consumer}} | {{source}} | {{action}} |
| Table schema | {{yes/no}} | {{details}} | {{consumer}} | {{source}} | {{action}} |
| Message format | {{yes/no}} | {{details}} | {{consumer}} | {{source}} | {{action}} |
| Configuration | {{yes/no}} | {{details}} | {{consumer}} | {{source}} | {{action}} |

### Callers
{{HTTP, RPC and MQ consumers, user entry points, required changes}}
### Dependencies
{{DB tables, cache keys, external APIs, topics and structural changes}}
### Data
{{Fields, indexes, backfill and data quality risks}}
### Configuration and deployment
{{Keys, flags, canary parameters and rollout order}}
### Non-functional impact
{{QPS, capacity, slow queries, logging, monitoring, permissions and security boundaries}}

## 4. Compatibility and rollback
{{Old clients, dual writes, transition period, rollback order and data repair}}

## 5. Regression scope
{{Cases with inputs and expected results, integration partners, load and fixture needs}}

## 6. Risk and rollout
Risk: {{High, Medium or Low}}
Rollout: {{stages and hold conditions}}
Fallback: {{mitigation and rollback trigger}}
Metrics: {{indicators and thresholds}}
