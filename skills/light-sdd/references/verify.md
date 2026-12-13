# 判定接口

工作目录为目标项目根，用 Node 22+ 调用本 Skill 的 [scripts/check.mjs](../scripts/check.mjs)，模式为第一个参数，stdin 单个 UTF-8 JSON。路径相对项目根，使用 /。资源缺失时报告未校验，不可编造成功。

- plan 直接输入 facts，例如 {"kind":"feature","risk":"normal","complex":true,"unclear":false,"trivial":false,"resume":false,"ruleChange":false,"decision":false}。kind 也可 fix/refactor/explore，risk 为 low/normal/high/unknown。返回 clarify 或 report 时不要实现。
- L0/L1 在会话中逐项核实，可省略脚本。L2/L3 建立 SPEC，Change 与目录名相同，Source 写 self 或实际来源及版本。Required 列出逗号分隔的全部 AC 编号。不得降低已承诺验收范围。以 {"change":"example","body":"完整 Markdown 正文"} 调用 create 创建 draft，保留验收索引标题。已有变更只读 inspect，禁止覆盖重建。
- discover 输入 {}，从 Git 根读取 HEAD、工作树差异和未跟踪路径。将 ref 存入 scope.gitRef，后续自动并入相对此提交的变化。scope.files 仍需包含直接依赖及测试。未启用 Git 时显式列文件。不要提交原始日志、凭据或个人信息。
- checkpoint 输入 change、baseHash、facts、scope。跨会话恢复先 inspect 取最新 baseHash 与 contract。风险升级先 checkpoint，旧门槛不能降低。L3 缺方案审查时返回 blocked 和 contract。审查文件使用 {"contract":"当前 contract","design":"clear","reviewer":"审查者"}。将 approval 设为 {"file":"相对路径","sha256":"原文件摘要"} 后重新 checkpoint。只在返回 implementing 后实施，设计或规格变动重新审查。
- baseline 输入 {"change":"example","scope":{"files":["src/a.js","test/a.js"],"environment":"local-v1","fixtures":"v1"}}。列明所有受影响文件、锁文件和测试，包含删除和未跟踪项。环境和夹具使用实际版本。无变更包则用 required 数组代替 change。测试前后均计算，变化需重验。
- collect 输入 change、baseHash、facts、scope，另传 tests 或 report。tests 是已获授权的项目 .test.mjs、.spec.js 等测试路径数组，每个文件要列入 scope.files。测试名写 [AC1] 等标签，或用 mapping 指定精确名称数组，如 {"AC1":["搜索 正常"]}。report 指向带有运行前 baseline 的 Jest/Vitest JSON，详见[自动验收](collect.md)。返回 verification 并写验收索引，使用新的 currentHash 接续。L3 补独立审查后 record。缺失、跳过、失败、基线变化不得通过。
- 读取项目真实测试报告或可复核观测，检查实际值与业务预期。保存最小证据 JSON，含 baseline 和 cases 数组，每项含 id、status、actual。用 Node crypto 计算原文件 SHA-256。缺乏真实证据时记 NOT_RUN 或 BLOCKED。不得仅依据模型自述填写成功。
- verdict 输入含 facts、scope、change、verification。verification 包含 required 数组、results 数组、review、sync。每项结果含 id、baseline、status（PASS、FAIL、BLOCKED、NOT_RUN）。PASS 加 evidence 相对文件名与 sha256。
- review 取 missing、open、clear。L3 clear 要求 verification.reviewFile 指向 JSON，reviewHash 为该文件 SHA-256。文件含当前 baseline、不同的 reviewer 和 implementer、independent 为 true、design 与 code 均为 clear。sync 取 na、pending、conflict、current。规则变化先 pending，验收返回 sync_pending 才同步。current 需 modules 数组，每项含 module、currentHash。
- 用 verdict 输入加 inspect 返回的 baseHash 调用 record，将判定状态与唯一 json 代码块写入 SPEC。record 即使返回 3 也可能已写入未通过的状态，复用新 currentHash 或再次 inspect。inspect 输入 {"change":"example"}，复核实际输入清单和外部来源是否仍有效。脚本会按索引重算并返回当前状态。状态与来源不一致时保留缺口，重新核实。
- 状态按 draft → implementing → verifying 推进，判定 rework 先修复、blocked 补证据、sync_pending 核对模块、done 方可结项。退出码 0 成功响应，2 输入错误，3 未完成，4 冲突，5 文件失败。
