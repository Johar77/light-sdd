# Light SDD

面向 Codex 和 Claude Code 的独立轻量规格工作流。Node.js 22+，零运行时依赖。项目级安装采用普通文件，无需系统软链接权限。所有开发、测试、打包均在本目录完成。

## 环境要求

- Node.js 22 及以上（`package.json` 的 `engines`）。
- 一个已有的业务项目目录；省略 `--project` 时使用当前目录。
- 宿主为 Codex（读取 `.agents/skills/light-sdd`）或 Claude Code（读取 `.claude/skills/light-sdd`）。
- 安装只复制文件，不写全局配置、不注入项目规则；同级其他 Skill 保留。

## 安装

### 方式一：源码目录或 ZIP 直接运行

使用交付包时，先用 `Get-FileHash` 或 `sha256sum` 核对 SHA256SUMS，再解压到业务项目之外。进入解压后的 light-sdd 目录，或直接在本源码目录运行。将目标路径替换为已有业务项目。

```powershell
node bin/light-sdd.mjs --version
node bin/light-sdd.mjs install --host codex --project "E:\projects\demo" --dry-run
node bin/light-sdd.mjs install --host codex --project "E:\projects\demo"
node bin/light-sdd.mjs doctor --host codex --project "E:\projects\demo"
```

`--dry-run` 只预览，不创建文件。Claude Code 把 `codex` 换成 `claude`。

### 方式二：全局安装 CLI

先用 `npm run release:check` 产出 `dist/` 下的 ZIP、tgz 和 SHA256SUMS，再用本地 tgz 的实际路径安装，之后用 `light-sdd` 替代 `node bin/light-sdd.mjs`。全局安装 CLI 不会自动修改项目，仍需对每个项目执行 `install`。

```powershell
npm install --global "E:\github\sdd\light-sdd\dist\light-sdd-0.1.0.tgz"
light-sdd --version
light-sdd install --host codex --project "E:\projects\demo"
```

### 安装产物

| 路径 | 说明 |
|---|---|
| `.agents/skills/light-sdd/` 或 `.claude/skills/light-sdd/` | 受管副本，含清单 `light-sdd.install.json` |
| `.light-sdd/<host>/backups/` | 升级、卸载前的旧副本备份，编号为 `<sha256>-<8 位随机>` |
| `.light-sdd/<host>/install.lock` | 安装期间的互斥锁 |

建议把 `.light-sdd/` 排除出版本管理，备份可能含项目本地改动。

## 验证、升级、回退与卸载

```powershell
$cli = 'bin/light-sdd.mjs'
$project = 'E:\projects\demo'
node $cli doctor --host codex --project $project
node $cli upgrade --host codex --project $project --dry-run
node $cli upgrade --host codex --project $project
node $cli rollback --host codex --project $project --backup <doctor 返回的备份编号>
node $cli uninstall --host codex --project $project
```

- `doctor` 返回 `installed`、`available`、`healthy`、`upToDate`、`sha256` 和 `backups`；`healthy` 表示受管副本内容与清单一致，宿主实际发现和业务执行需单独验证。`healthy` 为 false 时退出码为 3。
- 升级时进入新版目录，把 `install` 换成 `upgrade`。已安装且不是最新时再次 `install` 会报错，改用 `upgrade`。
- 手工改过受管副本时默认停止。复核 `doctor` 输出的 `sha256` 和实际差异后，在 `upgrade`、`uninstall` 或 `rollback` 追加 `--expect` 与完整摘要。
- 未受管的同名目录、符号链接目录都不会被覆盖。
- 写入前校验旧目录并保存到 `.light-sdd/<host>/backups/`；普通失败自动恢复，强制中断后先核对现有目录、备份与锁的归属。
- 卸载不删除 `sdd/` 业务资料，可从卸载产生的备份再次 `rollback`。

## 在宿主中使用

在业务项目重新打开宿主并显式选择 light-sdd（Skill 声明 `disable-model-invocation`，仅在明确选择时执行）。例如“使用 light-sdd 修复搜索结果分页丢失问题，保持已有筛选规则”。

| 级别 | 处理方式 |
|---|---|
| L0 | 局部可逆小改动，直接实施并检查 |
| L1 | 会话内对齐约束和验收条件，按需更新规则 |
| L2 | 复杂或跨会话需求，维护一份 SPEC.md |
| L3 | 高风险变更，补设计审查、独立评审和实际回归 |

## 使用 light-sdd 进行开发

在业务项目里显式选择 light-sdd 后，按“定级 → 实施 → 验收”推进。L0/L1 只在会话内对齐和核实，L2/L3 走持久化协议并留下可复核产物。

### 入口与定级

| 入口 | 适用 | 产物 |
|---|---|---|
| init | 定位现有规则、构建测试入口和规格冲突 | 使用方式报告；仅明确要求写入时补最小索引 |
| review | 只读检查差异 | 问题清单（触发条件、证据位置、影响、建议）与未验证项 |
| spec | 核对目标模块规则 | 规则差异；确认规则、验证行为且有写入授权后更新 `sdd/specs/<module>.md` |
| explore | 目标或风险未知 | 证据、可选方案与待决事项，不实施 |
| feature / fix / refactor | 其余开发任务 | 按下方等级流程 |

用 `plan` 传入 `facts` 定级：

- `risk` 为 high → L3；`complex`、`resume` 或 `decision` 为真 → L2；`trivial`、`risk` 为 low、`ruleChange` 为假且 `kind` 为 feature → L0；其余 L1。
- L2/L3 持久化；`decision` 为真或 L3 必须有设计；L3 必须独立评审；`ruleChange` 为真必须同步模块规则。
- 返回 `clarify`（`risk` 为 unknown 或 `unclear`）先澄清，返回 `report`（explore）只报告，都不实施。
- 已有变更包时等级、同步和设计要求只能维持或升高，风险扩大先暂停实现并重新 `checkpoint`。

### L0 / L1 流程

| 步骤 | 做法 | 产物 |
|---|---|---|
| 对齐 | L1 写清目标、非目标、关键规则、必须保留的行为和可观察的验收条件；L0 目标唯一、可逆、规则不变，可直接动手 | 会话内的对齐结论 |
| 实施 | 复用项目原生编码与测试工具，做最小改动 | 代码与测试改动 |
| 核实 | 实际运行并观察结果，逐项核对验收条件 | 实际结果记录 |
| 报告 | 报告变更、证据和缺口 | 会话内报告 |

L0/L1 不建需求包、不写 `sdd/`，脚本可省略。fix 先复现并按证据验证根因，优先补会失败的回归测试再做最小修复；refactor 先固定公开接口、错误语义和可观察副作用，改动前后用相同输入对比。

### L2 / L3 完整流程与产物

| # | 步骤 | 命令 | 关键输入 | 产物 |
|---|---|---|---|---|
| 1 | 定级 | `plan` | `facts` | 无文件；返回 `level`、`persist`、`design`、`review`、`sync` |
| 2 | 建需求包 | `create` | `change`、`body` | `sdd/changes/<slug>/SPEC.md`，State 为 draft |
| 3 | 关键设计 | 人工撰写 | — | SPEC 决策段；需单独评审时拆出 `sdd/changes/<slug>/DESIGN.md` |
| 4 | 设计审查（L3） | 人工评审 | `contract`、`design`、`reviewer` | 审查 JSON 文件，`approval` 以 `{file, sha256}` 绑定 |
| 5 | 检查点 | `checkpoint` | `change`、`baseHash`、`facts`、`scope`、`approval` | SPEC 的 State 变为 implementing，验收索引写入 verification 骨架；缺审查时为 blocked、pending 为 `@design`；返回 `currentHash`、`contract` |
| 6 | 变更范围 | `discover` | `{}` 或 `ref` | 无文件；返回 `ref` 与 `files`，把 `ref` 存入 `scope.gitRef` |
| 7 | 基线 | `baseline` | `change`、`scope` | 无文件；返回基线摘要，测试前后各算一次 |
| 8 | 实施 | 原生编码与测试工具 | — | 代码与测试改动；L3 实施前必须已通过 `checkpoint` |
| 9 | 收集证据 | `collect` | `change`、`baseHash`、`facts`、`scope`、`tests` 或 `report`、`mapping` | `sdd/changes/<slug>/evidence/<sha256>.json`；SPEC 验收索引写入 verification |
| 10 | 独立评审（L3） | 人工评审 | `baseline`、`reviewer`、`implementer`、`independent`、`design`、`code` | 评审 JSON 文件与 `reviewHash` |
| 11 | 判定入库 | `record` | `facts`、`scope`、`change`、`verification`、`baseHash` | SPEC 的 State 更新为 rework、blocked、sync_pending 或 done，验收索引保留唯一 json 块；返回 `currentHash` |
| 12 | 规则同步 | `sync-preview` → `sync-apply`，或 `batch-preview` → `batch-apply` → `batch-resume` | `module`、`rules`；或 `change`、`baseHash`、`patches`、`revision` | `sdd/specs/<module>.md` 的规则行增删改；返回 `currentHash` 或 `batch` 的 completed、remaining、conflicts |
| 13 | 复核 | `inspect` | `change` | 无文件；返回 `state`、`pending`、`next`、`level`、`scope`、`batch` |

说明：

- 第 12 步仅在 `ruleChange` 为真时需要。`record` 返回 `sync_pending` 后才同步，同步完成再 `record` 或 `inspect` 一次才能到 done；`batch-apply` 会先写入同步计划再逐模块核验。
- `verification` 包含 `required`、`results`（每项含 `id`、`baseline`、`status`，PASS 还需 `evidence` 与 `sha256`）、`review`、`sync`，规则同步后补 `modules`。
- `scope` 包含 `files`、`environment`、`fixtures`，可选 `gitRef`；`files` 需列出所有受影响文件、锁文件和测试，包含删除和未跟踪项。
- `npm run demo` 是可运行的 L2 最小示例，可对照 [light-sdd-demo.mjs](scripts/light-sdd-demo.mjs) 查看每一步的真实输入。

SPEC 骨架（`create` 的 `body`，元数据必须出现在第一个二级标题之前，`Required` 与验收条件中的 AC 编号一一对应，State 为 draft，验收索引下不能已有 json 块）：

```markdown
# 名称检索

Change: search
State: draft
Source: self
Required: AC1,AC2

## 目标与范围

写明目标、非目标、规则和必须保留的行为。

## 验收条件

- AC1 忽略大小写检索指定文本。
- AC2 空搜索保留全部结果。

## 评审记录

## 验收索引
```

### 产物总览

| 路径 | 产生步骤 | 内容 |
|---|---|---|
| `sdd/changes/<slug>/SPEC.md` | `create`，随后 `checkpoint`、`collect`、`record` 更新 | 需求包：Change、State、Source、Required、目标与范围、验收条件、评审记录、验收索引（唯一 json 块） |
| `sdd/changes/<slug>/DESIGN.md` | 关键设计 | 方案取舍与兼容性、失败方式与回退、实施前审查结论；内容变化会使基线和设计审查失效 |
| `sdd/changes/<slug>/evidence/<sha256>.json` | `collect` | 最小证据：`baseline`、`cases`（`id`、`status`、`actual`）、`suiteFailed`、`runner` |
| 设计审查文件 | L3 设计审查 | `contract`、`design: clear`、`reviewer`；由 `approval` 以路径和 sha256 绑定 |
| 独立评审文件 | L3 独立评审 | `baseline`、`reviewer` 与 `implementer`（不得相同）、`independent: true`、`design: clear`、`code: clear`；由 `reviewHash` 绑定 |
| `sdd/specs/<module>.md` | `sync-apply`、`batch-apply`、`batch-resume` | 模块规则，首行 `# 模块名`，每条规则为 `ID 文本` |

### 恢复、升级与结项

- 跨会话恢复先 `inspect` 取最新 `baseHash` 和 `contract` 再继续；SPEC 变化后旧 `baseHash` 会以退出码 4 拒绝。
- 代码、SPEC 或 DESIGN 变化后旧基线失效，需要重新 `baseline`、`collect` 和 `record`。
- 批次同步中断后先 `inspect` 看 `batch`，修复锁或环境后用最新 `baseHash` 调用 `batch-resume`，已完成模块自动跳过。
- 写入使用同名 `.lock` 和临时文件；出现冲突保留现场，重新读取并预览。
- 状态按 draft → implementing → verifying 推进：rework 先修复，blocked 补证据或审查，sync_pending 核对模块，done 才可结项。
- 未通过或未验证不能结项，不自动提交、推送或发布。

## 业务工作流命令

进入业务项目根目录，用安装后的脚本执行命令，stdin 输入单个 UTF-8 JSON，路径相对项目根并使用 `/`。也可以用独立 CLI 的同名子命令（此时不带额外参数）。L0/L1 可在会话中逐项核实，省略脚本。

```powershell
$check = '.agents/skills/light-sdd/scripts/check.mjs'
'{"kind":"fix","risk":"normal","complex":false,"unclear":false,"trivial":false,"resume":false,"ruleChange":false,"decision":false}' | node $check plan
'{"change":"search"}' | node $check inspect
```

| 命令 | 作用 | 关键输入 |
|---|---|---|
| `plan` | 路由定级 | `facts` |
| `create` | 创建 L2/L3 变更包 | `change`、`body` |
| `discover` | 从 Git 根读取变更与未跟踪文件 | `{}` 或 `ref` |
| `checkpoint` | 设计审查检查点 | `change`、`baseHash`、`facts`、`scope`、`approval` |
| `baseline` | 计算证据基线 | `change`、`scope`，或 `required` |
| `collect` | 运行或导入测试生成证据 | `change`、`baseHash`、`facts`、`scope`、`tests` 或 `report` |
| `verdict` | 判定状态 | `facts`、`scope`、`change`、`verification` |
| `record` | 把判定状态与验收索引写入 SPEC | 同 `verdict`，加 `baseHash` |
| `inspect` | 复核当前状态与下一步 | `change` |
| `sync-preview` / `sync-apply` | 单模块规则预览与写入 | `module`、`rules`，写入再加 `baseHash`、`nextHash` |
| `batch-preview` / `batch-apply` / `batch-resume` | 多模块同步计划、写入、断点恢复 | `change`、`baseHash`、`patches`，写入再加 `revision` |

- `facts` 的 `kind` 为 feature、fix、refactor、explore；`risk` 为 low、normal、high、unknown；`unclear`、`complex`、`resume`、`trivial`、`ruleChange`、`decision` 为布尔值。
- `change` 即目录名，只允许小写字母、数字和连字符。`sdd/changes/<slug>/SPEC.md` 是恢复入口，`sdd/specs/<module>.md` 保留已确认的模块规则。
- `inspect` 需要已创建变更。状态按 draft → implementing → verifying 推进，rework 先修复、blocked 补证据、sync_pending 核对模块、done 方可结项。
- `record` 即使返回 3 也可能已写入未通过的状态，复用新的 `currentHash` 或再次 `inspect`。
- 证据必须是真实测试结果或可复核观测，`PASS` 需附 `evidence` 相对文件名与 `sha256`；缺失、跳过、失败或基线变化都不能通过。
- 规则同步只纳入已确认且已验证的变化，`null` 表示删除该条规则，模块文档首行必须是 `# 模块名`。
- 不自动提交、推送或发布。

退出码：0 成功，2 参数或输入错误，3 待处理结果或安装异常，4 版本冲突，5 底层文件错误。

## 源码开发

- npm test 运行单元与集成测试。Git 变更识别测试需要 Git。
- npm run demo 在临时项目演示检索功能和旧证据失效。
- npm run release:check 运行测试、演示、构建和隔离安装验收。需要 npm、tar 和 Python 3 标准库。输出 dist/ 下的 ZIP、tgz 和 SHA256SUMS。不会发布。
- scripts/light-sdd-probe.mjs 可选择发起真实模型评测，会消耗宿主额度，不随自动测试运行。

日常使用只需 bin、skills 和 package.json。业务项目中的 sdd/ 保存变更与规则，.light-sdd/ 保存安装备份。

[安装、升级、回退及验收指南](docs/guide.md) · [变更记录](CHANGELOG.md) · [工作流定义](skills/light-sdd/SKILL.md)
