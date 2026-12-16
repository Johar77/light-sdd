# 退款列表演练

在本目录运行 `node replay.mjs`，脚本在临时仓库逐份确认稿件，运行 `sdd-apply` 后分别装入修改前和修改后的代码，检查同一条用例先因页码错误失败，再通过。示例使用内存数据，不需要后端、浏览器或其他仓库。

| 变更 | 初始文件 | 最终文件 | 测试结果 |
| --- | --- | --- | --- |
| 状态筛选 | [旧查询](before/refund-list.mjs) | [标准筛选](src/refund-list.mjs) | 1/2 → 2/2 |
| 快捷按钮修复 | [错误入口](before/quick-filter.mjs) | [转调标准入口](src/quick-filter.mjs) | 2/3 → 3/3 |

## 规划与归档样本

- [Feature 归档](sdd/archive/2026-12-10-refund-filter/) 从 [原始规格](before/spec.md) 保留 RF-002 并追加 RF-001，得到 [当前规格](sdd/specs/refund-list/spec.md)。
- [Bug Fix 归档](sdd/archive/2026-12-15-refund-page-reset/) 包含根因、验证和保留行为，恢复 RF-001 时不需要修改规格。

示例文档来自 [设计文档](../../docs/design/sdd-lite-design.md#两次归档的完整-markdown-产物)。其中 Git 提交和快照仅供展示。仓库 [集成测试](../../test/integration.test.mjs) 会在独立仓库中重新生成这些字段，再检查审批、测试、影响报告和归档。
