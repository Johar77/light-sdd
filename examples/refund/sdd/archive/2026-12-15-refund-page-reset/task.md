# 快捷筛选修复任务

## 任务清单
- [x] RF-001 在 test/quick-filter.test.mjs 固定复现，
  断言 page=1、status=approved 且列表仅含 R5。
- [x] quickFilter 调用 updateList，复用状态变更逻辑。
- [x] 重跑原用例、标准筛选和 RF-002 普通分页。

## 验证记录

结论：PASS

红灯：2/3 通过。仅快捷入口失败，实际页码 4，预期 1。

绿灯：重审后的设计复用 `updateList`。原测试及断言保持有效，快捷入口返回第 1 页，列表仅含 R5。

回归：3/3 通过。标准筛选显示 R5，普通翻页仍返回 R2。

规格覆盖：RF-001 和 RF-002 均已核对。

- RF-001：快捷入口和标准筛选都回到第 1 页并返回 R5。
- RF-002：普通翻页返回 R2。

代码审查：无阻塞项。`src/quick-filter.mjs` 把分页处理交给 `updateList`。

命令：同一条测试命令用于红灯和绿灯。

- 在退款演练工作目录运行 `node --test test/quick-filter.test.mjs test/refund-list.test.mjs`。修复前的快捷入口退出码为 1，修复后为 0。
