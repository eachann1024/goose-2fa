---
{ goose-id: local-mvoymdh1mxx8edahtrh-goose-2fa%2FAGENTS.md }
---

执行前请学习全局提示词 `~/AGENTS.md`。

## 版本与构建

- 每完成一个功能、修复或优化，`package.json` 补丁版本号加一，不复用已发布号，补丁号不进位（`1.7.99` → `1.7.100`）。
- uTools 安装包用 `package.json` 的版本，构建时自动写入包内 `plugin.json`。
- 改完执行 `bun run build`，成功生成 `release/goose-2fa-<版本号>.upx` 才算通过，功能验收用这次的构建产物。
- 手写实现按职责拆分，每个文件不超过 300 行。

## 提交与推送

- 改动验收后直接提交并推送 `main`，无需询问：先保留未提交工作，`git fetch origin` 并合入 `origin/main`，逐项解决冲突（保留双方有效改动），再只原子提交本任务改动，提交说明用英文。
- 推送被拒就重新同步、复核后重试，直到远端包含本次提交；不强制推送，不覆盖无关工作。

## 完成后构建

- 项目改动完成后，必须在项目根目录执行 `bun run build`（打包并安装），再汇报结果。
