---
name: "light-sdd"
description: "显式启动轻量规格开发，按风险处理功能、修复、重构、评审和模块规则同步"
compatibility: "需要目标项目；持久化检查使用 Node.js 22 及以上版本。"
metadata:
  author: "Light SDD"
  source: "skills/light-sdd/SKILL.md"
disable-model-invocation: true
---

仅用户明确选择 light-sdd 时执行。遵守项目规则与请求范围，只读、设计或单阶段请求到对应交付即停。只读取相关模块规格、现有需求、代码和测试。已批准的 PRD 或工单直接引用。没有额外业务决定时连续推进。

## 选择入口

- init：定位项目现有规则、构建测试入口和规格冲突，报告使用方式。仅明确要求写入时补最小索引，不扫描全仓生成规格。
- review：按[业务评审](references/review.md)只读检查差异。
- spec：按[规则同步](references/sync.md)核对目标模块，仅在确认规则、验证行为且有写入授权后更新。
- explore：只返回证据、可选方案与待决事项。其余任务识别为 feature、[fix](references/fix.md) 或 [refactor](references/refactor.md)。

## 开发

目标或风险未知先查证，仍影响验收才询问。选最高适用等级，风险扩大时暂停相关实现、补齐前置条件。L0/L1 可直接按下列规则执行，避免启动额外进程。

1. L3 资金、授权、租户隔离或破坏性迁移等高风险。先做[关键设计](references/design.md)和风险评审，通过后才实施。实现后须独立评审。
2. L2 跨边界复杂任务、跨会话或有关键技术决策。L2/L3 先按[校验接口](references/verify.md)执行 plan，在 sdd/changes/<slug>/ 维护一份 [SPEC.md](templates/SPEC.md)。有取舍才记录设计。恢复时先 inspect 指定变更，按当前证据继续。L3 编码前必须用 checkpoint 核实方案评审，风险升级立即重新登记，未通过先停。
3. L0 仅限低风险、目标唯一、可逆且规则不变的微小 feature。直接修改并检查可见结果。
4. L1 其余任务。会话内明确目标、非目标、关键规则、保留行为和可观察的验收条件。L0/L1 不建需求包。

复用原生计划、编码与测试工具。优先复用项目实现，避免无关改动。根据风险补充反例与回归。优先用 collect 收集实际测试结果。按[验收](references/verify.md)核对每项实际结果，失败修复后重验。规则变化且全部必要验证通过才[同步模块](references/sync.md)。报告变更、证据及缺口。未通过或未验证时不能结项，不自动提交、推送或发布。
