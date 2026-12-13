# 安装、升级与运行

宿主选项为 codex 或 claude。只在显式指定的项目安装，省略 --project 时使用当前目录。Codex 读取 .agents/skills/light-sdd，Claude Code 读取 .claude/skills/light-sdd。工具不写全局配置，不注入项目规则。保留其他同级 Skill。避免同时调用多个不同工作流处理同一需求。

## 安装与升级

1. 获取本地交付包及 SHA256SUMS，用 Get-FileHash 或 sha256sum 核对摘要。解压到业务项目之外。打开解压后的 light-sdd 目录。
2. 首次运行下列命令。升级时进入新版解压目录，将 install 换成 upgrade。--dry-run 仅预览，不创建文件。
3. 用 doctor 读取 installed、available、healthy、upToDate 与 backups。healthy 表示相对于安装清单内容未变，宿主实际发现和业务执行需单独验证。
4. 如果已手工修改受管副本，默认停止。复核 doctor 输出的 sha256 和实际差异后，在 upgrade 或 uninstall 追加 --expect 与完整摘要。未受管同名目录或符号链接不会覆盖。

```powershell
$cli = 'bin/light-sdd.mjs'
$project = 'E:\projects\demo'
node $cli install --host codex --project $project --dry-run
node $cli install --host codex --project $project
node $cli doctor --host codex --project $project
node $cli upgrade --host codex --project $project --dry-run
node $cli upgrade --host codex --project $project
```

## 回退与卸载

写入前校验旧目录，将其保存在 .light-sdd/<host>/backups/。普通失败尝试恢复，强制中断时请先核对现有目录、备份与锁的归属。建议将 .light-sdd/ 排除出版本管理，备份可能含项目本地改动。

```powershell
node $cli rollback --host codex --project $project --backup <替换为实际备份编号>
node $cli uninstall --host codex --project $project
```

卸载不删除 sdd/ 业务资料。可从卸载产生的备份再次 rollback。此前试用的旧名称入口不会被自动接管，旧业务规格仍可读取，高风险旧任务需补齐 checkpoint。CLI 的升级和项目副本升级分别执行。

## 业务工作流

进入业务项目，用安装后的脚本执行命令，输入单个 UTF-8 JSON。也可以通过独立 CLI 使用同名子命令。

```powershell
$check = '.agents/skills/light-sdd/scripts/check.mjs'
'{"kind":"fix","risk":"normal","complex":false,"unclear":false,"trivial":false,"resume":false,"ruleChange":false,"decision":false}' | node $check plan
'{"change":"search"}' | node $check inspect
```

inspect 需要已创建变更。sdd/changes/<slug>/SPEC.md 是恢复入口。sdd/specs/<module>.md 保留已确认的模块规则。

- [输入、审批和状态协议](../skills/light-sdd/references/verify.md) 涵盖 create、checkpoint、baseline、record 与 inspect。发现风险扩大时先重新登记，不能静默降级。
- [证据收集](../skills/light-sdd/references/collect.md) 支持 Node 测试和带基线的 Jest/Vitest JSON。只执行可信且已授权的测试。脚本不能替代人工核验业务语义和审阅者身份。
- [增量同步](../skills/light-sdd/references/sync.md) 说明单模块与批量同步。中断后先 inspect，再 batch-resume。多个模块逐个写入，冲突时保留现场。
- CLI 返回码 0 为成功，2 为参数或安装错误，3 为待处理结果或安装异常，4 为版本冲突，5 为底层文件错误。
