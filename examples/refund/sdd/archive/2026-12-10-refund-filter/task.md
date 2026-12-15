# 退款筛选任务

## 任务清单
- [x] RF-001 在 test/refund-list.test.mjs 断言
  请求 page=1、status=approved 且列表仅含 R5。
- [x] 在 updateList 支持状态筛选和页码重置。
- [x] RF-002 复跑同状态翻页，确认第 2 页返回 R2。

## 验证记录
命令：node --test test/refund-list.test.mjs
红灯：1/2 通过。RF-001 实际页码 4，预期 1。
绿灯：切到已通过后请求第 1 页，列表仅含 R5。
回归：普通翻页得到 R2，合计 2/2 通过。
Coverage: RF-001 updateList return R5 on page 1. RF-002 pagination returns R2.
Code review: src/refund-list.mjs copies the query and resets only on status changes. No blocking findings in this fixture.
Verdict: PASS
