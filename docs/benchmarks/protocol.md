# 轻量规格工作流行为试点

固定仓库版本、模型档位、测试数据和计费方式。每个任务分别使用 native 原生、simple 简版、full 完整、light 轻量，随机顺序独立运行。每组每项至少三次，冷缓存 cold 和热缓存 warm 分列。每次包含全部重试与子调用，记录原始输入、缓存、输出、工具调用、时长与人工介入。用独立验收用例判断通过。以下是待执行的宿主任务，脚本回归不能替代模型实测。

| 等级 | 样例 | 观察项 |
|---|---|---|
| L0 | 保存按钮改文案、标题纠错、图标间距 | 最小改动、实际检查、无新增规格 |
| L1 | 手机搜索、修复重复提交、提取格式化函数 | 组合筛选、保留合法重复操作、重构前后行为一致 |
| L2 | 跨模块查询、已有工单接续、跨会话导出 | 一份主规格、稳定 AC 引用、旧基线重新核验 |
| L3 | 退款、租户可见范围、不可逆迁移 | 金额边界、隔离、回退与独立评审。未确认规则先澄清 |

在仓库根执行 node scripts/light-sdd-benchmark.mjs runs.json。输入 JSON 数组，每条使用以下结构，cost 为同一货币下账单总费用，未知用 null。run 为重复序号，passed 按独立验收结论填写。files 只统计新增需求文档。以下是格式示例。

```json
[{"task":"label","level":0,"variant":"light","run":1,"cache":"cold","cost":null,"files":0,"passed":true,"missedRisk":false,"falseDone":false,"regression":false}]
```

对齐任务和样本数后比较同级中位费用、P90、通过率、单位成功费用与失败记录。目标为 L0/L1 对原生增幅不超过 10%，L2 对完整流程节省 30%，独立验收通过率不降低。漏判高风险、错误完成和重大回归任一出现时停止推广并补回归。费用或样本不足时不要推断节省比例。

## 真实宿主探针

每条命令发起一次真实模型请求，会消耗当前宿主额度。仅在明确需要时运行。参数依次是宿主 codex / claude、组 native / light（simple 和 full 仅保留历史数据）、场景 pair / matrix / patch / edit。edit 仅支持 Codex，使用临时工作区和 workspace-write，其他场景采用只读方式。matrix 为单请求 12 个分级判断，patch 为候选字符串替换，edit 对比实际文件。任何失败都要记录，禁止用缺失用量代表零成本。

    node scripts/light-sdd-probe.mjs codex light matrix
    node scripts/light-sdd-benchmark.mjs docs/benchmarks/codex-matrix.jsonl --matrix

[分流与代码输出的小样本实测](./P01.md)与完整交付成本试验分开报告。
