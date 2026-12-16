# 收起内部阶段入口并明确 Light SDD 的开工授权

Domain: skill-installation
Related rules: None

## Reproduction and Actual Behavior

- 环境：Windows，Light SDD 0.3.0 用户级 Codex 安装。本机 Codex CLI 版本为 0.178.0-alpha.5。
- 复现：安装 Light SDD 的 Codex 技能后，在 Codex 输入框打开技能选择器。用 `sdd doctor --host codex` 可确认这两个入口以独立 `SKILL.md` 安装在用户级 `.agents/skills/`。
- 实际：用户截图中的选择器同时显示 `Sdd Debug` 和 `Sdd Tdd`。本机 Codex 的 `skills/list` 在当前仓库也返回了两个入口，且均为启用状态。截图对应的桌面端版本未知。
- 当前开工流程：审完任务稿后，第三次 `sdd-continue` 在同一次操作中确认 `task.md` 并进入 TDD。工作流缺少单独的开工入口。

## Expected Behavior

- Light SDD 在 Codex 技能选择器中只展示公开工作流入口。全新安装和从受管的 0.3.0 安装升级后，选择器只显示原有公开入口及新增的 `sdd-apply`。
- 缺陷调查并入 `sdd-fix`。首稿记录复现、证据、可证伪假设和最小验证方法。缺陷首稿获批后，由 `sdd-continue` 在生成设计稿的阶段验证根因。
- `sdd-continue` 逐份确认 `requirements.md` 或 `bugfix.md`、`design.md`、`task.md`。任务稿获批后停在「待开工」，`sdd-status` 提示执行 `sdd-apply`。
- 用户明确执行 `sdd-apply` 时，校验当前三份文档的审批均有效。通过后进入实现阶段，由编码助手读取 TDD 指引并执行已批准的任务。若缺少审批或文档范围已变化，停在相应的审核阶段并提示下一步。

## Preserved Behavior

- 保留缺陷复现、根因验证及回归证据的要求。首稿展示后等待审阅，缺陷设计阶段仍需记录根因验证结果。
- 保留三份文档的逐份审批及版本校验。执行期间仍可勾选任务和填写证据，任务范围变化时重新审阅。
- 保留 TDD 的红灯、绿灯、重构和回归步骤，以及后续单独执行的 `sdd-verify` 和 `sdd-sync`。
- 七个原有公开入口继续可选，支持的用户级和项目级安装均可读取相应指引。

## Investigation Evidence

- 对照：`sdd-fix`、`sdd-continue` 和两个内部阶段使用相同的独立技能目录结构。安装包的校验要求九个独立技能，安装器将其部署到宿主扫描目录，未区分工作流入口与内部阶段。
- 隔离探针：在临时 Git 仓库放置一个公开技能、一份该技能下的 `references/*.md`，以及一个设置了 `allow_implicit_invocation: false` 的独立技能。Codex 的 `skills/list` 返回了两个独立技能，均为启用状态。参考文件可按路径读取，且未形成技能条目。探针结束后已移除临时仓库。
- 相关变更：提交 `06e497a` 发布 Light SDD 0.3.0 的安装与 Skill 管理。设计文档已经将调查和 TDD 定义为工作流内部阶段。
- 开工交接证据：`Change.advance()` 记录当前稿的审批摘要。最后一稿通过后，`Change.showProgress()` 直接报告 TDD 实现阶段，现有 `sdd-continue` Skill 随即交给 TDD。
- 假设：独立安装的 `SKILL.md` 触发了宿主发现。下一阶段可在隔离的安装和升级环境中验证实际包，检查两个旧入口是否从 `skills/list` 消失，以及公开入口能否在原定阶段执行调查、根因验证与 TDD。
- 待验证：实际发行包升级时能否清理旧受管入口并保留本地修改及冲突提示。还需验证桌面端重新加载后的选择器、Feature 和 Bug 的开工门槛，以及升级时已进入 TDD 的变更能否继续执行。
