# 测试证据

从项目根执行 [check.mjs](../scripts/check.mjs) collect。先按[判定接口](verify.md)取得最新 baseHash。示例输入如下。

```json
{
  "change":"search",
  "baseHash":"替换为 inspect 返回的摘要",
  "facts":{"kind":"feature","risk":"normal","complex":true,"resume":true,"unclear":false,"trivial":false,"ruleChange":true,"decision":false},
  "scope":{"files":["search.mjs","search.test.mjs"],"environment":"local","fixtures":"v1"},
  "tests":["search.test.mjs"]
}
```

Node 测试使用 node:test，标题加 [AC1]、[AC2]。每个必要项至少一个通过用例；同一项有跳过、缺失或失败即不通过。关联多条测试可加 mapping，例如 {"AC1":["search first","search second"]}。任何失败都会阻塞该次验收。进程以当前用户权限运行已选测试，不能选择外部不可信文件。

导入 Jest 或 Vitest 时去掉 tests，传 report 相对路径。由 CI 在运行之前记录 baseline，运行后确认未变化并将该值写入原始 JSON 顶层。需要 testResults[].assertionResults[]，使用 fullName 或 title 和 status。缺少基线、未知版本、缺失必要用例时重新执行，不要给历史报告补上当前摘要。使用 Git 自动范围时将临时日志保存在被忽略的目录，避免测试本身改变基线。

自动生成的最小证据位于变更目录的 evidence/<sha256>.json。验收索引只引用路径和摘要。返回码 3 时检查 state 和 pending，已写入的索引使用 currentHash 接续。脚本无法认证外部报告签名或审阅者身份，项目须独立验证。
