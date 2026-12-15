# 退款列表筛选设计

## 架构
在 src/refund-list.mjs 的 updateList 统一合并查询条件。
只在状态变化时重置页码，避免普通翻页也回到第一页。

## 数据流
选中已通过 → 合并当前查询与新状态 → 重置页码
→ fetchList 先筛选再分页 → 返回 R5。

## 接口
updateList(current, patch, fetchList) 接收当前查询、
局部变更和查询函数，返回 fetchList(query) 的结果。

## 数据模型
query.status 为字符串，示例取 pending 或 approved。
query.page 为从 1 开始的整数。构造新对象，保留原查询。

## 错误处理
无匹配记录时返回空列表。查询函数抛错时向调用方传播，
避免把查询失败当作空结果。

## 单元测试策略
- RF-001：待处理第 4 页切到已通过，断言请求第一页，
  状态为 approved，结果只有 R5。
- RF-002：待处理第 1 页翻到第 2 页，断言返回 R2。
