# 快捷筛选页码修复设计

## 根因验证
按 bugfix.md 的对照条件，仅将 page 从 4 改为 1 即得到 R5。
检查代码发现 quickFilter 直接调用 fetchList，绕过
updateList 的状态变更判断，继承了原页码。

## 架构
只改 src/quick-filter.mjs。复用 updateList，
撤回在快捷入口单独写 page=1 的方案，避免规则重复。

## 数据流
快捷按钮 → quickFilter → updateList → fetchList → R5。

## 接口
保留 quickFilter(current, status, fetchList) 签名，
内部转调 updateList(current, { status }, fetchList)。

## 数据模型
沿用 status 和 page。快捷入口只传状态变更，
由 updateList 在状态变化时将页码设为 1。

## 错误处理
沿用标准入口的空列表和异常传播行为。
不根据空结果强制回第一页，以免误改正常空列表。

## 单元测试策略
- RF-001：从快捷入口重放第 4 页切换，断言 page=1、
  status=approved 且仅返回 R5。标准入口也应返回 R5。
- RF-002：同状态翻到第 2 页仍返回 R2。
