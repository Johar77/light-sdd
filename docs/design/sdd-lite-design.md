
# 个人轻量 SDD 工具设计文档

> 本页保留早期设计和示例。当前工作流是 0.4.0：功能确认需求后一次生成设计与任务，修复一次生成三份，`sdd-apply` 校验完整性并登记审批后授权开工。安装和命令用法见 [项目 README](../../README.md)。文中的逐步演练、命令输出和 Skill 全文是 0.3.0 及更早版本的快照。
>
> 用 Markdown 写规格，把变更合回当前规则。通过 CLI 和八个 Skill 接入 Claude Code、Codex 或 Qoder，用系统化调试和测试驱动开发验证行为。

**目录**

- [设计概览](#设计概览)
- [每一步由谁执行](#每一步由谁执行)
- [实现与源码](#实现手册--7-个命令8-个-skill5-份英文模板)
- [8 个 Skill 全文](#8-个英文-skill-全文)
- [命令](#日常命令)
- [验证与审查](#实现后--sdd-verify-验证规格与代码审查)
- [影响分析](#影响分析--sdd-impact)
- [生成与人工审阅](#一次生成审阅后统一开工)
- [五种文档模板](#五种-markdown-模板与参考来源)
- [操作演练](#两次变更逐步操作)
- [Feature 示例](#示例一--feature新增退款状态筛选)
- [Bug Fix 示例](#示例二--bug-fix窄屏快捷筛选后列表为空)
- [产物样例](#两次归档的完整-markdown-产物)
- [规格合并](#增量如何合并回当前规格)
- [扩展机制](#怎样扩展而不增加日常命令)
- [首版验收](#首版实现顺序与验收)


## 设计概览

这是一款面向个人、单仓库的 SDD 工具。平时读写 Markdown，用现有编码助手完成实现和测试。CLI 管理阶段和版本，核对验证记录与 Git 差异，再合并规格和归档。

> **规格用 Markdown，和代码一起提交**
>
> `spec.md` 记录系统当前承诺的行为。Feature 从 `requirements.md` 起步，人工确认后一次生成 `design.md` 和 `task.md`；Bug Fix 一次生成 `bugfix.md`、`design.md` 和 `task.md`。两种路径都在 `sdd-apply` 校验通过后开始实现。

<!-- -->

> **编码与验证继续使用现有工具**
>
> Claude Code、Codex、Qoder 按这三份文档工作。需要比较技术方案时启用 Plan，目标清楚且要多轮推进时用 Goal。测试直接走项目已有入口。


### 日常命令

终端创建时需带变更名称，对话中可让助手提炼名称，查看、推进和同步默认处理当前变更。功能审阅完需求输入一次 `sdd-continue`，同时完成确认并生成其余稿件。

| 命令 | 作用 | 使用时机 |
| --- | --- | --- |
| `sdd-new` | 创建 Feature，只生成 `requirements.md` 草稿，设为当前变更并进入需求审阅。 | `sdd-new refund-filter` |
| `sdd-fix` | 创建 Bug Fix，一次生成 `bugfix.md`、`design.md` 和 `task.md` 草稿。 | `sdd-fix refund-page-reset` |
| `sdd-status` | 显示当前阶段、待审阅文件、已有确认与下一步。实现中再显示剩余任务。 | 随时输入 `sdd-status` 查看进度，无需参数。 |
| `sdd-continue` | 由人确认已展示的需求首稿，记录确认版本，一次生成 `design.md` 和 `task.md`。修复没有待确认稿，只补齐缺失稿件并展示。 | 读完并同意需求首稿后运行。 |
| `sdd-apply` | 校验三份文档完整性，一并登记审批并授权开工。 | 设计与任务没有问题时运行。实现中断后再次运行可继续。 |
| [`sdd-verify`](#实现后--sdd-verify-验证规格与代码审查) | 逐条比对规格与实现，执行代码审查和项目检查，将结论写入 task.md。 | 完成 TDD 后。代码或证据变化后重新验证。 |
| [`sdd-impact`](#影响分析--sdd-impact) | 按 Git 差异生成或复核 impact.md，追踪四类契约的消费方。 | 独立运行，或由同步自动触发。 |
| `sdd-sync` | 核对验证版本，自动检查影响报告，合并增量规格并归档。 | 验证通过后明确调用。报告未填完整时保留工作区。 |

> 当前变更与审阅版本保存在 Git 忽略的本地状态中。`sdd-status` 仅查询当前变更，不切换会话或变更，不代替人工确认。


### 一次生成，审阅后统一开工

Kiro 标准需求优先流程先确认需求，再生成设计，接着产出任务供审阅。Bugfix Spec 同样分成问题分析、设计、任务三个阶段。Quick Spec 会连续生成三份产物，省去阶段间审批。个人版现在只在需求处保留一次人工确认：功能确认需求后一次生成设计与任务，修复直接一次生成三份，审批统一交给 `sdd-apply`。 [Kiro Requirements-First](https://kiro.dev/docs/specs/feature-specs/requirements-first/) · [Kiro Bugfix Specs](https://kiro.dev/docs/specs/bugfix-specs/) · [Kiro Quick Spec](https://kiro.dev/docs/specs/quick-spec/)

| 当前生成 | 人要检查什么 | 下一步 |
| --- | --- | --- |
| `requirements.md` | 范围、业务规则、验收条件。 | `sdd-continue` 确认需求，一次生成 `design.md` 和 `task.md`。 |
| `design.md` 与 `task.md`（功能） | 技术取舍、涉及的模块、兼容边界和验证策略；任务是否覆盖验收条件，先跑哪个失败用例、用什么回归检查收尾。 | 有问题继续修改后重新 `sdd-status`；没有问题运行 `sdd-apply`。 |
| `bugfix.md`、`design.md` 与 `task.md`（修复） | 复现条件、实际与预期、保留行为及调查证据；根因依据与修复范围；任务与回归范围。 | 同上，`sdd-apply` 校验三份后开工。 |

> **确认由人发起**　功能需求审阅后输入 `sdd-continue`，或在宿主对话里直接说「确认并继续」；两者等效。设计与任务、修复的三份稿件由 `sdd-apply` 在校验通过后一并登记审批。审阅期间可读代码、比较方案、用现有入口复现 Bug，正式测试和实现从开工后开始。

> **apply 校验完整性**　缺文档、缺标题、残留模板占位符、缺章节或空正文、任务没有复选框、规则 ID 重复都拒绝开工。章节正文、任务条目和规则正文不能是 `TBD`、`unknown`、`待确认` 等未完成值。问题一次列全，任一不通过则不登记任何审批。`Evidence` 正文在开工前不要求填写。

> **确认绑定刚展示的版本**　需求首稿自上次展示后被修改时，`sdd-continue` 只展示并提示重审。改动任一稿件会撤销对应审批及开工授权；任务勾选和验证记录可以随执行更新。`sdd-status` 显示等待项，`sdd-sync` 核对确认后才归档。

> **失败后可以接续**　稿件生成失败时保留已有审批和待生成状态，再次运行 `sdd-continue` 只补建缺失稿件。实现中用 `sdd-status` 查进度；测试通过后先运行 `sdd-verify`，再由开发者调用 `sdd-sync`。

> 典型交互是 `sdd-new refund-filter` → 审需求，`sdd-continue` → 审设计与任务，`sdd-apply` → TDD → `sdd-verify` → `sdd-sync`（自动执行 `sdd-impact`）。修复是 `sdd-fix refund-page-reset` → 审三份，`sdd-apply` → TDD → `sdd-verify` → `sdd-sync`。


### 五种 Markdown 模板与参考来源

每次变更有三份规划文档，交付前补充一份 [impact.md](#影响分析--sdd-impact)。Feature 选 [requirements.md](#01a--feature--requirementsmd-模板)，Bug Fix 选 [bugfix.md](#01b--bug-fix--bugfixmd-模板)。Feature 在需求确认后一次写 [design.md](#02--两条流程共用--designmd-模板) 和 [task.md](#03--两条流程共用--taskmd-模板)；Bug Fix 一次写三份。

所有 Skill 和 Markdown 模板统一使用英文。示例业务正文可用中文，CLI 也兼容旧版中文标题。点击模板文件名可打开 Markdown 原件。把 `{{…}}` 换成项目内容，删去不适用的可选项。每份模板右侧说明哪些内容需要人工确认。版本和审批记录由 `sdd/.local/` 管理，正文无需额外填写状态。


#### 01A · Feature · [requirements.md](../../templates/requirements.md) 模板

```markdown
# {{Feature title}}

Domain: {{domain}}

{{Who needs what, why, and what is out of scope?}}

## ADDED

### {{Rule ID}} {{Rule name}}
When {{condition}}, the system shall {{observable behavior}}.
- Acceptance: Given {{data}}, when {{action}}, expect {{result}}.
- Preserve: {{existing rule ID and behavior, if applicable}}.
```

**要交付什么行为？**

- **必填**　目标、能力域、至少一组增量。用 `Domain: refund-list` 定位存量文件。每条新增或修改的规则都有固定 ID、名称、行为和可验证的例子。已有行为可用 ID 引用。
- **如何改存量**　新增用 `## ADDED`。修改时换成 `## MODIFIED` 并写完整新规则。删除时用 `## REMOVED`，在原 ID 和标题下写 `Reason: …`。可混用不同操作，同一个 ID 只出现一次。[查看合并规则](#增量如何合并回当前规格)
- **参考**　[Kiro 需求优先流程](https://kiro.dev/docs/specs/feature-specs/requirements-first/)的用户目标和 EARS 条件句，结合 [OpenSpec 增量模板](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/schemas/spec-driven/templates/spec.md)。这里把目标和增量写在同一份文件里，只有增量段参与同步。

[查看填好的退款筛选需求 →](#feature--需求--requirementsmd)


#### 01B · Bug Fix · [bugfix.md](../../templates/bugfix.md) 模板

```markdown
# {{Defect summary}}

Domain: {{domain}}
Related rules: {{rule IDs or None}}

## Reproduction and Actual Behavior
- Environment and preconditions: {{version, entry point, data}}
- Steps: {{minimal reproducer}}
- Actual: {{observed result and frequency}}

## Expected Behavior
Under the same conditions, {{observable result}}.

## Preserved Behavior
When {{unaffected scenario}}, the system shall still {{result}}.

## Investigation Evidence
- Control: {{working and failing paths with identical inputs}}
- Evidence: {{request, response, error or trace location}}
- Recent changes: {{relevant differences or unknown}}
- Hypothesis: {{one falsifiable explanation and a minimal experiment}}
```

**哪里出错，哪些行为要保留？**

- **必填**　能力域、关联规则或「暂无」、可复现的操作与实际结果、同一条件下的预期结果、至少一个必须保留的场景。同时记录调查证据和下一步要验证的假设。
- **何时加增量**　恢复已有规则时无需增量。确需修订业务规则时，在末尾追加与需求模板相同的增量段，再请人确认。
- **参考**　[Kiro Bugfix Specs](https://kiro.dev/docs/specs/bugfix-specs/) 将实际、预期、保留行为分开。[Superpowers 系统化调试](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/systematic-debugging/SKILL.md)提供复现、近期变更检查和正常路径对照的方法。不能稳定复现时写明已尝试的条件与缺失证据，先补采样。

[查看填好的快捷筛选问题 →](#bug-fix--问题--bugfixmd)


#### 02 · 两条流程共用 · [design.md](../../templates/design.md) 模板

```markdown
# {{Change title}} design

## Root Cause Validation
{{Bug fixes only. Reference the evidence, isolate one variable, record the observation and identify the faulty code path.}}

## Architecture
{{Components, responsibilities, decision and rationale}}

## Data Flow
{{Event -> processing -> storage or request -> observable outcome}}

## Interfaces
{{Inputs, outputs and compatibility}}

## Data Models
{{Fields, types, invariants and state transitions}}

## Error Handling
{{Boundary conditions, failure propagation and recovery}}

## Unit Testing Strategy
- {{Rule ID}}: {{trigger and expected assertion}}
- {{Preserved behavior}}: {{regression case and expected result}}
```

**改哪里，为什么这样改？**

- **两条流程必填**　用六个小节回答模块如何协作、数据怎么走、接口和模型如何变化、失败如何处理、怎样测试。小改动每节可只写一句，未变的部分注明沿用哪个现有约定。
- **仅 Bug Fix 必填**　在六节之前写根因验证。沿用问题文档里的对照证据，一次验证一个假设，说明结果和代码依据。假设被推翻就继续调查，查清后再定修复方案。Feature 删除此节。
- **参考**　[Kiro 技术设计与测试策略](https://kiro.dev/docs/specs/feature-specs/requirements-first/)。个人版采用 Kiro 示意图中的六个主题作为英文小节，架构部分保留 [OpenSpec 的方案取舍](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/schemas/spec-driven/templates/design.md)。

[查看 Feature 设计](#feature--设计--designmd)　·　[查看 Bug Fix 设计](#bug-fix--设计--designmd)


#### 03 · 两条流程共用 · [task.md](../../templates/task.md) 模板

```markdown
# {{Change title}} tasks

## Tasks
- [ ] {{Rule ID}} Write a failing test in {{file}} asserting {{expected behavior}}.
- [ ] Make the smallest change to {{function}} that passes the same test.
- [ ] Refactor if needed and rerun {{regression scope}}.

## Evidence
Command: {{exact command or manual procedure}}
Red: {{failing assertion, actual and expected values}}
Green: {{result of the same test after the change}}
Regression: {{preservation checks and results}}
Coverage: {{map each rule to implementation, test and result}}
Code review: {{reviewed paths, findings by severity, resolutions and residual risks}}
Verdict: {{PASS or BLOCKED}}
```

**先验证什么，怎样证明完成？**

- **开工前必填**　按依赖顺序列出测试、最小实现和回归任务。每个目标行为都要能找到对应测试和断言。多条独立行为可重复这组任务。此时使用 `- [ ]`，验证记录留空。
- **同步前必填**　完成项改为 `- [x]`，按真实执行情况填写命令、预期原因导致的失败、同一用例通过的结果和回归结果。验证时补齐 Coverage、Code review 和 Verdict。任务内容变化要重审，勾选和追加证据可直接更新。
- **参考**　[Kiro 任务拆分](https://kiro.dev/docs/specs/feature-specs/requirements-first/)、[OpenSpec 任务框](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/schemas/spec-driven/templates/tasks.md)、[Superpowers TDD](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/test-driven-development/SKILL.md)。验证记录由个人版加入，先看到预期失败，再写实现。

[查看 Feature 任务](#feature--任务和验证--taskmd)　·　[查看 Bug Fix 任务](#bug-fix--任务和验证--taskmd)

> **与原版格式的区别**　Kiro 和 OpenSpec 的任务文件都叫 `tasks.md`，这里按个人习惯使用 `task.md`。[OpenSpec 原始格式](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/schemas/spec-driven/schema.yaml)使用 `## ADDED Requirements` 和 `### Requirement: 名称`，[合并代码](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/src/core/specs-apply.ts)按规范化后的名称匹配。个人版简写为 `## ADDED` 和 `### RF-001 退款按状态筛选`，用 ID 匹配。模板面向本方案，直接运行 OpenSpec 校验时需要转换格式。

> **如何串起四种模板**　以 RF-001 为例，需求定义切换后回到第一页，问题文档记录快捷入口违反该规则，设计说明如何复用现有入口，任务用同一条断言验证页码从 4 变回 1。前两份分别属于两次变更。只有一份当前生效的 [spec.md](#两次变更后的存量规格--specmd)。


### 实现后 · sdd-verify 验证规格与代码审查

完成 TDD 后运行。参考 [OpenSpec Verify](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/skills/openspec-verify-change/SKILL.md) 的实现核对、[my-review-code](https://github.com/shanggqm/my-ai-infra/blob/c5fd4a21dd66a75e1b4d655420f76bf7cb7c7737/assets/skills/my-review-code/SKILL.md) 的代码审查和 [Superpowers 完成前验证](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/verification-before-completion/SKILL.md)。结论写回 `task.md` 的 `## Evidence`，无需单独的验证文档。

> **助手与评审人检查内容**
>
> `Coverage` 逐条对照规则 ID、代码位置、测试断言与运行结果。Bug 还要对照原复现与保留行为。
>
> `Code review` 核对实际差异、错误处理、兼容性、权限、数据和回归。记录问题等级、文件行号、影响、处理建议和剩余风险。没有发现问题也要说明检查范围。

<!-- -->

> **CLI 检查交付条件**
>
> 有阻塞问题写 `Verdict: BLOCKED`，修复后回到 TDD。通过才填写 `Verdict: PASS`。CLI 核对三份审批、任务、七项记录和可选项目检查，把结果绑定到 Git 差异和三份规划文档。
>
> 验证后修改代码或证据会使同步失败。必须复审并重新运行 `sdd-verify`。

> 终端本身不调用模型，无法判断审查意见或覆盖声明是否属实。直接用终端时，需由开发者完成代码审查、补齐证据并运行命令。


### 影响分析 · sdd-impact

**接口契约、表结构、消息格式、配置项任一变化，都要追到实际消费方。** 每个变更项按消费方逐行记录使用位置、证据以及是否需要同步改造。外部消费方暂不可核实时，标为 `Unknown` 并保留待办，不能填「无影响」后归档。

> **单独分析**　没有当前变更时，`sdd-impact` 对照 HEAD 和工作区，写入 `sdd/impact.md`。已有变更也可用 `sdd-impact --standalone` 独立生成。显式传入基线提交同样进入独立模式。

<!-- -->

> **随变更交付**　有当前变更时，`sdd-impact` 从创建时的 Git 提交比到工作区，写入 `sdd/changes/<name>/impact.md`。`sdd-sync` 默认执行相同检查，复用最新报告，归档时带走四份文档。

#### 如何核对文件清单

```powershell
# 分支提测时显式选择共同祖先，示例目标为 main
$base = git merge-base HEAD main
sdd-impact $base
git diff --stat --no-renames $base -- . ':(exclude)sdd/.local' ':(exclude)sdd/changes' ':(exclude)sdd/archive' ':(exclude)sdd/impact.md'
git ls-files --others --exclude-standard -- . ':(exclude)sdd/.local' ':(exclude)sdd/changes' ':(exclude)sdd/archive' ':(exclude)sdd/impact.md'
```

> 逐行对照同范围的 `git diff --stat`，再补入未跟踪且未忽略的文件。统计基线到当前工作区的净差异，包含已提交、已暂存和未暂存的改动。重命名按删除和新增列两行，排除工作流自身产物。报告记录基线、分支和快照。新差异会触发重新生成，前一版备份到 `sdd/.local/`。

#### 消费方要写到什么程度

| 变化类型 | 消费方和证据（假设示例） | 是否需要同步改造 |
| --- | --- | --- |
| 接口契约 | 退款列表新增状态枚举。运营后台 RefundTable 的状态渲染分支读取该字段。 | 需要。先发布兜底展示，再开启新枚举。 |
| 表结构 | refund.status 字段类型变化。对账批处理 RefundReader 的 SQL 读取该列。 | 需要。先升级读取逻辑，检查历史数据后再迁移。 |
| 消息格式 | refund.updated 新增可选字段。通知服务 RefundListener 解析该消息。 | 无需同步，前提是用样本证明旧消费者忽略未知字段。 |
| 配置项 | refund.pageSize 改名。查询服务和导出作业各有独立配置读取位置。 | 分别列两行，先双读再移除旧键。 |

#### 报告结构与交付条件

1. **变更概述。**需求或缺陷编号、分支、基线、涉及服务、变化及目的。
2. **改动点清单。**逐文件列模块、文件或类、增删改、改动说明与向后兼容性。
3. **影响范围。**横向调用方、纵向下游、数据与历史回刷、配置与发布顺序、性能和权限边界。核查四种契约是否变化。
4. **兼容与回滚。**旧客户端、双写期、撤回顺序和数据修复。
5. **验证范围。**回归输入和期望、联调方、造数及压测需求。
6. **风险与放量。**High / Medium / Low，灰度节奏和停止条件。高风险必须补齐兜底方案与观察指标。

CLI 生成可编辑草稿并校验上述结构，助手或开发者依据代码补全影响结论。`DRAFT` 表示尚待补充。直接运行同步时若发现缺项，会保留草稿并停止，填好后再次同步。CLI 能检查声明为变化的契约是否写了消费方，无法自动发现所有跨仓库消费者。

> **查看英文 impact.md 模板 · 05 · Impact · [light-sdd/templates/impact.md](../../templates/impact.md)**

```markdown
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
```


> [查看 Feature 报告](#feature--impactmd--examplesrefundsddarchive2026-12-10-refund-filterimpactmd)　·　[查看 Bug Fix 报告](#bug-fix--impactmd--examplesrefundsddarchive2026-12-15-refund-page-resetimpactmd)　·　[扫描与校验源码](../../src/impact.mjs)


### 两次变更，逐步操作

先[新增退款状态筛选](#示例一--feature新增退款状态筛选)，再[修复后来出现的快捷筛选 Bug](#示例二--bug-fix窄屏快捷筛选后列表为空)。示例中每页一条，R1 到 R4 待处理，只有 R5 已通过。切换到「已通过」后若还查第 4 页，就会看到空列表。

> **怎么跟着做**　以下假设编码助手已接入 SDD。命令由你输入，引号内是可以直接发给助手的话。要改稿就说修改意见，等助手展示新版本再决定是否输入 `sdd-continue`。文中的 v1、v2 表示同一文件的修订次数。

> **哪些可以运行**　[七个命令已实现](#实现手册--7-个命令8-个-skill5-份英文模板)。下文状态输出为便于阅读的示意，实际版本使用内容摘要。配套的[示例工程](../../examples/refund/README.md)包含真实代码、测试与按方案整理的归档。在 `examples/refund/` 下执行 `node replay.mjs`，可在临时目录重放两次红灯和绿灯，无需安装依赖。


#### 示例一 · Feature　新增退款状态筛选

refund-filter　｜　第一次审阅改业务规则，第三次审阅补测试。原有规格只有普通分页 RF-002。


##### 步骤 1 · 发起功能需求

你侧（终端 / 对话）：

- `sdd-new refund-filter`
- 你说「给退款列表加一个状态筛选，先支持单选。保留原来的分页。」

助手侧：

- **助手只创建需求草稿**
- `sdd/changes/refund-filter/requirements.md`
- v1 写着「选择状态后按新状态查询，沿用当前页码」。你发现从第 4 页切换有可能查到空页，先改需求，暂缓确认。


##### 步骤 2 · 改需求，给出能验收的例子

你侧：

- 你说「把保留页码限定在普通翻页。状态变化要回第一页，补上第 4 页切到已通过的例子。只改需求，先让我看。」
- 助手展示 [requirements.md v2](#feature--需求--requirementsmd)。你核对结果和不做的范围。

修订记录：

> **修改前**　切换状态时沿用当前页码。
>
> **修改后**　`## ADDED` 下新增 RF-001。待处理第 4 页 → 已通过第 1 页，列表只显示 R5。同一状态翻页继续遵循 RF-002。
>
> `sdd-status` 显示需求 v2 待确认，设计和任务都还没有生成。


##### 步骤 3 · 确认需求，审阅设计

你侧：

- `sdd-continue`　确认需求 v2。
- 检查「只在状态变化时重置吗？正常翻页会不会每次都回到第一页？」

助手侧：

- **生成 [design.md](#feature--设计--designmd)**
- 在 `src/refund-list.mjs` 的 `updateList` 合并参数，比较新旧状态。状态变化才重置页码，普通翻页沿用传入页码。复用现有查询接口。


##### 步骤 4 · 确认设计，补齐任务的验收条件

你侧：

- `sdd-continue`　确认设计，生成任务 v1。
- 你说「只检查页码会漏掉筛选没生效。加上状态、实际结果和普通分页断言。先展示修改后的任务。」

修订记录：

> **任务 v1**　仅检查切换后 `page=1`。
>
> **任务 v2**　第一项补查 `status=approved` 和列表仅含 R5。第二项实现筛选。第三项验证待处理第 1 页翻到第 2 页得到 R2。
>
> [task.md](#feature--任务和验证--taskmd) 此时三项均为 `[ ]`。需求与设计的确认仍有效。


##### 步骤 5 · 确认任务，开始 TDD

你侧：

- `sdd-continue`　确认任务 v2，授权实现。
- 先在 [refund-list.test.mjs](../../examples/refund/test/refund-list.test.mjs) 写筛选测试，和普通翻页一起跑。看到预期失败后再改 [refund-list.mjs](../../examples/refund/src/refund-list.mjs)，复跑同一组测试。
- `node --test test/refund-list.test.mjs`

助手侧：

```js
// updateList · 最小实现
const query = { ...current, ...patch };
if (query.status !== current.status) query.page = 1;
return fetchList(query);
```

**红灯 1/2 → 绿灯 2/2**　原实现忽略状态变化，实际页码 4，期望 1。修改后显示 R5，普通分页仍返回 R2。助手勾选任务并把命令、原因和结果写回 `task.md`。


##### 步骤 6 · 核对结果，合并规格

你侧：

- `sdd-status`　已确认三份文档，任务 3/3。从任务记录核对测试 2/2 通过。执行 `sdd-verify`，确认 RF-001、RF-002 都有对应断言，审查状态合并是否会修改原对象。通过后运行 `sdd-sync`，自动检查标准筛选和普通分页的影响范围。

助手侧：

- **归档到 `sdd/archive/2026-12-10-refund-filter/`**
- 三份规划文档连同 [impact.md](#feature--impactmd--examplesrefundsddarchive2026-12-10-refund-filterimpactmd) 移入归档。[当前规格](#两次变更后的存量规格--specmd)从 RF-002 变为 RF-002 ＋ RF-001。代码和测试留在原目录，连同规格变更一起提交。


#### 示例二 · Bug Fix　窄屏快捷筛选后列表为空

refund-page-reset　｜　后来新增了窄屏快捷按钮。标准筛选仍然正常。这个例子演示开工后改设计，保留复现测试并重新确认受影响的文档。


##### 步骤 1 · 报告问题，缩小复现范围

你侧：

- `sdd-fix refund-page-reset`
- 你说「退款列表在第 4 页，切到已通过后变空了。」助手初稿写成所有入口都失败。
- 你补充「我复查过，只有窄屏快捷按钮出错。标准下拉框正常，普通翻页也要保留。请改完给我看。」

修订记录：

> **从所有入口改为窄屏快捷入口**
>
> 只更新 `sdd/changes/refund-page-reset/` 下的 [bugfix.md](#bug-fix--问题--bugfixmd)。v2 记录待处理第 4 页切到已通过，实发 `page=4`，得到空列表。预期 `page=1` 且只显示 R5。
>
> 引用 RF-001 和 RF-002。对照两次请求，记录页码差异和近期新增的快捷入口。先提出「旧页码是否导致空列表」这一假设，留到设计阶段验证。


##### 步骤 2 · 确认问题，验证根因

你侧：

- `sdd-continue`　确认问题 v2。
- 你要求「对比两个入口的请求和调用路径，验证数据是否存在，再给修复方案。」助手用现有入口复现，保持状态与数据不变，只把请求页码改为 1。

助手侧：

- **design.md v1 记录证据和初步方案**
- 标准入口 → `updateList` → 第 1 页 → R5。[快捷入口](../../examples/refund/before/quick-filter.mjs)直接调用 `fetchList` → 第 4 页 → 空。只改页码就能得到 R5，且代码显示快捷入口绕过了重置逻辑。
- 初步方案是在 `quickFilter` 内单独设置 `page=1`。


##### 步骤 3 · 确认初版设计，审阅修复任务

你侧：

- `sdd-continue`　确认设计 v1。
- 你核对测试入口。若只测标准筛选，旧代码也能通过，无法证明这个 Bug 已修复。

助手侧：

- **生成 task.md v1**
- ① 从窄屏快捷入口固定复现。② 在该入口单独重置页码。③ 复跑快捷入口、标准筛选和普通翻页。三项均待执行。


##### 步骤 4 · 批准开工，先拿到失败证据

你侧：

- 你先告诉助手「这轮先跑出红灯，停一下让我看失败原因。」
- `sdd-continue`　确认任务 v1，进入 TDD。助手新增 [quick-filter.test.mjs](../../examples/refund/test/quick-filter.test.mjs)，直接调用快捷入口。

助手侧：

```text
# 两轮验证都使用同一条命令
node --test test/quick-filter.test.mjs test/refund-list.test.mjs
```

**红灯 2/3**　仅快捷入口失败，`4 !== 1`。`task.md` 勾选第一项并记录失败证据。生产代码尚未修改。


##### 步骤 5 · 暂停实现，回改已确认的设计

你侧：

- 你说「标准入口已有重置逻辑，快捷按钮再写一次今后容易不一致。请复用 updateList，保留刚才的失败用例。只改设计，等我确认。」
- 助手展示 [design.md v2](#bug-fix--设计--designmd)。输入 `sdd-status` 查看当前状态。

修订记录：

> **设计 v1 → v2**　从快捷按钮自己重置，改为把状态变化交给标准入口处理。
>
> ```text
> # sdd-status · 预期输出
> 当前变更：refund-page-reset
> 已有确认：bugfix.md
> 当前阶段：审设计
> 待审阅文件：sdd/changes/refund-page-reset/design.md
> 下一步：审阅后输入 sdd-continue，确认当前稿并生成 task.md
> ```


##### 步骤 6 · 分两次重新确认，接着原测试修复

你侧：

- `sdd-continue`　确认设计 v2。助手只更新受影响的任务并展示 [task.md v2](#bug-fix--任务和验证--taskmd)，等待你审阅。
- 你确认第一项的复现条件和断言都没变，再输入 `sdd-continue`，批准任务 v2，恢复实现。

修订记录：

> ```text
> # task.md v2 · 再次批准前的任务状态
> - [x] 固定快捷筛选失败用例，保留红灯记录
> - [ ] quickFilter 调用 updateList
> - [ ] 复跑快捷筛选、标准筛选和普通分页
> ```
>
> ```diff
> # src/quick-filter.mjs · 实际修改
> - return fetchList({ ...current, status });
> + return updateList(current, { status }, fetchList);
> ```

在[快捷入口](../../examples/refund/src/quick-filter.mjs)引入标准处理函数，保留原测试。重跑同一命令，**绿灯 3/3**。助手补齐任务勾选和验证记录。


##### 步骤 7 · 验证保留行为，归档修复

你侧：

- `sdd-status`　问题、设计、任务的当前版本均已确认，任务 3/3。执行 `sdd-verify`，检查快捷入口确实调用标准处理器，两个入口都显示 R5，普通翻页仍得到 R2。审查通过后输入 `sdd-sync`。

助手侧：

- **归档到 `sdd/archive/2026-12-15-refund-page-reset/`**
- 自动复核[快捷入口影响报告](#bug-fix--impactmd--examplesrefundsddarchive2026-12-15-refund-page-resetimpactmd)，连同问题、修订后的设计和任务一起归档。修复恢复了 RF-001，`bugfix.md` 没有规格增量，`spec.md` 保持原样。提交修复、回归测试与归档。

> **修改后从哪一步继续？**　改未确认的草稿，重新展示这一份即可。改已确认的需求或问题，按需求或问题 → 设计 → 任务逐份重审。只改设计，重审设计和任务。只改任务范围，重审任务。勾选进度和追加验证记录可以直接继续。

> **已经写过的代码和测试怎么办？**　暂停受影响的工作，保留现场。复核后仍适用的测试与记录可以保留。若验收条件变了，重新打开相关任务，按新条件补测试并重新验证。直接编辑文件后，让助手重新展示差异再确认。


### 两次归档的完整 Markdown 产物

下面展示两个例子的最终版本。点击文件名可打开示例原件。示例保留中文规划正文，英文影响报告来自临时 Git 仓库对退款代码前后版本的对比，基线提交仅用于演示。真实操作中，三份规划文档按顺序产生，任务框从未勾选开始。示例日期用于区分两次归档。

**工作区目录 · 变更归档后移出 changes/**

```text
sdd/
├── specs/refund-list/spec.md
├── changes/<变更名>/
│   ├── requirements.md 或 bugfix.md
│   ├── design.md
│   ├── task.md
│   └── impact.md   # 可独立生成，同步时自动核对
├── archive/
│   ├── 2026-12-10-refund-filter/
│   └── 2026-12-15-refund-page-reset/
├── check.mjs   # 可选，调用项目检查
└── .local/     # 当前变更和确认版本，Git 忽略
```

[对照 Feature 开始前的存量规格](../../examples/refund/before/spec.md)　·　[查看增量合并规则](#增量如何合并回当前规格)


#### 两次变更后的存量规格 · [spec.md](../../examples/refund/sdd/specs/refund-list/spec.md)

```markdown
# 退款列表

## Requirements

### RF-002 普通分页
筛选条件不变时，下一页按当前页码递增。

### RF-001 退款按状态筛选
当退款状态切换时，系统应请求第 1 页，只显示所选状态的退款。
- 验收：每页一条，R1–R4 待处理，R5 已通过。
  从「待处理」第 4 页切换为「已通过」，
  请求 status=approved、page=1，列表只显示 R5。
- 保留：状态不变时，普通翻页仍遵循 RF-002。
```

[返回 Feature 合并步骤](#步骤-6--核对结果合并规格)


#### Feature · 需求 · [requirements.md](../../examples/refund/sdd/archive/2026-12-10-refund-filter/requirements.md)

```markdown
# 退款列表状态筛选

能力域：refund-list

客服需要按状态筛选退款，快速找出已通过的记录。
本次只做单选，暂不支持多选。

## ADDED

### RF-001 退款按状态筛选
当退款状态切换时，系统应请求第 1 页，只显示所选状态的退款。
- 验收：每页一条，R1–R4 待处理，R5 已通过。
  从「待处理」第 4 页切换为「已通过」，
  请求 status=approved、page=1，列表只显示 R5。
- 保留：状态不变时，普通翻页仍遵循 RF-002。
```

[返回需求修改步骤](#步骤-2--改需求给出能验收的例子)


#### Bug Fix · 问题 · [bugfix.md](../../examples/refund/sdd/archive/2026-12-15-refund-page-reset/bugfix.md)

```markdown
# 窄屏快捷筛选沿用旧页码

能力域：refund-list
对应规格：RF-001、RF-002

## 复现与实际结果
- 环境与前置条件：示例数据每页一条，待处理第 4 页。
- 操作：在窄屏快捷按钮上选择「已通过」。
- 实际：列表为空，使用固定数据可重复复现。

## 预期结果
快捷筛选应请求 status=approved、page=1，仅显示 R5。

## 保留行为
标准筛选切换到已通过仍显示 R5。
待处理第 1 页点下一页仍显示第 2 页的 R2。

## 调查证据
- 对照：同一初始状态下，标准筛选能显示 R5。
- 证据：两次请求均为 approved。标准入口发 page=1，
  快捷入口发 page=4，返回空数组。
- 近期变化：新增窄屏快捷入口，见 before/quick-filter.mjs。
- 待验证：空列表是否由旧页码引起？只将请求页码改为 1，
  对比结果并检查两个入口组装参数的路径。
```

[返回复现范围调整步骤](#步骤-1--报告问题缩小复现范围)


#### Feature · 设计 · [design.md](../../examples/refund/sdd/archive/2026-12-10-refund-filter/design.md)

```markdown
# 退款列表筛选设计

## 架构
在 src/refund-list.mjs 的 updateList 统一合并查询条件。
只在状态变化时重置页码，避免普通翻页也回到第一页。

## 数据流
选中已通过 → 合并当前查询与新状态 → 重置页码
→ fetchList 先筛选再分页 → 返回 R5。

## 接口
updateList(current, patch, fetchList) 接收当前查询、
局部变更和查询函数，返回 fetchList(query) 的结果。

## 数据模型
query.status 为字符串，示例取 pending 或 approved。
query.page 为从 1 开始的整数。构造新对象，保留原查询。

## 错误处理
无匹配记录时返回空列表。查询函数抛错时向调用方传播，
避免把查询失败当作空结果。

## 单元测试策略
- RF-001：待处理第 4 页切到已通过，断言请求第一页，
  状态为 approved，结果只有 R5。
- RF-002：待处理第 1 页翻到第 2 页，断言返回 R2。
```

[返回设计审阅步骤](#步骤-3--确认需求审阅设计)


#### Bug Fix · 设计 · [design.md](../../examples/refund/sdd/archive/2026-12-15-refund-page-reset/design.md)

```markdown
# 快捷筛选页码修复设计

## 根因验证
按 bugfix.md 的对照条件，仅将 page 从 4 改为 1 即得到 R5。
检查代码发现 quickFilter 直接调用 fetchList，绕过
updateList 的状态变更判断，继承了原页码。

## 架构
只改 src/quick-filter.mjs。复用 updateList，
撤回在快捷入口单独写 page=1 的方案，避免规则重复。

## 数据流
快捷按钮 → quickFilter → updateList → fetchList → R5。

## 接口
保留 quickFilter(current, status, fetchList) 签名，
内部转调 updateList(current, { status }, fetchList)。

## 数据模型
沿用 status 和 page。快捷入口只传状态变更，
由 updateList 在状态变化时将页码设为 1。

## 错误处理
沿用标准入口的空列表和异常传播行为。
不根据空结果强制回第一页，以免误改正常空列表。

## 单元测试策略
- RF-001：从快捷入口重放第 4 页切换，断言 page=1、
  status=approved 且仅返回 R5。标准入口也应返回 R5。
- RF-002：同状态翻到第 2 页仍返回 R2。
```

[返回设计修改步骤](#步骤-5--暂停实现回改已确认的设计)


#### Feature · 任务和验证 · [task.md](../../examples/refund/sdd/archive/2026-12-10-refund-filter/task.md)

```markdown
# 退款筛选任务

## 任务清单
- [x] RF-001 在 test/refund-list.test.mjs 断言
  请求 page=1、status=approved 且列表仅含 R5。
- [x] 在 updateList 支持状态筛选和页码重置。
- [x] RF-002 复跑同状态翻页，确认第 2 页返回 R2。

## 验证记录
命令：node --test test/refund-list.test.mjs
红灯：1/2 通过。RF-001 实际页码 4，预期 1。
绿灯：切到已通过后请求第 1 页，列表仅含 R5。
回归：普通翻页得到 R2，合计 2/2 通过。
Coverage: RF-001 updateList return R5 on page 1. RF-002 pagination returns R2.
Code review: src/refund-list.mjs copies the query and resets only on status changes. No blocking findings in this fixture.
Verdict: PASS
```

[返回任务修改步骤](#步骤-4--确认设计补齐任务的验收条件)


#### Bug Fix · 任务和验证 · [task.md](../../examples/refund/sdd/archive/2026-12-15-refund-page-reset/task.md)

```markdown
# 快捷筛选修复任务

## 任务清单
- [x] RF-001 在 test/quick-filter.test.mjs 固定复现，
  断言 page=1、status=approved 且列表仅含 R5。
- [x] quickFilter 调用 updateList，复用状态变更逻辑。
- [x] 重跑原用例、标准筛选和 RF-002 普通分页。

## 验证记录
命令：node --test test/quick-filter.test.mjs test/refund-list.test.mjs
红灯：2/3 通过。仅快捷入口失败，实际页码 4，预期 1。
调整：设计改为复用 updateList。重审后保留原测试与断言。
绿灯：原快捷入口用例通过，列表仅含 R5。
回归：标准筛选显示 R5，普通翻页得到 R2，合计 3/3 通过。
Coverage: RF-001 quickFilter and standard entry return R5 on page 1. RF-002 pagination returns R2.
Code review: src/quick-filter.mjs delegates to updateList without duplicating pagination logic. No blocking findings in this fixture.
Verdict: PASS
```

[返回任务复核步骤](#步骤-6--分两次重新确认接着原测试修复)


#### Feature · impact.md · [examples/refund/sdd/archive/2026-12-10-refund-filter/impact.md](../../examples/refund/sdd/archive/2026-12-10-refund-filter/impact.md)

```markdown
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
```



#### Bug Fix · impact.md · [examples/refund/sdd/archive/2026-12-15-refund-page-reset/impact.md](../../examples/refund/sdd/archive/2026-12-15-refund-page-reset/impact.md)

```markdown
# Change impact

## 1. Overview
Change: refund-page-reset
Branch: refund-page-reset
Baseline: b28169ce92e179f364388127d0afec043918920b
Snapshot: 4bc8d61a49da867e37fb2c268ee07550e056efb792aa24a1b3225873ece90fcf
Services: Refund list fixture
Summary: Delegate the shortcut to updateList to avoid stale pages

## 2. File inventory
| Module | File or class | Type | Change | Backward compatible |
| --- | --- | --- | --- | --- |
| src | src/quick-filter.mjs | Modified | Delegate the shortcut to updateList to avoid stale pages | yes |
| test | test/quick-filter.test.mjs | Added | Assert page and returned IDs | yes |

## 3. Impact analysis
For each changed contract, identify every consumer, evidence and coordinated upgrade. Use one row per consumer and contract. For unchanged surfaces, state why.

| Surface | Changed | Contract or reason | Consumer | Evidence | Coordinated change |
| --- | --- | --- | --- | --- | --- |
| API contract | no | Existing query shape | N/A | test/fixture.mjs fetchList | N/A |
| Table schema | no | In-memory array | N/A | test/fixture.mjs refunds | N/A |
| Message format | no | No messaging | N/A | src/quick-filter.mjs | N/A |
| Configuration | no | No flags | N/A | src/quick-filter.mjs | N/A |

### Callers
The narrow-screen shortcut calls quickFilter. The standard dropdown remains a control.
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
```



### 增量如何合并回当前规格

首版每次变更面向一个能力域。CLI 校验规定章节、能力域、增量、任务框及验证字段，业务语义由人和测试确认。解析时跳过代码块里的示例标题。

| 增量标题 | 合并动作 | 拒绝条件 |
| --- | --- | --- |
| `## ADDED` | 把新的规则块追加到该能力域。 | ID 已存在或本次重复声明。 |
| `## MODIFIED` | 按 ID 原位替换完整规则，标题可以随内容修改。 | 找不到原规则，或它在本变更开始之后已被另一个变更改动。 |
| `## REMOVED` | 按 ID 删除规则，原因写进本次变更供回查。 | 找不到原规则、缺少删除理由，或规则自基线后已改动。 |

> **`sdd-sync` 的次序**　核对三份审批和 sdd-verify 通过时的代码与文档摘要。复跑项目检查，自动执行 sdd-impact 的差异扫描与报告校验。再把触及的规则与创建变更时的工作区规格快照对照，计算合并结果。规则已被其他变更改过时先重新核对，未触及的规则原样保留。

> 检查通过后写当前规格，再把变更目录移入归档。写入前保留当前规格快照，归档失败时恢复，并保留本次工作目录。Bug 只有在 `bugfix.md` 声明了增量时才写当前规格。工具不负责 Git 提交，规格和代码由开发者一起提交。

> 没有自动检查入口时，`task.md` 中要有实际执行过的验证及结果。工具检查记录和任务状态，具体业务行为仍由测试或开发者复核。


### 实现手册 · 7 个命令，8 个 Skill，5 份英文模板

源码位于 [light-sdd/](../../README.md)，使用 Node.js 22+。命令负责状态与文件，Skill 指导当前编码助手写正文、查根因、改代码和跑测试。终端需要在已有提交的 Git 仓库根目录运行验证和影响分析。六个工作流 Skill 对应六个命令，sdd-status 只用 CLI。sdd-debug 与 sdd-tdd 是内部能力，不增加用户命令。

在目标项目根目录配置 · PowerShell：

```powershell
npm.cmd install -g E:/github/sdd/light-sdd
node E:/github/sdd/light-sdd/install-skills.mjs codex
```

也可以直接用 `node E:/github/sdd/light-sdd/bin/sdd-new.mjs refund-filter`。第二行只安装项目 Skill，按宿主选择 codex、claude 或 qoder。

对话示例 · 逐次发送，需求要审稿，其余由 apply 校验：

```text
sdd-new refund-filter，增加退款状态筛选
sdd-continue    # 已审需求，一次生成设计与任务
sdd-apply       # 校验三份文档并授权，开始 TDD
sdd-verify      # 核对规则、测试和代码审查
sdd-sync        # 内含 sdd-impact，合并并归档
```

单独使用终端时由人填稿。改完先用 `sdd-status` 展示当前版本。以上为五次主流程调用，状态查询次数不限。

> 源码入口　[七个命令的注册表](../../package.json) · [CLI 与状态管理](../../src/cli.mjs) · [阶段依赖和校验](../../src/workflow.mjs) · [增量解析与合并](../../src/spec.mjs) · [流程测试](../../test/integration.test.mjs)

#### OpenSpec 的命令和 Skill 是怎样对应的？

本地 OpenSpec 2.3.0 有 25 个公开 CLI 一级入口（含命令组），另有 12 组工作流与斜杠命令模板。全量 12 个工作流 Skill 加一个路由 Skill，默认安装 6 个核心工作流和路由，共 7 个。初始化只安装 Skill。[配置](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/src/core/profiles.ts) · [映射表](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/src/core/shared/skill-generation.ts) · [初始化](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/src/core/init.ts)

个人版取消原先的集中式流程 Skill。借鉴 [openspec-continue-change](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/skills/openspec-continue-change/SKILL.md)，用一个继续入口配合依赖与模板生成下一份文档。验证、影响分析和归档分别维护，查询状态不需要专门的 Skill。

> **7 个命令**　`sdd-new`、`sdd-fix`、`sdd-continue`、`sdd-verify`、`sdd-impact`、`sdd-sync` 都有同名工作流 Skill。`sdd-status` 直接查询 CLI。
>
> **2 个内部 Skill**　修复流程按需读取 `sdd-debug`，确认任务后读取 `sdd-tdd`。用户无需另发命令。


#### 每一步由谁执行

| 步骤 | 入口 | 个人版的处理和产物 | 参考实现 |
| --- | --- | --- | --- |
| 01　新建 | `sdd-new` / `sdd-fix` | Feature 创建 requirements.md 并写增量。Bug 一次创建 bugfix.md、design.md 和 task.md，按系统化调试调查复现、对照和单变量实验。 | [my-create-prd](https://github.com/shanggqm/my-ai-infra/blob/c5fd4a21dd66a75e1b4d655420f76bf7cb7c7737/assets/skills/my-create-prd/SKILL.md) |
| 02　审设计与任务 | `sdd-continue`（仅功能） | 人确认 requirements.md，一次生成 design.md 与 task.md。助手补全设计正文，Bug 验证根因，把每条行为对应到失败断言、最小改动和回归。 | [writing-plans](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/writing-plans/SKILL.md) |
| 03　开工 | `sdd-apply` | 校验三份文档完整性，一并登记审批并授权助手开始 TDD。 | [OpenSpec 依赖判定](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/src/core/artifact-graph/graph.ts) |
| 04　实现 | 自动执行，无需新命令 | 助手按 TDD 指引逐项执行失败测试、最小实现、重构与回归。更新任务勾选和验证证据。 | [TDD](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/test-driven-development/SKILL.md) |
| 05　验证与审查 | `sdd-verify` | 核对任务、规格覆盖、代码审查和结论，执行已有的 sdd/check.mjs。检查失败或期间代码和文档变化则停止。 | [完成前验证](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/verification-before-completion/SKILL.md) |
| 06　影响分析 | `sdd-impact` | 同步时自动执行，也可独立调用。逐文件对照 Git，核实四类契约的消费方和发布风险。 | [个人版扫描与校验](../../src/impact.mjs) |
| 07　合并归档 | `sdd-sync` | 检查验证结果和影响报告，按 ID 合并增量并归档。无增量时保留原规格。 | [OpenSpec 规则合并](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/src/core/specs-apply.ts) |
| 随时　查进度 | `sdd-status` | 显示当前阶段、待审阅文件、已有确认与下一步。实现中再显示剩余任务。 | [当前变更状态](../../src/cli.mjs) |

#### 随时查询当前进度

`sdd-status` 不参与阶段推进。下方示例省略草稿正文、摘要和 Git 基线。

等待首稿确认：

```text
当前变更：refund-filter
已有确认：无
当前阶段：审首稿（需求）
待审阅文件：<root>/sdd/changes/refund-filter/requirements.md
当前稿 2f1dabd41e
下一步：审阅后输入 sdd-continue，确认当前稿并生成 design.md、task.md
```

实现中 · 已完成第一项：

```text
当前变更：refund-filter
已有确认：requirements.md、design.md、task.md
当前阶段：TDD 实现
待审阅文件：无
任务进度：1/3
剩余任务：
- [ ] 在 updateList 支持状态筛选和页码重置。
- [ ] RF-002 复跑同状态翻页，确认第 2 页返回 R2。
下一步：继续执行未完成的任务
```

#### 为什么不能跳过文档确认

[OpenSpec 的默认依赖](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/schemas/spec-driven/schema.yaml)允许规格和设计在提案完成后同时就绪。个人版借用 `getNextArtifacts` 的前置依赖判定，改成单链，完成条件增加了已审版本匹配。[查看 workflow.mjs](../../src/workflow.mjs) · [查看 cli.mjs](../../src/cli.mjs)

实际代码 · workflow.mjs 中的节点与选择函数：

```js
export function workflow(kind) {
  const first = kind === 'fix' ? 'bugfix' : 'requirements';
  return [
    { id: first, requires: [], sections: kind === 'fix'
      ? ['Reproduction and Actual Behavior','Expected Behavior','Preserved Behavior','Investigation Evidence'] : [] },
    { id: 'design', requires: [first], sections: [
      ...(kind === 'fix' ? ['Root Cause Validation'] : []),
      'Architecture','Data Flow','Interfaces','Data Models','Error Handling','Unit Testing Strategy'
    ] },
    { id: 'task', requires: ['design'], sections: ['Tasks', 'Evidence'] }
  ];
}

export function ready(nodes, approved) {
  return nodes.find(n => !approved[n.id] && n.requires.every(d => approved[d]));
}
```

1. **展示。**每次展示当前稿时保存文件名和全文摘要。已修改的文件若直接继续，本次只展示，重新确认后才能推进。模板仍有待填项、缺规定章节或任务框时拒绝确认。验证记录区允许开工后填写。
2. **推进。**只确认当前节点，先持久化再创建下一个模板。创建失败可重新执行继续。若下游文件已存在则保留内容，要求复核。手动提前创建 task.md 无法让状态跳过设计。
3. **重审。**确认后的任务摘要忽略勾选状态和验证记录。更改任务描述就要重审。设计改变时从设计重新开始，需求改变时三个阶段全部重审。状态在 `sdd/.local/`，请保留该目录中的审阅记录。

> **保证范围**　程序限制经由 CLI 的推进和归档。文件系统仍可手工编辑，本地命令无法区分人和助手。由人发起确认是 Skill 的交互约定。严格审计场景还需独立身份和受保护的审批记录。

#### 实际执行调试与 TDD

用[故障入口](../../examples/refund/before/quick-filter.mjs)重放同一组数据。标准入口返回 R5，快捷入口返回空数组。只改 page=4 为 page=1 就得到 R5，再对照调用链确认快捷入口绕过了 updateList。问题稿记录观察，设计稿记录验证和结论。

在本工作区重放 · CLI 集成测试与业务行为测试分开运行：

```text
npm.cmd --prefix E:/github/sdd/light-sdd test
node E:/github/sdd/light-sdd/examples/refund/replay.mjs

Feature    红灯 1/2 → 绿灯 2/2
Bug Fix    红灯 2/3 → 绿灯 3/3
```

> 业务重放在临时目录替换前后版本，断言失败用例的名称与页码差异 `4 !== 1`。实际开发时助手先跑失败测试，再改实现，复跑同一个用例并回归。CLI 校验记录完整性，单靠 Markdown 不能证明真实执行顺序。[查看重放脚本](../../examples/refund/replay.mjs)


### 8 个英文 Skill 全文

按工作流命名入口，按需要加载调试和 TDD。单独的状态查询无需 Skill。点击标题查看英文内容和参考源码。影响分析沿用 project-impact-analysis 的基线核对和调用链追踪思路，报告按六部分组织。

> **sdd-new · 新建需求　·　参考 [OpenSpec New](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/skills/openspec-new-change/SKILL.md)**

> Skill · [light-sdd/skills/sdd-new/SKILL.md](../../skills/sdd-new/SKILL.md)

```markdown
---
name: sdd-new
description: Start a personal SDD feature when the user requests sdd-new. Create only the requirements draft.
---

Work at the project root. Run sdd-new <slug> once, deriving a short lowercase slug if needed. Read the existing domain spec and the generated requirements.md. State the goal, exclusions and observable examples. Use ADDED for new IDs, MODIFIED with the entire replacement rule, or REMOVED with a Reason: line. Keep existing IDs stable.
Edit only the current draft. Run sdd-status and show the file, assumptions and acceptance conditions. Stop for review. A revision request updates this draft only. Never approve it yourself.
```


> **sdd-fix · 新建缺陷　·　参考 [Kiro Bugfix Specs](https://kiro.dev/docs/specs/bugfix-specs/)**

> Skill · [light-sdd/skills/sdd-fix/SKILL.md](../../skills/sdd-fix/SKILL.md)

```markdown
---
name: sdd-fix
description: Start a personal SDD defect when the user requests sdd-fix. Prepare the problem statement before design.
---

Run sdd-fix <slug> at the project root. Read the generated bugfix.md and related domain rules. Load the investigation stage in ../sdd-debug/SKILL.md. Separate actual, expected and preserved behavior. Add a delta only for an intentional rule change.
Run sdd-status, present evidence and unresolved questions, then stop for review. Do not write design, tests or product code yet.
```


> **sdd-continue · 逐份推进与重审　·　参考 [OpenSpec Continue](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/skills/openspec-continue-change/SKILL.md)**

> Skill · [light-sdd/skills/sdd-continue/SKILL.md](../../skills/sdd-continue/SKILL.md)

```markdown
---
name: sdd-continue
description: Advance exactly one reviewed personal SDD draft on sdd-continue or explicit approval. Handle edits and interrupted handoffs.
---

For edits, update only the requested document, preserve user changes, run sdd-status and present the revision. Do not approve a revision in the same turn.
On explicit user approval of the displayed draft, invoke sdd-continue exactly once. Do not refresh the displayed hash immediately before approving. A mismatch or validation failure stops the handoff. Report it and wait for review.
Read the approved dependencies and follow the returned stage:
- For design.md, use the six generated sections. For a bug, first follow the validation stage in ../sdd-debug/SKILL.md. Keep decisions tied to rules and preservation cases.
- For task.md, map each behavior to a failing test, a minimal change and regressions. Leave evidence for execution. Preserve valid work when revising.
- On TDD handoff, read ../sdd-tdd/SKILL.md and implement within the approved scope.
After editing a draft, run sdd-status and show its contents and review points. Warn that approving tasks starts implementation. Stop. Do not auto-approve, verify or archive.
```


> **sdd-debug · 早期调查与根因验证指引　·　当前指引分别位于 [sdd-fix](../../skills/sdd-fix/SKILL.md) 和 [sdd-continue](../../skills/sdd-continue/SKILL.md)，参考 [Superpowers systematic-debugging](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/systematic-debugging/SKILL.md)**

> 早期 Skill 内容：

```markdown
---
name: sdd-debug
description: Investigate a personal SDD bug or verify its cause when invoked by sdd-fix or sdd-continue.
---

Respect the current phase. During bugfix.md, reproduce via existing entry points, capture sanitized errors, frequency, recent changes and the earliest difference from a working path. Write one falsifiable hypothesis and a minimal test. If reproduction is unreliable, document missing evidence.
During design.md, change one variable in an isolated experiment, observe the result and trace the relevant call path. If disproved, record the counterexample and investigate another hypothesis. Reopen the problem draft if its scope changed. Explain the confirmed cause before proposing a fix. Preserve the original input, entry point and expected result for regression. Leave product edits and formal tests to the approved TDD stage.
```


> **sdd-tdd · 早期测试驱动实现指引　·　当前指引位于 [sdd-apply 的参考文件](../../skills/sdd-apply/references/tdd.md)，参考 [Superpowers TDD](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/test-driven-development/SKILL.md)**

> 早期 Skill 内容：

```markdown
---
name: sdd-tdd
description: Implement approved personal SDD tasks using red, green, refactor and regression checks. Invoked after the task approval handoff.
---

Check sdd-status for an authorized TDD stage. Read the three approved documents. Stop and request re-review if scope changes.
1. For one behavior, write the smallest failing test through the real entry point. For bugs use the recorded reproducer. Run it and confirm the expected assertion fails. A setup error or an already passing test is not red.
2. Make the smallest implementation change. Rerun the same test without weakening assertions. Investigate unexpected failures.
3. Refactor only while green. Rerun affected tests and preserved behavior. Repeat for remaining behaviors.
4. Check off actual progress. Record Command, Red, Green and Regression under Evidence in task.md, including rule IDs and actual results. Report blockers honestly. Leave Coverage, Code review and Verdict for sdd-verify. Never sync from this stage.
```


> **sdd-verify · 核对规格与代码审查　·　参考 [OpenSpec Verify](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/skills/openspec-verify-change/SKILL.md)**

> Skill · [light-sdd/skills/sdd-verify/SKILL.md](../../skills/sdd-verify/SKILL.md)

```markdown
---
name: sdd-verify
description: Review personal SDD implementation against the approved spec and inspect the actual diff when the user asks for sdd-verify.
---

Read sdd-status, the approved documents, current domain spec and actual changes from the recorded baseline including untracked files. Use the baseline shown by sdd-status. Review every affected rule and preserved behavior against code and assertions. Rerun relevant tests. Do not infer success from checked boxes.
Review the diff for correctness, missing cases, data loss, compatibility, authorization, errors and maintainability. Record severity, file and line, consequence, and a concrete fix for each finding. If none, name reviewed paths, evidence and residual risks. Report any scope gaps.
Write Coverage, Code review and Verdict in task.md under Evidence. Use BLOCKED for unresolved blockers, unverified requirements or failing tests. Use PASS only after all gates hold. Run sdd-verify and relay its actual result. A changed diff needs a fresh review. Never silently fix findings, merge or archive.
```


> **sdd-impact · 独立或同步时执行影响分析　·　参考 [个人版消费方校验](../../src/impact.mjs)**

> Skill · [light-sdd/skills/sdd-impact/SKILL.md](../../skills/sdd-impact/SKILL.md)

```markdown
---
name: sdd-impact
description: Produce an independent or pre-sync Git impact report with file-level coverage, downstream consumers and rollout risks.
---

Run sdd-impact at the repository root. Without an active change it writes sdd/impact.md. Use sdd-impact --standalone to force that mode. For a branch comparison use sdd-impact <merge-base-commit> in standalone mode. Read the printed scope, Git diff --stat with the same exclusions and rename settings, staged and unstaged changes, and untracked files. Check whether unrelated work is present and flag it. Do not change the index.
Fill the generated impact.md. Keep the snapshot, branch, baseline and all file rows. Verify every path and add a module, behavior change and compatibility judgment. Inspect the actual diff for API contracts, table schemas, message formats and configuration keys. For each changed item add a yes row per consumer, naming the contract, concrete reader or caller, source evidence and coordinated upgrade decision. Trace shared methods to HTTP/RPC clients, MQ handlers, UI actions, jobs and external readers. For unchanged surfaces give evidence and use N/A in inapplicable cells. Never guess missing external consumers. Mark unknowns and stop sync pending confirmation.
Complete all five dimensions and the rollback, regression and rollout sections. Include test data, expected outcomes and integration owners. High risk requires fallback, triggers and monitored thresholds. Separate observed facts from planned tests. Re-run sdd-impact to validate. If scope changed, reconcile the refreshed draft with the saved previous copy. Do not archive.
```


> **sdd-sync · 同步规则并归档　·　参考 [OpenSpec Sync](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/skills/openspec-sync-specs/SKILL.md)**

> Skill · [light-sdd/skills/sdd-sync/SKILL.md](../../skills/sdd-sync/SKILL.md)

```markdown
---
name: sdd-sync
description: Synchronize approved personal SDD rules and archive a verified change on an explicit sdd-sync request.
---

Check sdd-status for the intended change and successful verification. If stale or missing, stop for sdd-verify. Load ../sdd-impact/SKILL.md and run its complete analysis by default. Reuse a current report after checking its evidence. Do not skip consumer tracing. Stop for unresolved risks, missing consumers or an incomplete report.
Run sdd-sync once for the authorized change. It rechecks verification and impact against the current diff before merging rules and archiving. Report conflicts without overwriting user edits. Show the archive path and rule changes. Never commit or publish automatically.
```



### 怎样扩展而不增加日常命令

1. **换模板。**将[默认设计模板](../../templates/design.md)复制到业务项目的 `sdd/templates/design.md`，增加「数据迁移」等章节。CLI 优先读项目模板，已有变更不会被重写。新增必填校验要同步改 workflow.mjs。
2. **换测试栈。**在可信项目添加 `sdd/check.mjs`，按项目选择测试、构建或静态检查。非零退出阻止同步。不会把文档中的测试命令当作脚本自动运行。
3. **换宿主。**参考 [my-ai-infra 工具适配表](https://github.com/shanggqm/my-ai-infra/blob/c5fd4a21dd66a75e1b4d655420f76bf7cb7c7737/src/tool-adapters.mjs)，在[安装器](../../install-skills.mjs)增加宿主与目录映射。现有映射为 Codex → .agents/skills、Claude → .claude/skills、Qoder → .qoder/skills。不同宿主仍要验证加载和触发方式。
4. **加阶段。**例如在设计和任务之间加 review。增加 review.md 模板，在 workflow 中让 review 依赖 design、task 依赖 review。同步修改 sdd-continue、必填校验和测试。现版本约定首节点含增量、末节点为任务，适合线性流程。并行审批、跨领域合并需扩展引擎。

可选的 sdd/check.mjs · Node.js 项目示例：

```js
import { spawnSync } from 'node:child_process';
const result = spawnSync(process.execPath, ['--test'], { stdio: 'inherit' });
process.exitCode = result.status ?? 1;
```


### 四个工具分别贡献了什么

| 参考 | 借用的部分 | 在个人工具中的落点 |
| --- | --- | --- |
| OpenSpec | 存量、增量分离，按需求名称匹配规则，合并并归档。 | 改用稳定 ID 匹配，处理新增、修改、删除三种操作。当前规格按能力域维护。 |
| Superpowers | Systematic Debugging 的复现、对比、单一假设与最小验证。TDD 的红灯、绿灯、重构。 | 落实到 `bugfix.md` 的调查证据、`design.md` 的根因验证和 `task.md` 的实际测试记录。 |
| my-ai-infra | 工作流 Skill 组合与宿主适配表。 | 六个工作流 Skill 按需调用调试与 TDD，安装路径独立配置。 |
| Kiro | Feature 与 Bug Fix 分流，标准流程分阶段写需求、设计和任务，阶段间审阅。 | 先写 `requirements.md` 或 `bugfix.md`。确认后按架构、数据流、接口、数据模型、错误处理、单元测试策略写设计，再确认后写任务；批准任务才开始实现。 |


### 首版实现顺序与验收

[集成与单元测试](../../test/)已通过，八个 Skill 已做格式校验。在临时目录验证了 npm 命令启动、三个宿主的 Skill 文件写入和同名保护。实际宿主加载及系统断电恢复尚未验证。

1. **先跑通命令与单步接续。**实现 `sdd-new`、`sdd-fix`、`sdd-status`、`sdd-continue`、`sdd-verify`、`sdd-impact`、`sdd-sync`。验收创建时只生成一份稿、每次继续只确认当前版、下一稿生成失败可重试、查询进度时能看到待确认项和实现中的剩余任务。
2. **实现 Markdown 合并。**写规则块解析器，支持新增、修改、删除。用现有规格和两个变更验证未涉及的规则原样保留、同一规则并行修改会提示冲突。
3. **校验审阅与同步。**覆盖跳过审阅、上游改动导致确认失效、任务勾选不影响范围确认、项目检查失败及归档恢复。至少测一例 Feature 合回规格和一例普通 Bug Fix 只归档。
4. **用宿主验证实际体验。**让常用助手走完三次审阅，再跑一遍 Feature 和 Bug Fix 的红灯、绿灯和回归。确认状态查询不会替用户批准文档或推进阶段。

## 参考资料

- [OpenSpec 存量与增量规格](https://github.com/Fission-AI/OpenSpec/blob/7413e4142d8e1639f03dd718f654b771cc2b874d/docs/concepts.md)
- [Superpowers 系统化调试](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/systematic-debugging/SKILL.md)
- [Superpowers TDD](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/test-driven-development/SKILL.md)
- [Kiro Specs](https://kiro.dev/docs/specs/)
- [四个工具的参考机制](#四个工具分别贡献了什么)

[回到顶部 ↑](#)










