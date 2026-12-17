# Light SDD

个人单仓库的规格驱动开发工具。开发者审阅需求、设计和任务，编码助手负责正文、调试、实现与审查。CLI 记录版本、计算 Git 差异、校验证据并归档。

[设计文档](docs/design/sdd-lite-design.md) · [退款示例](examples/refund/README.md) · [英文模板](templates/) · [工作流 Skill](skills/)

## 安装

需要 Node.js 22 及以上版本和 Git。运行时只使用 Node.js 内置模块。以下命令在 PowerShell 中执行。

在源码目录运行安装器。它先打包、离线试装并测试建稿，再安装到 npm 全局前缀。Windows 默认位置有失效链接时，安装器会提示并改用当前用户的独立目录。可先用 `node install.mjs --dry-run` 预览。

Windows 如需把独立命令目录加入持久用户 PATH，可执行 `node install.mjs --prefix "$env:LOCALAPPDATA\light-sdd" --add-path`，重新登录或刷新终端环境后验证。只有本工具追加的专用 PATH 项在卸载时自动清理。

```powershell
node install.mjs
sdd --version
sdd setup --host codex
sdd doctor --host codex
```

个人使用可在任意目录执行 setup。项目独立接入可直接执行 init；已有用户级入口时加 `--local` 明确选择项目副本。可选 `--guide` 为项目 AGENTS.md 添加审阅引导。多个宿主以逗号分隔，默认共享 .agents 中的目录，无法创建链接时回退到副本，也可在首次接入时加 `--copy`。在宿主的技能列表确认加载，Codex 可选择 `$sdd-new` 或 `$sdd-status`。

```powershell
sdd init --host codex,claude,qoder --guide --local
sdd doctor --host codex,claude,qoder --json
```

| 参数 | 项目内安装位置 |
| --- | --- |
| `codex` | `.agents/skills/` |
| `claude` | `.claude/skills/` |
| `qoder` | `.qoder/skills/` |

兼容入口 `node install-skills.mjs codex` 仅复制文件，遇到重名会停止。旧版或其他来源的同名文件不会自动接管。用 `sdd init --adopt` 或 `sdd setup --adopt` 可认领与当前发行版逐字节一致的文件。管理命令的清单和恢复记录在用户目录的 `.light-sdd/`。宿主未发现技能时，检查 doctor 输出的真实路径并重新加载会话。

## 更新与卸载

以下为独立命令示例。先用 `--dry-run` 查看目标。CLI 支持本地源码目录和 tgz 包，更新前备份旧包。Skill 按作用域单独刷新。卸载时先清理需要移除的宿主入口，再移除 CLI。用户修改过的受管文件会被保留并报告冲突。

从缺少 `sdd-apply` 的 0.3.0 升级时，在新版源码目录运行 `node install.mjs`。原来使用独立安装目录时，传入同一个 `--prefix`。CLI 升级后，在每个已接入的作用域运行 `sdd update --skills --scope user` 或 `sdd update --skills --scope project`，一次刷新该作用域的所有宿主。安装器会移除未修改的受管 `sdd-debug` 和 `sdd-tdd` 入口，并报告需要处理的本地副本。刷新 Codex 会话后可检查技能选择器是否显示 `sdd-apply`。

```powershell
sdd update --from E:\github\sdd\light-sdd --dry-run
sdd update --from E:\github\sdd\light-sdd
sdd update --skills --scope user --host codex
sdd update --skills --scope project --host codex,claude,qoder
sdd uninstall --skills --scope project --host codex,claude,qoder
sdd uninstall --skills --scope user --host codex
sdd uninstall
```

## 一次变更

工作流命令从当前目录向上定位 Git 工作树根目录，首次建稿时在该根目录下创建 `sdd/`，稿件写入 `sdd/changes/<name>/`。多仓库父目录下请指定目标，例如 `sdd-new refund-filter --project .\light-sdd`。非 Git 项目可用 `--project` 显式指定根目录，首次建稿时同样会创建 `sdd/`。验证和归档需要 Git 提交。报告统计完整工作区差异。

| 你执行的操作 | 助手或开发者完成的工作 |
| --- | --- |
| `sdd-explore`（Skill，无命令） | 需求还有实质歧义时先与用户澄清：一次一个聚焦问题，先查后问，决策只留在对话里，不创建也不修改任何文件。`sdd-new` 建稿前会加载它。 |
| `sdd-new refund-filter` | 澄清需求后只创建 [requirements.md](templates/requirements.md) 首稿，并展示假设、验收条件和未决问题。 |
| `sdd-fix refund-page-reset` | 一次创建 [bugfix.md](templates/bugfix.md)、[design.md](templates/design.md) 和 [task.md](templates/task.md)。按系统化调试调查复现、模式对比、单变量假设实验，再写根因验证、修复设计和任务。 |
| `sdd-continue` | 功能确认需求首稿，一次生成设计与任务。修复没有待确认稿，只补齐缺失稿件并展示待审内容。 |
| `sdd-apply` | 校验稿件和已展示版本，登记审批并列出当前批次。编码助手并行处理独立任务，每项按 [TDD 指引](skills/sdd-apply/references/tdd.md) 执行红灯、绿灯、重构和回归。 |
| `sdd-verify` | 对照规则、代码和测试做审查，填写任务证据，检查当前版本。 |
| `sdd-sync` | 再次执行项目检查，自动检查 [impact.md](templates/impact.md)，合并规格，移入归档。 |

`sdd-status` 显示阶段、已有确认、待审阅路径、版本摘要和下一步。修稿时显示有变化的章节和短摘录，正文直接打开路径阅读。开工后列出剩余任务。`sdd-status --all` 列出变更，`status`、`continue`、`apply`、`verify`、`impact` 和 `sync` 都可用 `--change <name>` 明确指定目标。指定目标不会切换默认变更。验证和影响分析仍使用整个 Git 工作树的差异，同时实现不同变更时应使用不同的工作树。

**需求澄清**　助手执行 `sdd-new` 前先澄清需求：只有会影响范围、对外可观察行为、兼容性或验收标准的歧义才必须追问，小细节自行假设并写进草稿。澄清不等于批准，草稿仍由人确认。

**终端操作**　CLI 生成待填写的模板。填好功能首稿后运行 `sdd-status`，打开对应文件审阅，再运行 `sdd-continue` 确认并生成设计与任务。设计和任务填好后，再运行 `sdd-status` 并审阅，最后运行 `sdd-apply`。两个审批入口都拒绝未展示的版本，稿件变动后先重新运行 `sdd-status` 并审阅。中断后可以再次运行 `sdd-apply` 继续未完成的任务。

**apply 的完整性校验**　缺文档、缺标题、残留模板占位符、缺章节或正文为空都拒绝开工。首稿还要有 `Domain`、非空增量段和唯一规则 ID，`REMOVED` 规则要有 `Reason:`，修复要有 `Related rules:`。任务至少一个复选框，且只能写在 `Tasks` 章节。章节正文、任务条目和规则正文不能是 `TBD`、`unknown`、`待确认` 等未完成值。`Evidence` 正文在开工前不要求填写。校验会一次列出全部问题，任一不通过则不登记任何审批。

**修订和中断**　修改已批准的范围会撤销相关审批及开工授权，保留已有文件。勾选任务和追加证据可以继续沿用原授权。若稿件生成失败，修复原因后再次继续即可补建。范围变动后先重新审阅，再运行 `sdd-apply` 重新校验并批准。

**一页纸修复**　`sdd-fix <name> --quick` 只生成 `bugfix.md`，在一页里记录复现、预期、保留行为、根因、最小修复、任务和证据。仍需审阅、TDD、验证和影响检查。该流程适用于 `Low` 风险、无规格增量且四类契约均无变化的修复。超出范围时运行 `sdd-continue --standard --change <name>`，保留调查和修复说明，将任务及证据移到 `task.md`，再补齐 `design.md` 并重新审阅。

## 按依赖分批实现

规划助手根据设计、文件改动和前后依赖，把实际批次写在 [task.md](templates/task.md) 的 `Notes` 之后、`Evidence` 之前。审阅时可直接核对任务编号和批次。下面的退款筛选示例中，前后端共用接口契约，分别实现后再联调。

````markdown
# Implementation Plan: 退款状态筛选

## Overview

在退款列表按状态筛选，切换状态后回到第一页。

## Tasks

- [ ] 1. 定义筛选契约
  - [ ] 1.1 定义筛选参数和默认状态
    - 在 `shared/filter.ts` 定义状态枚举，验证缺省时返回全部状态。
    - _Requirements: RF-001_

- [ ] 2. 实现列表筛选
  - [ ] 2.1 按状态查询退款
    - 在 `server/list.ts` 应用状态条件，验证无匹配记录时返回空列表。
    - _Requirements: RF-001_

  - [ ] 2.2 切换筛选时重置页码
    - 在 `web/filter.tsx` 更新筛选控件，用模拟接口验证请求参数。
    - _Requirements: RF-002_

- [ ] 3. 联调与回归
  - [ ] 3.1 验证筛选和翻页
    - 在 `test/filter-flow.test.ts` 验证切换状态回到第一页，普通翻页仍可用。
    - _Requirements: RF-001, RF-002_

## Notes

两个实现都依赖 1.1 的接口定义，2.2 使用模拟接口，可以与 2.1 同时进行。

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

<!-- 此处省略模板中的七项验证记录 -->
````

- `sdd-status` 在审阅时预览 `1.1 → 2.1 + 2.2 → 3.1`。每个可执行任务在图里出现一次，父任务只用于分组。修改任务、备注或批次需要重新审阅。
- `sdd-apply` 按批次顺序执行。同批任务由[主助手](skills/sdd-apply/SKILL.md)核对文件和测试环境，宿主支持时并行派发子代理。主助手统一回归，记录证据并勾选完成的子任务，子任务全部完成后勾选父任务。
- 发生中断时再次运行 `sdd-apply`，从当前批次未完成的任务继续。旧版无依赖图的清单和默认快速修复沿用串行流程。

## 验证与影响分析

1. 在 `task.md` 的 `## Evidence` 中填写真实的 `Command`、`Red`、`Green` 和 `Regression`。审查时填写 `Coverage`、`Code review` 和 `Verdict`。未通过写 `BLOCKED`，全部通过写 `PASS`。
2. 如有项目检查入口 `sdd/check.mjs`，验证和同步都会用当前 Node 执行该脚本，参数是变更名。退出码非零或运行期间文档、代码变化时停止。只在信任该项目脚本时执行。命令记录中的文本不会被执行。
3. 只有显式运行 `sdd-impact` 或 `sdd-sync` 才会创建或刷新影响报告。快照变化时先备份旧稿，再复用可保留的文件说明、契约、消费方和交付结论。新增文件需补填，变动文件会标记复核，已不在差异中的文件从新清单移除。复核后替换占位符，并在 `Review` 字段记录本次复核结论。
4. 逐文件填写模块、说明与兼容性（yes / no / N/A）。对接口、表结构、消息、配置四类契约逐项申明变化。每个变化项按消费方逐行填写使用方、证据和联动决策。High 风险需有兜底和观察指标。
5. 验证结果绑定三份文档、检查脚本和 Git 差异。后续改动需要重新验证。影响报告本身可以补充，不会因此失效。

独立分析时无须启动 SDD 流程。无活动变更时 `sdd-impact` 使用 HEAD，已有活动变更时用 `sdd-impact --standalone`。指定基线提交也会写入独立报告 `sdd/impact.md`。

```powershell
$base = git merge-base HEAD main
sdd-impact $base
```

有活动变更时，默认从新建时的 Git 提交比到工作区，纳入净差异和非忽略的未跟踪文件。重命名按删除与新增两行统计。排除 `sdd/changes/`、`sdd/archive/`、`sdd/.local/` 和 `sdd/impact.md`。验证与影响分析需在有提交的仓库根目录执行。

## 存储与扩展

- `sdd/changes/<name>/` 存放三份规划文档和影响报告。同步后移入 `sdd/archive/YYYY-MM-DD-<name>/`。不执行 Git 提交和推送。
- `sdd/specs/<domain>/spec.md` 为存量规格。变更只涉及一个域，使用稳定 ID。新增写 `## ADDED`，修改写 `## MODIFIED` 和完整替换规则，删除写 `## REMOVED` 和 `Reason:`。仅修复行为的 Bug 不必写增量。同步时拒绝覆盖被并行改动的规则。
- `sdd/.local/` 默认被 Git 忽略，保存审阅摘要、规格快照和当前变更。请保留此目录。命令异常中断留下锁时，先确认没有其他操作在执行，再清理 `sdd/.local/lock`。
- 将默认 [模板](templates/) 复制到项目的 `sdd/templates/` 同名位置可覆盖默认内容。保留必填标题和字段。阶段依赖在 [workflow.mjs](src/workflow.mjs)，宿主路径在 [skill-bundle.mjs](src/skill-bundle.mjs)。
- CLI 检查结构与版本，不能证明批准者身份、真实 TDD 时序、语义覆盖或外部消费方完整性。普通归档移动失败时会恢复规格，系统断电不提供跨文件事务保证。

## 本地开发

```powershell
npm.cmd test
npm.cmd run demo
npm.cmd run verify
```

测试使用独立临时 Git 仓库。完整检查同时运行自动化测试和退款示例的两轮红绿灯重放。
