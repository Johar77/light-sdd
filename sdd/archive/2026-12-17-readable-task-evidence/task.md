# Evidence 可读性修复任务

## Tasks

- [x] RED：扩展 `test/integration.test.mjs` 的默认英文模板用例。读取正常建稿生成的 Evidence，断言 Verdict 为首项，七个现有字段各出现一次，字段之间有空行。运行用例并记录旧模板的具体失败。
- [x] GREEN：调整 `templates/task.md` 的 Evidence 字段顺序、空行和占位提示，重跑相同断言。让用例填入首行摘要和普通明细列表，确认现有 CLI 验证接受完整记录。
- [x] 更新 `sdd-fix`、`sdd-continue`、TDD 和 `sdd-verify` 的写入指引。在 `examples/refund/sdd/archive/2026-12-15-refund-page-reset/task.md` 展示填写完的版式，保留实际红绿灯、回归、覆盖和审查记录。用 CommonMark 预览核对段落、列表和裁决位置。
- [x] 运行 `npm.cmd run verify`，核对旧格式校验、默认模板开工和退款演练。将实际结果记入 Evidence。

## Evidence

Verdict: PASS

Red: 默认英文模板用例在修改前失败。Evidence 实际只有 1 个 Markdown 段落，预期 7 个。

Green: 同一用例通过。默认生成的 Evidence 有 7 个独立段落，Verdict 居首，带命令明细列表的记录通过 CLI 验证。

Regression: 全量 37 项测试通过，退款演练的两次预期红灯均由原用例转绿。

- 旧版 Evidence 仍能通过原有校验。缺少、重复和未通过的字段仍触发拒绝。
- 退款修复样例的 CommonMark 预览显示裁决居首、7 个字段段落、2 个明细列表和 1 条可复跑命令。直接运行样例命令，3 项测试通过。

Coverage: 已覆盖默认模板、四处写入指引、归档示例和旧记录兼容性。本次无规格增量。

- 默认建稿的集成用例在隔离目录用基线模板得到 1 个段落并按预期失败，换成当前模板后通过，确认 Verdict 居首、七个字段分段，带明细列表的表单通过 CLI 验证。
- 核对修复、继续、TDD 和审查指引。首行摘要、字段空行、明细列表和集中记录命令均有对应说明。CommonMark 渲染确认退款样例首行是 PASS，有七个字段段落、两个列表和一条完整命令。
- 直接调用校验器。基线紧排的中文归档、当前中文样例和带围栏命令明细的英文记录均通过。BLOCKED、缺失、重复、占位符和未勾任务均被拒绝。现有集成用例覆盖项目模板覆盖和验证状态失效。

Code review: 基线 `51959ad` 的交付范围包含 7 个文件，均已审查。无阻塞项，记录一项文档留项。

- P2 文档同步。[设计文档 Markdown 版](../../../docs/design/sdd-lite-design.md)第 197 行和 [HTML 版](../../../docs/design/sdd-lite-design.html)第 310 行仍嵌有旧模板，字段相邻且 Verdict 在末尾。旧示例来自基线，本次更新默认模板后两处写法出现差异。读者直接复制示例时会得到旧版式，正常建稿和归档示例仍按新版式工作。后续可将两处改为链接实际模板，或同步嵌入内容，再用 CommonMark 验证复制后的模板是否有七个字段段落。

Command: 在基线 `51959ad` 的 Light SDD 0.5.0 工作区执行以下检查。

- `node --test --test-name-pattern "English templates" test/integration.test.mjs`。基线模板退出码为 1，当前模板退出码为 0。审查阶段通过 `python -` 在临时目录解出基线、拷入当前测试并依次使用两版模板，复现这两个退出码。
- `npm.cmd run verify`。实施和审查阶段均退出码为 0，各通过 37 项测试和退款演练。
- `python -`。使用 `markdown-it-py` 4.2.0 的 CommonMark 模式渲染基线模板、当前模板和归档样例，检查段落、结论、列表和命令，退出码为 0。
- `node --input-type=module`。直接执行现有 Evidence 校验器对历史与当前样本、围栏说明和五个无效变体的断言，退出码为 0。
- 在 `examples/refund` 运行 `node --test test/quick-filter.test.mjs test/refund-list.test.mjs`，退出码为 0。
