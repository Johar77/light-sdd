
# 安装、运行路径与 Skill 加载机制

> LIGHT SDD　/　设计提案　·　待审阅
>
> 个人开发建议安装一次 CLI，用 setup 为当前用户接入编码助手。需要团队共享或固定版本的仓库可单独 init。每次执行前确定目标仓库，更新和卸载时按安装记录处理文件。
>
> 设计提案 · 待审阅　/　2026 年 12 月 16 日　/　基线 0.2.0 · 252be5e

**目录**

- [现状与目标](#一次请求为什么跳过了需求审阅)
- [三个项目对照](#三个项目如何把工具交给宿主)
- [安装与初始化](#个人多仓库共用项目按需接入)
- [路径解析演示](#从哪里执行文件就应该写到哪里吗)
- [命令与 Skill](#终端命令和对话请求如何汇合)
- [更新与恢复](#按实际安装位置更新保留本地修改)
- [卸载与数据归属](#让每次卸载都有明确边界)
- [诊断与验收](#如何证明从安装到首稿都能用)


## 一次请求为什么跳过了需求审阅

在 `E:\github\sdd` 对话里输入带反引号的 `sdd-new` 后，助手直接修改了代码。随后在临时仓库验证 CLI，首稿也留在了临时仓库。这涉及三个独立环节。

| 环节 | 本机证据 | 设计要求 |
| --- | --- | --- |
| 命令发现 | 早期会话缺少安装目录。复查时 PowerShell 已能解析到 `%LOCALAPPDATA%\light-sdd\sdd-new.ps1`。 | 同时显示当前进程 PATH、持久 PATH 和实际命中的入口。支持绝对路径诊断。 |
| Skill 发现 | npm 包含 skills/，本次会话技能清单、用户和项目的技能目录均未发现 sdd-new。助手也未主动读取规则。 | 接入后展示实际文件和调用方法。区分文件已写入、宿主已发现、会话已执行。 |
| 文件落点 | 当前 create() 通过相对路径写入，safe() 以 process.cwd() 为界；没有 .git 也能创建首稿。 | 先确定目标根，再创建锁和草稿。成功输出绝对路径，失败提示可执行的纠正命令。 |

以下内容记录了安装与宿主接入的设计。各业务变更的需求、设计与任务批准仍由其工作流记录管理。

> **版本说明**　0.2.0 是设计基线。0.3.0 加入 `sdd` 管理入口、`--project` 和 `sdd-status` Skill。实际命令和参数见[使用说明](../../README.md)。


## 三个项目如何把工具交给宿主

| 本地版本 | 实现与证据 | Light SDD 取舍 |
| --- | --- | --- |
| [OpenSpec](../../../OpenSpec/docs/supported-tools.md)<br>7413e41 | [工具配置](../../../OpenSpec/src/core/config.ts)将 Codex 指向 .agents。[更新逻辑](../../../OpenSpec/src/core/update.ts)识别全局和项目资源，[共享安装器](../../../OpenSpec/src/core/shared/shared-skill-install.ts)按目标计算写入与清理。 | 采用 init、明确作用域和宿主对应的调用示例。保留轻量目录，首版按当前项目刷新。 |
| [Superpowers](../../../superpowers/.codex-plugin/plugin.json)<br>22f0b46 | Codex 插件声明 ./skills/，此版本 manifest 的 hooks 为空。[Hook 配置](../../../superpowers/hooks/hooks.json)与[启动脚本](../../../superpowers/hooks/session-start)展示了在支持的宿主中注入 using-superpowers 的做法。 | 先提供可显式发现的 Skill 和简短项目引导。按宿主验证 Hook 后再选择接入，禁止将启动提示视为审批。 |
| [my-ai-infra](../../../my-ai-infra/docs/usage.md)<br>c5fd4a2 | [setup](../../../my-ai-infra/src/store.mjs)记录全局目标与摘要，写入前备份。[项目同步](../../../my-ai-infra/src/project.mjs)处理本地冲突，[发现逻辑](../../../my-ai-infra/src/discovery.mjs)给出宿主提示。 | 采用清单、内容摘要、冲突保留和恢复记录。每个作用域保留一份正文，其他宿主优先使用相对目录软链接，必要时回退到副本。 |

比较依据为同一工作区的源码快照。上表链接依赖三个同级仓库。原始实现可从 [命令清单](../../package.json)、[安装脚本](../../install-skills.mjs)、[分发入口](../../src/cli.mjs)、[文件操作](../../src/files.mjs) 和 [Git 基线](../../src/git.mjs) 对照阅读。


## 个人多仓库共用，项目按需接入

个人开发优先选 `sdd setup --host codex`。跨项目复用 Skill 时，每个仓库仍独立保存需求和审批。[对比 setup 与 init](#setup-和-init-如何选择) · [查看版本更新规则](#skill-版本与内容校验)

建议新增单一管理入口 `sdd`，保留全部 `sdd-*` 工作流命令。安装前检查 Node.js ≥ 22、npm、Git、目标目录权限及同名命令。遇到其他工具占用 sdd 时列出所有路径并停止，允许使用完整入口路径。

`检查运行环境` → `打包私有源码` → `安装 CLI` → `选择宿主与范围` → `验证一次会话`

### 本机安装示例 · PowerShell

下例前半段使用现有 npm 能力，示例前缀沿用本机目录。正式安装器应为每次打包创建独立临时目录，逐步检查退出码，并在失败后停止。当前包为 private，默认采用本地发布物。避免依赖跨盘目录链接。

```powershell
$source = 'E:\github\sdd\light-sdd'
$prefix = Join-Path $env:LOCALAPPDATA 'light-sdd'
Set-Location -LiteralPath $source
$stage = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid()))
$archive = npm.cmd pack --silent --ignore-scripts --pack-destination $stage.FullName
if ($LASTEXITCODE -ne 0) { throw '打包失败' }
npm.cmd install -g --ignore-scripts --prefix $prefix (Join-Path $stage.FullName $archive)
if ($LASTEXITCODE -ne 0) { throw '安装失败' }
& "$prefix\sdd-new.cmd" --help
```

默认 npm 前缀可写且已在 PATH 时优先复用。自定义前缀先检查当前和用户 PATH，按规范化路径去重，仅在用户选择持久配置时追加并记录归属。老进程可用完整路径，新会话再用 Get-Command -All 核对解析顺序。

### 当前可用的项目接入

```powershell
Set-Location -LiteralPath 'E:\github\sdd\light-sdd'
node .\install-skills.mjs codex
Get-Item .\.agents\skills\sdd-new\SKILL.md
```

脚本从自身所在目录读取八份 Skill，写入调用目录。已有同名文件会触发预检失败。用在其他仓库时，先进入目标根目录，再以绝对路径调用该脚本。

### 提议的接入方式

| 入口 | 范围与行为 | 成功依据 |
| --- | --- | --- |
| `sdd init --host codex` | 默认项目级。解析根目录，在项目内建立独立的 Skill 基准目录及宿主入口；可选 --guide 写入带边界的引导段。 | 列出写入、复用、冲突及下一步调用示例。再次运行相同输入应零写入。 |
| `sdd setup --host codex` | 显式选择用户级，放到用户主目录的 .agents/skills，适合多仓库个人使用。 | 无需业务仓库。报告可能出现的同名项目副本。 |
| `sdd doctor` | 只读检查程序、根目录与 Skill。支持 --host、--project 和 --json。 | 分别显示每一层的证据与修复方式，不创建 sdd/.local。 |
| `sdd --version` | 从实际运行包读取版本和构建摘要。 | 可区分相同版本号的不同本地包。 |


## 从哪里执行，文件就应该写到哪里吗？

明确区分调用目录、安装位置、源码目录、用户主目录和目标项目。以此工作区为例，`E:\github\sdd` 是多个仓库的父目录，Light SDD 自身的变更应写到 `E:\github\sdd\light-sdd` 内。

切换启动位置时，拟议行为预览（离线示意，仅展示路径；假设变更名可用，实际同名首稿已存在时应提示查看状态）：

| 启动位置 | 执行命令 | 结果 |
| --- | --- | --- |
| 仓库根目录 `E:\github\sdd\light-sdd` | `sdd-new lifecycle-check` | 项目根 `E:\github\sdd\light-sdd`；首稿路径 `E:\github\sdd\light-sdd\sdd\changes\lifecycle-check\requirements.md`。 |
| 仓库 src 子目录 | `sdd-new lifecycle-check` | 同上，项目根解析为 `E:\github\sdd\light-sdd`。 |
| 多仓库父目录 `E:\github\sdd` | `sdd-new lifecycle-check` | 停止执行：当前目录不在 Git 工作树内。纠正方式：明确指定 `--project .\light-sdd`。 |
| 多仓库父目录 + 显式指定项目 | `sdd-new lifecycle-check --project .\light-sdd` | 项目根 `E:\github\sdd\light-sdd`；首稿路径同上。 |
| 临时仓库 `%TEMP%\check-light-example` | `sdd-new lifecycle-check` | 项目根为临时仓库自身，首稿写入该仓库。仅用于隔离测试；若目标为 Light SDD 源码库，助手应在执行前停止。 |

| 路径 | 解析规则 |
| --- | --- |
| 调用目录 C | 启动时保存 cwd。命令行传入的 --project、--from 和包路径均相对 C 解析一次，之后传递绝对路径。 |
| 包根 B | 由模块 URL 定位，读取 B/templates、B/skills 和 package.json。npm 前缀根据真实入口、包归属与命令垫片交叉确认。 |
| 项目根 P | 显式 --project 优先，必须指向对应仓库顶层。否则运行 `git -C C rev-parse --show-toplevel`，使用当前工作树的实际顶层。禁止扫描子目录猜测目标。 |
| 用户根 H | 通过系统用户主目录定位。用户级受管记录位于 `H/.light-sdd/`，与项目状态分开。用户目录和包目录均不作隐式项目回退。 |
| 业务文件 | `P/sdd/changes/<name>/requirements.md`、`P/sdd/.local/active`、`P/sdd/specs/` 和 `P/sdd/archive/`。模板优先 `P/sdd/templates/`，缺失时读 `B/templates/`。 |

### 执行顺序和边界

1. 先处理帮助、版本和纯安装命令。业务命令先解析 P，再获取 P 下的锁，所有读写和 Git 子进程共享 P。建议在 CLI 入口统一切换一次工作目录，复用现有相对路径实现。
2. 非 Git 且没有显式项目时停止，提示 `sdd-new lifecycle-check --project .\light-sdd`。非 Git 项目可显式指定根目录，首稿命令会在该根目录下首次创建 `sdd/` 并生成文档。状态查询可在首次建稿前执行。验证和同步仍要求有效提交。
3. Git 子模块、嵌套仓库和 worktree 以 Git 返回的当前工作树为准。空分支可规划，归档前检查 HEAD。路径含空格或中文时采用参数数组，拒绝越界、目录联接和符号链接重定向写入。
4. 临时 Git 仓库本身也会通过根目录检查。助手知道目标项目时先比对规范化根路径，发现不一致先停止。输出项目根与绝对文件名，避免把测试输出当作正式交付。


## 终端命令和对话请求如何汇合

### 终端入口

`PowerShell 查找 PATH` → `npm 命令垫片` → `bin/*.mjs` → `解析项目根` → `工作流状态机`

终端执行 `sdd-new lifecycle-check` 接受小写短名，生成模板并显示下一步。填写业务内容需要开发者或助手参与。保留已有短名语义，`update` 作为短名时仍表示一项功能需求。程序维护使用独立的 `sdd update` 和 `sdd uninstall`。

### 对话入口

`宿主发现元数据` → `用户选择 Skill` → `读取 SKILL.md` → `助手调用 CLI` → `展示首稿并停下`

安装器检查每份 SKILL.md 的 name、description、metadata.version 和引用目标，按作用域部署，保留相邻 Skill 的相对引用。宿主何时刷新由宿主决定。入口存在仅说明文件已部署，实际发现需要在技能列表或新会话中核对。

| 宿主 | 建议项目目录 | 发现与验证 |
| --- | --- | --- |
| Codex | `.agents/skills/sdd-new/SKILL.md` | 按本地参考项目的约定，在支持显式 Skill 的客户端选中 `$sdd-new`。核对列表，再提出需求。普通反引号、斜杠文本都不能用作已执行的证据。 |
| Claude Code | `.claude/skills/sdd-new/SKILL.md` | 从该项目打开会话，检查技能菜单中实际显示的名称。若宿主列出了 /sdd-new，再进行调用测试。 |
| Qoder | `.qoder/skills/sdd-new/SKILL.md` | 沿用已有安装目录。先验证宿主版本的发现与调用方式，未验证时给出文件和 CLI 路径。 |

首版用户级 setup 先支持 Codex。其他宿主只有完成目录和发现测试后才开放用户级接入。同名副本跨作用域时比较来源和摘要，内容不同则报告冲突并引导选择保留范围，避免依赖未知的宿主优先级。


### setup 和 init 如何选择

两个入口可独立使用。以 Codex 为例，选择取决于谁需要共享这套规则。

| 选择依据 | `sdd setup --host codex` | `sdd init --host codex` |
| --- | --- | --- |
| 适用场景 | 个人开发，在多个仓库使用同一套规则。 | 团队共享、固定版本或定制项目规则。 |
| 执行位置 | 任意目录，无需 Git 仓库。 | 目标 Git 仓库内，也可用 --project 指定仓库。 |
| 执行频率 | 每个用户首次接入该宿主时执行一次。 | 每个需要独立配置的仓库执行一次。 |
| 实体目录 | `~/.agents/skills/` | `<project>/.agents/skills/` |
| 更新和卸载 | `--scope user` 影响使用这份用户级资源的仓库。 | `--scope project` 仅管理指定仓库。 |

若已存在用户级同名 Skill，init 应报告来源并提示复用，显式选择项目独立管理后再部署。两种方式都将业务文档写入目标仓库的 `sdd/`。例如，在当前仓库运行时，首稿位于 `E:\github\sdd\light-sdd\sdd\changes\<name>\requirements.md`。

### 多工具共享一份 Skill

当前 install-skills.mjs 为每个宿主复制文件。提案参考 [OpenSpec 的目录链接与复制回退](../../../OpenSpec/src/core/shared/skill-links.ts)和 [my-ai-infra 的宿主入口映射](../../../my-ai-infra/src/assets.mjs)。每个作用域、每个 Skill 保存一份基准目录。Codex 直接读取，其他已验证支持链接的宿主按需创建入口。以下以项目级三工具共用为例。

```text
P/  项目根目录
├── .agents/skills/sdd-new/SKILL.md    实体文件，Codex 直接读取
├── .claude/skills/sdd-new  → ../../.agents/skills/sdd-new
└── .qoder/skills/sdd-new   → ../../.agents/skills/sdd-new
```

用户级共享沿用同样的相对路径。以下为三个宿主都通过链接兼容性测试后的目标布局。

```text
C:\Users\Administrator\
├── .agents\skills\
│   ├── sdd-new\SKILL.md
│   ├── sdd-fix\SKILL.md
│   └── sdd-continue\SKILL.md
├── .claude\skills\sdd-new  → ..\..\.agents\skills\sdd-new
└── .qoder\skills\sdd-new   → ..\..\.agents\skills\sdd-new
```

更新共享正文一次，所有链接入口都指向新内容。已打开的会话可能缓存旧内容，需在宿主中重新加载或新开会话验证。独立副本按清单分别更新。

仅链接单个 Skill 目录。`sdd-apply` 和其目录下的 `references/tdd.md` 一起部署。缺陷调查和根因验证分别写入 `sdd-fix` 和 `sdd-continue`。用户级和项目级各自管理，项目链接不跨到用户主目录或 npm 安装目录。

- **安装与诊断。** 相同目标路径去重。先检查目录边界与现有入口，再按宿主能力选择直接读取、相对软链接或完整副本。Windows 权限受限、Git 将链接检出为文本或宿主不跟随链接时，报告原因并在确认归属后用副本。doctor 展示每个入口的类别、真实目标、版本和摘要。
- **更新。** 仅写经过校验的实体目录。用 lstat 和 readlink 核对受管链接，禁止通过链接写入。共享正文的改动对所有引用方可见；副本按原摘要逐项刷新。链接被改指或正文被本地修改时报告冲突。
- **卸载。** 先解除指定宿主的受管链接或清理未修改副本。若仍有其他宿主引用，保留共享目录，提示 Codex 仍可能发现该目录。最后一个入口移除后，核对清单和摘要，再清理未修改的受管实体文件。


### Skill 版本与内容校验

随包提供的 8 个公开 Skill 均使用 `metadata.version`，与包版本一致。已安装的旧副本需要单独刷新。[sdd-new/SKILL.md](../../skills/sdd-new/SKILL.md) 示例：

```yaml
---
name: sdd-new
metadata:
  version: "0.3.0"
description: Start a personal SDD feature when the user requests sdd-new. Create only the requirements draft.
---
```

metadata.version 使用字符串，与 Light SDD 发行版本同步。发布时应逐项对照 package.json。旧文件缺少字段时标记为版本未知，继续核对安装清单。版本标识发行批次，SHA-256 识别同版本的本地编辑。宿主加载仍依赖目录发现和技能描述。

`name` 标识技能，`description` 帮助宿主匹配请求。安装清单另行记录归属、目标路径、入口类型、链接指向和已安装文件摘要。下表以更新至 0.3.0 为例。

| 已安装 → 目标 | 校验结果 | 操作 |
| --- | --- | --- |
| 0.2.0 → 0.3.0 | 归属明确，本地摘要等于上次安装摘要。 | 备份并更新，复核新摘要后提交清单。 |
| 0.2.0 → 0.3.0 | 本地文件已修改，且与新版不同。 | 保留本地内容，保存候选并提示冲突。 |
| 0.3.0 → 0.3.0 | 安装记录、当前文件和目标摘要一致。 | 跳过，无文件写入。 |
| 未知 → 0.3.0 | 旧文件缺少版本字段。 | 核对安装记录和摘要。归属无法确认时保留原件。 |

### 命令与技能对应关系

| 入口 | 当前形态 | 职责与建议 |
| --- | --- | --- |
| sdd-new / sdd-fix | CLI + Skill | 创建 requirements.md 或 bugfix.md，助手补足业务信息并停下。描述里出现“卸载”或“更新”不触发维护。 |
| sdd-status | CLI + Skill | 调用 CLI 展示项目根、当前阶段、待审阅文件、已有确认和下一步。展示草稿时记录审阅摘要。 |
| sdd-continue | CLI + Skill | 收到针对当前稿的明确确认才调用一次。若展示后内容已变化，要求重审。禁止先刷新摘要再代替用户批准。 |
| sdd-apply | CLI + Skill | 核对三份审批并登记开工授权。助手在授权后读取 TDD 指引，开始或恢复实现。 |
| sdd-verify / sdd-impact / sdd-sync | CLI + Skill | 验证证据、分析影响、合并并归档。保留 sdd-sync 的业务含义。 |

### 示例请求的期望结果

```text
$sdd-new 为 Light SDD 增加更新与卸载功能，参考同目录三个工具
```

助手选择已确认的仓库根，提取短名，检查活动变更。首次创建时调用 sdd-new 一次，读取现有规格，填写首稿，再运行 sdd-status 展示内容与路径。已有 lifecycle-check 时展示已有稿并按用户要求修订。需求、设计、任务依次确认后，由用户另行执行 sdd-apply 授权编码。

> 拟议的 `--guide` 仅在项目 AGENTS.md 的受管区块中声明路由和审阅规则，保留区块外正文。宿主没有加载 Skill 时可要求助手直接读取目标文件并报告路径。CLI 能约束经过它的阶段推进，无法拦截助手从编辑器直接写码。需要强制约束时另行评审宿主权限或检查机制。


## 按实际安装位置更新，保留本地修改

将 CLI 版本和项目副本分开追踪。默认更新当前命中的 CLI，显式刷新所选作用域。用户可先检查计划，项目更新不跨仓库传播。

从没有 sdd-apply 的 0.3.0 升级时，使用新版源码中的 `node install.mjs` 并沿用原安装前缀。CLI 升级后按已接入的作用域刷新全部宿主，移除未修改的受管旧入口。[升级命令](../../README.md#更新与卸载)

```powershell
sdd update --from "E:\github\sdd\light-sdd" --dry-run
sdd update --from "E:\github\sdd\light-sdd"
sdd update --skills --scope project --host codex --project .\light-sdd
sdd update --skills --scope user --host codex
```

示例的第三条命令从 E:\github\sdd 执行。--from 支持本地源码目录或已打包的 tgz。--skills 直接使用当前安装包。两种操作分次执行，各自报告结果。

### CLI 更新事务

1. 枚举实际命令、入口文件、安装前缀和包名。区分源码直跑、目录链接、普通 npm 包。识别冲突、失效链接或多份命令指向不同包时阻止自动替换，输出精确路径。
2. 在临时目录打包并验证名称、Node 引擎、入口清单和资源完整性。隔离前缀试装并运行 --help 和最小建稿演练。相同摘要跳过，降级需显式选择。
3. 在用户状态目录按前缀加锁，保存原版本可重装包和文件摘要。备份不可恢复时停止。对目标前缀运行 npm 安装，使用参数数组、禁用脚本，避开业务目录。Windows 下由包目录外的辅助进程收尾。
4. 通过原入口复查版本、构建摘要及核心命令。失败时重装旧包并复验，恢复失败保留日志和备份并列明手动恢复命令。成功后提示哪些当前作用域 Skill 已过期。

### Skill 的三方比较

以安装清单记录的旧摘要为基线，对照目标文件和新版内容。文件比较使用原始字节的 SHA-256，受管引导只计算区块摘要。

| 磁盘与清单 | 更新动作 | 再次执行 |
| --- | --- | --- |
| 目标缺失，新版提供 | 已明确选中的技能补装，列出新建路径。 | 内容相同则跳过。 |
| 本地等于旧版 | 新版有变化则备份后替换，已移除的受管文件列入清理计划。 | 写后校验，更新摘要。 |
| 本地有修改 | 保留正文，将候选放到宿主扫描范围外的恢复目录；若本地已与新版一致可刷新已有记录。 | 输出差异，等待人工合并。 |
| 同名但无归属记录 | 按旧版安装或用户文件处理。允许显式认领与已知发行内容一致的文件。 | 缺少来源证据时不接管。 |
| 路径越界、未知链接或写入期间有变化 | 中止本次写入，按日志恢复已经写入且未再次变化的目标。 | 重新预检，给出冲突清单。 |

每个作用域单独预检和加锁，记录计划、备份、已应用项和提交状态。临时文件与目标同卷，原子替换单文件，清单最后提交。中断后优先检查未完成日志；仅恢复内容仍与本次写入摘要匹配的文件。


## 让每次卸载都有明确边界

默认 `sdd uninstall` 只卸载当前 CLI。若同时清理 Skill，先逐个执行对应范围的清理，再移除程序。预览必须列出前缀、项目、将删除的文件、冲突和保留项。

```powershell
sdd uninstall --skills --scope project --host codex --dry-run
sdd uninstall --skills --scope project --host codex
sdd uninstall --skills --scope user --host codex
sdd uninstall --dry-run
sdd uninstall
```

| 对象 | 所有权与清理规则 |
| --- | --- |
| CLI 与命令入口 | 委托 `npm uninstall -g --prefix <已核实前缀> light-sdd`。按该前缀核对移除结果，若 PATH 又命中另一份则单独报告。 |
| 自定义 PATH 项 | 仅移除本工具明确添加、当前仍精确匹配且没有其他程序依赖的专用路径。已有共享 npm 目录与未知来源记录保留。 |
| 受管项目及用户 Skill | 仅删除目标范围内清单列出且摘要一致的文件。保留定制、未知、无归属及冲突文件，只回收已空的受管子目录。 |
| 项目引导 | 仅移除边界与摘要均匹配的受管区块。用户正文、其他工具区块及用户创建的文件保留。 |
| 项目资料 | 保留 sdd/changes、specs、archive、templates、.local 和检查脚本。卸载和更新都不得修改已有确认。 |
| 恢复数据 | 保留冲突候选和未完成记录。完整卸载时报告残留位置。再次清理已移除的受管文件视为成功。 |

### 安装记录的最小字段

```text
H/.light-sdd/installs/<prefix-id>.json     CLI 归属和恢复信息
H/.light-sdd/skills/<scope-id>.json        安装范围、宿主与相对文件清单
H/.light-sdd/recovery/<operation-id>/      备份、候选和操作日志
```

记录 schemaVersion、包版本、构建摘要、规范化根路径、安装来源、作用域、宿主和每个目标的相对路径及摘要。ID 由规范化路径和作用域生成。仓库迁移后重新核对实际路径与内容，不凭旧绝对路径执行删除。业务状态仍归原有 sdd/.local 管理。


## 如何证明从安装到首稿都能用

### 本机故障复盘 · 拟议的 doctor 输出

```text
CLI         OK        %LOCALAPPDATA%\light-sdd\sdd-new.ps1
PACKAGE     DRIFT     安装包和源码入口行为不同
PROJECT     REQUIRED  E:\github\sdd 是多仓库父目录
SKILL       MISSING   目标项目与用户目录均缺少 sdd-new
SESSION     UNKNOWN   需要宿主侧确认
建议        sdd init --host codex --project .\light-sdd
```

示例按此前检查结果编写。只有显式给定源码或记录含可验证来源时才报告版本漂移。doctor 不依赖 sdd-status 写审阅摘要。建议退出码 0 表示本地检查通过，1 表示执行失败，2 表示参数或路径问题，3 表示冲突，4 表示需要恢复。宿主会话未知单独显示。

### 验收矩阵

| 场景 | 操作 | 可观察结果 |
| --- | --- | --- |
| 首次安装 | 在包含空格的独立前缀安装，打开新终端。 | 七个工作流入口和管理入口均指向同一包，帮助与版本可读。 |
| 旧会话 | 保留未刷新的 PATH，用绝对路径运行诊断。 | 区分进程缺失与持久配置缺失，重复执行没有重复 PATH 项。 |
| 根路径 | 从根、src、父目录、显式路径分别建稿。 | 根和 src 结果相同。父目录失败且无锁、无 sdd/；指定仓库后写到目标根。 |
| 隔离仓库 | 分别在临时仓库、嵌套仓库和 worktree 运行。 | 显示实际根；已有明确目标且不匹配时停止。其他仓库无改动。 |
| 宿主加载 | 安装前后分别检查技能列表，选择 sdd-new 发出功能请求。 | 能读取对应说明，展示首稿绝对路径。设计、任务及业务代码均未生成或更改。 |
| 审批回归 | 确认后修改上游文件，再次推进。 | 每次只推进一步，失效确认要求重审，维护操作无审批副作用。 |
| 升级与回滚 | 分别传入有效新版、错误包、故障包；模拟中途退出。 | 成功时原入口可用，失败时旧版可用或明确提示恢复；恢复有据可查。 |
| 本地定制 | 修改一个 Skill，另建同名未知文件，刷新两次。 | 定制保留，未知文件保留，未修改文件更新一次，报告冲突。 |
| 卸载与重装 | 分别清理项目、用户和 CLI，重装后查看原变更。 | 只移除受管目标。原首稿、规格、归档和已确认记录摘要一致。 |
| 并发与越界 | 同时启动两次更新，设置链接指向仓库外。 | 第二次报告锁冲突，外部目标零写入。 |

### 建议实施顺序

1. **先验证路径。** 将项目解析放在 [CLI 分发](../../src/cli.mjs)的锁之前。覆盖工作树、父目录、现有非 Git 数据和各工作流入口。
2. **再打通宿主。** 提取[现有安装器](../../install-skills.mjs)的复制与预检逻辑，增加清单、项目初始化、用户接入和诊断。保留原脚本兼容入口，补齐 sdd-status Skill。
3. **最后实现维护。** 使用独立前缀做安装、更新、回滚、卸载与重装测试。运行 npm run verify，分别记录 Windows 实测、其他平台结果与宿主会话证据。

> **待评审选择**　个人开发建议优先采用用户级 setup，团队共享和版本固定按需使用项目级 init。每个作用域内优先共享 Skill 目录，链接受限时回退到副本。维护操作使用独立 sdd 管理命令，项目引导区块显式启用。

---

[原有工作流设计](sdd-lite-design.md)　·　[当前使用说明](../../README.md)　·　[回到顶部 ↑](#)



