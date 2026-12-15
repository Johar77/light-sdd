# 快捷筛选修复任务

## 任务清单
- [x] RF-001 在 test/quick-filter.test.mjs 固定复现，
  断言 page=1、status=approved 且列表仅含 R5。
- [x] quickFilter 调用 updateList，复用状态变更逻辑。
- [x] 重跑原用例、标准筛选和 RF-002 普通分页。

## 验证记录
命令：node --test test/quick-filter.test.mjs test/refund-list.test.mjs
红灯：2/3 通过。仅快捷入口失败，实际页码 4，预期 1。
调整：设计改为复用 updateList。重审后保留原测试与断言。
绿灯：原快捷入口用例通过，列表仅含 R5。
回归：标准筛选显示 R5，普通翻页得到 R2，合计 3/3 通过。
Coverage: RF-001 quickFilter and standard entry return R5 on page 1. RF-002 pagination returns R2.
Code review: src/quick-filter.mjs delegates to updateList without duplicating pagination logic. No blocking findings in this fixture.
Verdict: PASS
