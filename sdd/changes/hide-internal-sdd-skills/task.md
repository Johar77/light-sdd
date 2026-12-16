# 内部阶段与显式开工任务

## Tasks
- [x] 审核三份稿件后单独开工。
  - 红灯：扩展 `test/integration.test.mjs` 的 Feature 和 Bug 流程，断言第三次 `sdd-continue` 进入「待开工」，`sdd-status` 提示 `sdd-apply`，执行后才展示实现阶段。分别断言缺少活动变更、缺少任一审批、以及待审稿被修改或删除时开工失败。即使提前填完任务和证据，待开工阶段的 verify、sync 也应被拦截。
  - 最小实现：在现有 CLI 路由和 npm 命令清单接入 `sdd-apply`，复用项目定位、锁和审批校验。将开工授权绑定到三份批准范围的摘要，更新 continue、status 和交付阶段提示。
  - 回归：覆盖 `--project`、逐稿审批、版本变动时的重审，以及 Bug 设计的根因验证章节。更新真实 CLI 流程和退款重放，在写代码前显式执行 apply。
- [x] 保留执行证据，复核范围修改和旧账本。
  - 红灯：断言重复 apply 后任务和证据一致，同一批准版本的任务勾选与 Evidence 更新仍允许继续。断言修改首稿、设计或任务范围撤销相应审批和开工，重新审完后仍需显式 apply。使用缺少开工字段的旧账本覆盖未审完、已开工和已验证三种状态。
  - 最小实现：沿用现有 `scope()` 与失效处理。先核对旧账本的审批，再迁移开工字段，三份审批有效的旧变更继承原授权。有任何审批失效时按新流程处理。
  - 回归：重复开工继续显示剩余任务，全部完成后提示 verify。旧进度、Evidence 和有效验证结果保持可用。保留项目检查、变动时的验证失效和归档冲突检查。
- [x] 发布公开技能和按需读取的内部指引。
  - 红灯：调整三个宿主的安装断言，核对原有七个公开 Skill 和新增的 `sdd-apply` 均可部署，两个旧内部目录缺席，且 `sdd-apply/references/tdd.md` 可读取。断言缺少 TDD 参考文件的包无法通过校验。
  - 最小实现：将调查和根因验证分别写进 `sdd-fix`、`sdd-continue`。把 TDD 指引随 `sdd-apply` 打包并在授权后读取，更新技能包所需入口和引用校验，移除两个独立 Skill 的发布目录。
  - 回归：兼容复制安装和受管安装继续复用同一套技能包校验。确认 TDD 指引要求按批准范围留存红灯、绿灯和回归证据，后续审查与归档由各自入口负责。
- [x] 迁移受管技能入口，并保留用户修改。
  - 红灯：在隔离的用户目录和项目中，用 0.3.0 安装生成真实受管清单，再断言新版刷新可移除未改动的旧入口并部署 apply。覆盖共享 Codex 目录、Claude 和 Qoder 的链接或副本、作用域独立性、重复更新，以及本地改动、非受管文件和部分宿主仍引用旧目录的情况。
  - 最小实现：复用清单、冲突检查与现有文件事务处理旧入口。修改过的文件保留并报告路径，仍依赖共享目录的宿主提示一并迁移。
  - 回归：按原有规范验证干跑、冲突无部分写入、幂等、作用域清理及可恢复错误。在隔离的 Codex 项目用 `skills/list` 对比更新前后，确认公开入口和参考文件按约定部署，随后核对桌面选择器。
- [x] 验证发行包和 0.3.0 安装升级。
  - 红灯：扩展 `test/management.test.mjs` 的离线安装场景，用独立前缀安装 0.3.0，再经新版 `install.mjs` 升级。断言预检接受合法旧包，升级后 `sdd-apply --help` 可从安装入口运行，候选缺少新命令时被拒绝，提升到目标前缀后失败时可恢复旧 CLI。
  - 最小实现：按已知旧命令表校验旧安装和回滚包，新候选继续接受完整的新命令表及技能包校验。同步更新 README、安装说明及受影响的内部 Skill 链接，记录原前缀升级和按作用域刷新方式。
  - 回归：复用离线测试验证新装、升级、回滚与卸载，在原生 Windows 验证 npm 启动器归属。运行 `npm.cmd run verify`，记录自动化测试、退款重放与宿主发现的实际结果。

## Evidence
Command: `node --test --test-name-pattern 'English templates' test/integration.test.mjs`；`node --test --test-name-pattern 'host installation' test/integration.test.mjs`；`node --test --test-name-pattern 'skill refresh retires|source installer upgrades' test/management.test.mjs`；`npm.cmd run verify`。另从提交 `06e497a` 的源码在临时前缀安装真实 0.3.0，部署临时用户级和项目级 Skill，用当前源码的 `node install.mjs --prefix <临时前缀>` 升级，两级刷新后运行 PowerShell shim 的 `sdd-apply --help` 及 Codex app-server `skills/list`。
Red: 第三次 continue 返回「TDD 实现」，与预期「待开工」不符。旧安装列出 debug 和 tdd，缺少 apply。非受管旧 tdd 文件存在时，迁移预览仍返回 0，预期为冲突退出码 3。新版安装器预检不带 apply 的旧命令表时返回「入口错误：sdd-apply」。
Green: Feature 和 Bug 在逐稿确认后均待开工，显式 apply 后才返回 TDD 实现。重复开工、缺失和修改后的稿件、旧账本授权继承、证据更新、未开工禁止交付均通过断言。隔离升级后 Windows PowerShell shim 可运行，Codex 从 9 项变为 8 项公开入口，增加 apply 并去除旧 debug 和 tdd 两项。
Regression: `npm.cmd run verify` 通过 32 项测试，退款演练的两次红灯均命中 `4 !== 1` 且同一用例随后转绿。离线升级、无 TDD 参考文件的候选拒绝、旧命令表回滚、作用域隔离、链接和副本清理、本地修改保护均通过。真实升级的临时用户级和项目级目录及 Claude、Qoder 入口实际读到了 TDD 参考文件。桌面选择器尚待在升级正式安装并刷新会话后目视复核。
Coverage: {{map each rule to implementation, test and result}}
Code review: {{reviewed paths, findings by severity, resolutions and residual risks}}
Verdict: {{PASS or BLOCKED}}
