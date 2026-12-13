# Light SDD

面向 Codex 和 Claude Code 的独立轻量规格工作流。Node.js 22+，零运行时依赖。项目级安装采用普通文件，无需系统软链接权限。所有开发、测试、打包均在本目录完成。

## 快速开始

解压 ZIP 后进入 light-sdd 目录，或直接在本源码目录运行。将目标路径替换为已有业务项目。

```powershell
node bin/light-sdd.mjs --version
node bin/light-sdd.mjs install --host codex --project "E:\projects\demo" --dry-run
node bin/light-sdd.mjs install --host codex --project "E:\projects\demo"
node bin/light-sdd.mjs doctor --host codex --project "E:\projects\demo"
```

Claude Code 将 codex 换成 claude。也可以用 npm install --global 加本地 tgz 的实际路径安装 CLI，此时用 light-sdd 替代 node bin/light-sdd.mjs。全局安装 CLI 不会自动修改项目。

在业务项目重新打开宿主并显式选择 light-sdd。例如“使用 light-sdd 修复搜索结果分页丢失问题，保持已有筛选规则”。

| 级别 | 处理方式 |
|---|---|
| L0 | 局部可逆小改动，直接实施并检查 |
| L1 | 会话内对齐约束和验收条件，按需更新规则 |
| L2 | 复杂或跨会话需求，维护一份 SPEC.md |
| L3 | 高风险变更，补设计审查、独立评审和实际回归 |

[安装、升级、回退及验收指南](docs/guide.md) · [变更记录](CHANGELOG.md) · [工作流定义](skills/light-sdd/SKILL.md)

## 源码开发

- npm test 运行单元与集成测试。Git 变更识别测试需要 Git。
- npm run demo 在临时项目演示检索功能和旧证据失效。
- npm run release:check 运行测试、演示、构建和隔离安装验收。需要 npm、tar 和 Python 3 标准库。输出 dist/ 下的 ZIP、tgz 和 SHA256SUMS。不会发布。
- scripts/light-sdd-probe.mjs 可选择发起真实模型评测，会消耗宿主额度，不随自动测试运行。

日常使用只需 bin、skills 和 package.json。业务项目中的 sdd/ 保存变更与规则，.light-sdd/ 保存安装备份。
