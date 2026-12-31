# Contributing to Valen Team

[简体中文](#简体中文)

Welcome! This guide applies to both human contributors and coding agents across [Valen Team](https://github.com/Valen-Team) repositories. Both English and Chinese are welcome in issues and pull requests.

## Choose the right repository

| Area | Repository |
| :--- | :--- |
| Valen-Decision models, training, serving & inference | [Valen-Team/Valen](https://github.com/Valen-Team/Valen/issues) |
| Valen Skydive desktop agent | [Valen-Team/valen-skydive](https://github.com/Valen-Team/valen-skydive/issues) |
| Roller agent trajectory collection & benchmark grading | [Valen-Team/Roller](https://github.com/Valen-Team/Roller/issues) |
| JevalKit decision model evaluation & leaderboard | [Valen-Team/JevalKit](https://github.com/Valen-Team/JevalKit/issues) |
| Client SDKs (Python / JS & TS / C++) | [valen-sdk-python](https://github.com/Valen-Team/valen-sdk-python/issues) · [valen-sdk-js](https://github.com/Valen-Team/valen-sdk-js/issues) · [valen-sdk-cpp](https://github.com/Valen-Team/valen-sdk-cpp/issues) |
| Workflow integrations & coding agent skills | [valen-integrations](https://github.com/Valen-Team/valen-integrations/issues) · [skills](https://github.com/Valen-Team/skills/issues) |
| Awesome-RSI curated research list | [Valen-Team/Awesome-RSI](https://github.com/Valen-Team/Awesome-RSI/issues) |
| Website, bilingual docs, blogs & cookbook | [Valen-Team/valen-team.github.io](https://github.com/Valen-Team/valen-team.github.io/issues) |

If a repository has its own `CONTRIBUTING.md`, follow its build and test commands in addition to this guide.

## Ways to contribute

- **Report a bug or share an independent reproduction:** Open an issue using the repository form with versions, minimal steps, and redacted logs. Independent evaluations and reproductions are especially valuable.
- **Suggest a feature or integration:** Describe the problem, expected outcome, and relevant constraints. For larger changes, open an issue to align on scope before writing code.
- **Submit a pull request:**
  1. Fork the repository and branch from `main`.
  2. Keep changes focused, minimal, and consistent with existing code style.
  3. Add or update tests where behavior changes, and keep English and Chinese docs in sync when changing shared user-facing documentation.
  4. Run the repository's local checks before opening the PR, and report what you actually verified (plus any platforms or environments you could not test).

Coding agents should follow the same workflow, respect repository instructions where present, and never include credentials, private data, model weights, or generated build artifacts.

## Community & security

- **Chat:** [Discord](https://discord.gg/TcVX8ks7bw) · [WeChat community page](https://valen-team.github.io/community/)
- **Code of Conduct:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- **Security vulnerabilities:** Report privately via the repository's **Security** tab ([SECURITY.md](SECURITY.md)).

Contributions are made under each repository's license (Apache 2.0 unless noted otherwise).

---

## 简体中文

欢迎参与 [Valen Team（万澜）](https://github.com/Valen-Team) 开源项目！本指南同时面向人类贡献者与 Coding Agent，Issue 和 PR 均欢迎使用中文或英文。

### 选择对应的仓库

| 方向 | 仓库 |
| :--- | :--- |
| Valen-Decision 模型、训练、推理与部署 | [Valen-Team/Valen](https://github.com/Valen-Team/Valen/issues) |
| Valen Skydive 桌面智能体 | [Valen-Team/valen-skydive](https://github.com/Valen-Team/valen-skydive/issues) |
| Roller Agent 轨迹采集与基准评分 | [Valen-Team/Roller](https://github.com/Valen-Team/Roller/issues) |
| JevalKit 决策模型评测与排行榜 | [Valen-Team/JevalKit](https://github.com/Valen-Team/JevalKit/issues) |
| 客户端 SDK（Python / JS & TS / C++） | [valen-sdk-python](https://github.com/Valen-Team/valen-sdk-python/issues) · [valen-sdk-js](https://github.com/Valen-Team/valen-sdk-js/issues) · [valen-sdk-cpp](https://github.com/Valen-Team/valen-sdk-cpp/issues) |
| 工作流集成与 Agent Skills | [valen-integrations](https://github.com/Valen-Team/valen-integrations/issues) · [skills](https://github.com/Valen-Team/skills/issues) |
| Awesome-RSI 研究合集 | [Valen-Team/Awesome-RSI](https://github.com/Valen-Team/Awesome-RSI/issues) |
| 官网、中英文文档、博客与 Cookbook | [Valen-Team/valen-team.github.io](https://github.com/Valen-Team/valen-team.github.io/issues) |

若具体仓库包含自己的 `CONTRIBUTING.md`，请同时遵循其本地构建与测试命令。

### 参与方式

- **反馈问题或分享独立复现：** 使用对应仓库的 Issue 模板提交版本、最小复现步骤与脱敏日志；欢迎提交模型/基准的独立复现结果。
- **提出功能建议：** 说明使用场景、卡点和预期结果；涉及较大架构变动时，建议先开 Issue 对齐方案再写代码。
- **提交 Pull Request：**
  1. Fork 仓库并从最新 `main` 拉出分支。
  2. 改动聚焦单一目标，保持代码简洁并与现有风格一致。
  3. 行为变化请补充或更新测试；涉及公开文档时同步维护中英文。
  4. 提交前运行对应仓库的本地检查，并在 PR 中如实说明已验证项与未覆盖的环境/平台。

Coding Agent 请遵守相同流程，提交中严禁包含密钥、私密数据、模型权重或构建产物。

### 社区与安全

- **交流渠道：** [Discord](https://discord.gg/TcVX8ks7bw) · [微信交流群页面](https://valen-team.github.io/zh-Hans/community/)
- **行为准则：** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md#简体中文)
- **安全漏洞：** 请通过对应仓库的 **Security** 标签页私下报告（详见 [SECURITY.md](SECURITY.md#简体中文)）。

除仓库另有说明外，所有贡献均遵循对应仓库的开源协议（默认 Apache 2.0）。
