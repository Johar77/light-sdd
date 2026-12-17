# Change impact

## 1. Overview
Change: readable-task-evidence
Branch: main
Baseline: 51959ad847f3c6349456f116223a931fda1e7cd5
Snapshot: b8632e7846713407509fd66d704c7202be7cc10f5a02ac84895f995678363930
Services: Light SDD 本地 CLI 建稿、宿主 Skills、Markdown 阅读和退款演练。
Summary: 新建任务的 Evidence 将 Verdict 移到首项，七个字段各自成段。执行和审查按首行摘要、命令集中记录和列表明细写入，退款样例展示填写结果。

## 2. File inventory
| Module | File or class | Type | Change | Backward compatible |
| --- | --- | --- | --- | --- |
| examples | examples/refund/sdd/archive/2026-12-15-refund-page-reset/task.md | Modified | 用中文字段、空行和列表呈现同一退款修复结果，供读者、演练和缺陷集成夹具使用 | yes |
| skills | skills/sdd-apply/references/tdd.md | Modified | 指导执行阶段写结果摘要、集中记录可复跑命令、保留字段分段 | yes |
| skills | skills/sdd-continue/SKILL.md | Modified | 指导其功能建稿和缺稿补齐入口保留模板字段顺序与段落 | yes |
| skills | skills/sdd-fix/SKILL.md | Modified | 指导缺陷建稿保留模板字段顺序与段落，供后续填值 | yes |
| skills | skills/sdd-verify/SKILL.md | Modified | 指导补齐覆盖、审查和裁决，命令及详细结果各有记录位置 | yes |
| templates | templates/task.md | Modified | 调整默认任务模板的裁决位置、段落分隔和字段提示 | yes |
| test | test/integration.test.mjs | Modified | 加强临时仓库默认模板和填入命令明细后的 CLI 验证断言 | n/a |

基线对整个工作区的净差异为上述七个修改。Git 暂存区为空，七个修改均在工作区。未跟踪项是本变更的三份稿件及影响报告，均处于快照排除范围。核对未发现混入的其他交付文件。

## 3. Impact analysis
For each changed contract, identify every consumer, evidence and coordinated upgrade. Use one row per consumer and contract. For unchanged surfaces, state why.

| Surface | Changed | Contract or reason | Consumer | Evidence | Coordinated change |
| --- | --- | --- | --- | --- | --- |
| API contract | no | CLI 命令、参数、建稿入口和 Evidence 校验接口沿用原契约 | Light SDD 终端用户、宿主编码助手及集成测试 | `src/cli.mjs`、`src/change.mjs`、`src/workflow.mjs` 与 `src/delivery.mjs` 的调用链和集成用例 | 用现有入口继续建稿、填值和验证 |
| Table schema | no | 任务和验证账本存储于本地 Markdown 和 JSON，此次交付差异集中在文本、示例及测试 | CLI 状态账本、退款内存夹具 | `src/change.mjs` 的账本路径、`src/delivery.mjs` 的文档快照、退款演练的临时仓库 | 沿用现有读写和验证流程 |
| Message format | no | HTTP、RPC 和 MQ 无交付面。Markdown 展示变更保留七个字段、现有别名和 Verdict 值 | Markdown 阅读者、Evidence 校验器、退款演练与集成夹具 | `src/markdown.mjs` 和 `src/workflow.mjs` 按现有标签取值，验证阶段直接跑过新旧样例 | 旧记录继续按现有契约读取，新记录采用分段版式 |
| Configuration | no | 项目模板覆盖、检查脚本路径和宿主安装约定沿用现有配置 | 使用项目覆盖模板的仓库、Codex、Claude、Qoder | `src/files.mjs` 的覆盖优先级、`src/delivery.mjs` 的检查脚本入口和 `src/skill-bundle.mjs` 的宿主映射 | 通过常规发布更新默认模板和同包技能 |

### Callers

- 建稿用户从 `sdd-fix` 或 `sdd-continue` 进入。`Change.display()` 在缺稿时经 `template()` 选择项目覆盖文件或内置模板，写出 `task.md`。现有草稿由该路径保留。阅读者消费 Markdown 段落，执行助手和审查助手分别消费 TDD 与审查指引填值。
- `sdd-verify` 和 `sdd-sync` 通过 `deliver()` 调用 `evidence()`。现有行首字段解析接受旧记录和新记录。验证快照继续由差异、三份稿件和项目检查脚本组成。
- 退款演练从日期目录读取示例稿以执行红绿灯演示。缺陷集成用例经 `test/project.mjs` 的 `sample()` 读取完整归档样例，再走真实的验证和同步路径。README 和退款示例索引面向人工阅读。变更闭环从本地文件到 CLI 和预览，未涉及网络服务调用。

### Dependencies

`src/package.mjs` 将技能与模板纳入同一发行包的指纹。`src/skill-bundle.mjs` 读取技能正文及参考文件，由 `manageSkills()` 分发给 Codex、Claude、Qoder。更新内容通过现有安装路径消费。Node 测试和 CommonMark 审查探针用于验证结果，生产包继续使用现有依赖集。

### Data

默认模板移动既有字段并增加段落边界，存量文档继续按既有字段和别名解析。退款样例保留 RF-001 和 RF-002 的红绿灯、覆盖及回归结果。没有需回填的生产数据或业务规格增量，旧记录可直接保留。

### Configuration and deployment

发布维护者可沿现有打包及宿主技能刷新路径一并发布默认模板和指引。在使用项目级 `sdd/templates/task.md` 的仓库，先按覆盖优先级核对实际生效模板。当前仓库无项目级 `sdd/check.mjs`，同步门禁使用验证快照和影响报告。

### Non-functional impact

影响集中于本地文档可扫读性。相同字段内容的 CommonMark 渲染从一个段落变为七个段落。新布局复用既有的读写、校验和版本绑定流程，无额外后台任务、外部调用或权限动作。

## 4. Compatibility and rollback

历史与新版 Evidence 均经现有校验器验证。项目模板覆盖继续生效，部署期间允许各宿主在正常版本刷新周期内升级。不需要数据迁移或双写。如果默认模板或宿主技能在打包后出现回归，由发布维护者通过现有安装路径恢复上一发行包，再验证新建任务和旧记录读取。

## 5. Regression scope

- 在 `E:/github/sdd/light-sdd` 使用 Light SDD 0.5.0、基线 `51959ad`、Node 24.19.0 执行 `node --test --test-name-pattern "English templates|template failure|host installation|Bug Fix|Feature" test/integration.test.mjs`，退出码 0。五项检查覆盖模板分段及校验、项目覆盖优先级、宿主技能装载和新功能与缺陷交付。
- 同目录执行 `node examples/refund/replay.mjs`，退出码 0。标准筛选由 1/2 转为 2/2，快捷筛选由 2/3 转为 3/3，两次预期失败均为页码 4 与 1 的差异。夹具只有本地内存数据。
- 同快照的验证记录包含 `npm.cmd run verify` 退出码 0、37 项测试通过，以及隔离基线模板失败和当前模板通过的对照。CommonMark 和字段校验的实际观测见同目录的 `task.md`。CLI 和宿主技能维护者负责建稿及安装回归，退款示例维护者负责样例结果。

## 6. Risk and rollout
Risk: Low
Rollout: 本次同步归档现有已验证快照。后续沿常规发行流程打包模板和宿主技能，以默认建稿七段和旧记录继续通过作为发布检查。
Fallback: 若同包发布后默认模板被错误覆盖或校验出现回归，保留已存在稿件，按上一发行包恢复模板和技能后重跑集成用例。
Metrics: 默认模板首项为 Verdict、七个字段各占一段。目标集成用例和演练失败数为零，旧记录继续通过校验。

P2 文档留项见 [本次审查](task.md#evidence)。设计文档的 Markdown 和 HTML 仍嵌入基线版式，更新实际模板后放大了两处复制入口之间的理解成本。复制旧示例会恢复长段落，但旧格式可以校验，正常建稿和演练已通过，因此不阻塞归档。后续将设计样例指向实际模板，或同步两个内嵌片段并复查复制后的渲染。
