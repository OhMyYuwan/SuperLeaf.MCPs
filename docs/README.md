# SuperLeaf MCP Catalog 文档

这里是给维护者和技术同学使用的 MCP 适配文档。目标是让新增 MCP
时优先提交数据化的 preset、风险说明和验证用例，而不是为某一个 MCP
在前端写特殊分支。

SuperLeaf 主应用会读取这个 catalog，把每个 MCP 当作市场条目来展示和启动。
这个仓库只负责描述 MCP 的事实：它从哪里来、如何启动、需要哪些环境变量、
默认允许哪些工具、有什么风险、验证到了什么程度。

## 快速入口

- 新增一个 MCP：阅读 [新增 MCP preset](adding-mcp.md)。
- 判断能否标记为 `verified`：阅读 [验证与 golden test](verification.md)。
- 查看现有配置示例：
  - `presets/academic_research/semantic-scholar.json`
  - `presets/academic_research/paper-search.json`
  - `golden-tests/academic_research/rag-evaluation.json`

## 工作流

1. 先确认 MCP 的来源、启动命令和 transport。
2. 在 `presets/<category>/` 下新增或修改 preset JSON。
3. 在 `catalog.json` 里登记 preset 路径。
4. 根据工具能力补充 `tool_policy`、`risk` 和 `verification`。
5. 如果有关键场景，补充 `golden-tests/<category>/` 下的测试用例。
6. 只在有可复现证据时把 `verification.status` 提升为 `verified`。

大多数变更只应该发生在这个仓库里。除非通用 catalog schema 无法表达一个
能力，否则不要为了某个 MCP 去改 SuperLeaf 前端。

## 目录结构

```text
SuperLeaf.MCPs/
  README.md                         仓库首页，介绍 catalog 模型
  catalog.json                      MCP preset 路径索引
  docs/
    README.md                       本文档
    adding-mcp.md                   新增 preset 的字段规则
    verification.md                 probe 和 golden test 标准
  presets/
    <category>/
      <mcp-name>.json               MCP 启动、工具、风险和验证配置
  golden-tests/
    <category>/
      <test-name>.json              关键能力回归测试
  reports/
    <preset-id>.latest.json         可选的最近一次验证摘要
```

## Preset 负责什么

每个 preset 是一个可被主应用消费的 MCP 描述文件，应该包含：

- MCP server 的启动信息：`command`、`args`、`transport`、环境变量名。
- 来源信息：GitHub repo、项目主页或其他可追溯来源。
- 工具策略：默认暴露哪些 tools，推荐哪些 tools，哪些 tools 有风险。
- 风险标签：网络访问、文件读写、代码执行、数据库写入、敏感数据传输等。
- 验证状态：`verified`、`exploratory`、`degraded` 或 `deprecated`。
- 已知限制：rate limit、API key 依赖、结果噪声、平台限制等。

Preset 不是运行日志，也不是产品文案。描述要短、准、可验证。

## Catalog 负责什么

`catalog.json` 是入口索引。主应用从这里找到所有 preset 路径，再逐个读取
JSON 配置。新增 preset 后如果忘记登记到 `catalog.json`，主应用就不会展示它。

路径必须相对仓库根目录，例如：

```json
{
  "presets": [
    "presets/academic_research/semantic-scholar.json"
  ]
}
```

## Verification 负责什么

SuperLeaf 区分“能连上”和“真的可用”：

- `exploratory`：服务能启动，`tools/list` 能返回预期工具，但还没有足够证据
  证明它适合默认推荐。
- `verified`：通过 probe，并且关键 golden test 能稳定得到预期结果。
- `degraded`：能启动但结果不稳定、工具缺失或能力明显低于描述。
- `deprecated`：保留历史记录，但不建议继续使用。

如果一次验证结果值得留存，可以把摘要放到 `reports/`。不要保存完整原始
API payload，也不要把 report 当成配置来源。

## 这里应该放什么

- MCP server 的可复现启动配置。
- 环境变量名、是否必需、用途说明。
- 工具默认暴露策略和危险工具说明。
- 风险标签、已知限制、适用场景。
- 面向关键场景的 golden test。
- 对 noisy stdio、非标准启动命令、rate limit 的兼容说明。

## 这里不应该放什么

- 用户真实 API key 或任何明文 secret。
- 针对单个 MCP 的前端定制渲染逻辑。
- 大段原始日志。必要时只把摘要报告放到 `reports/`。
- 没有可复现验证记录却标记为 `verified` 的 preset。
- 只描述愿景、没有启动配置或验证证据的占位条目。

## 命名约定

- `id` 使用稳定的 snake_case，例如 `semantic_scholar`。
- `qualified_name` 和 `name` 默认使用 `owner@mcp-name`。
- GitHub 项目的 `owner` 尽量与 GitHub owner 保持一致。
- 分类优先复用已有目录，例如 `academic_research`、`web_search`、
  `git_github`、`file_system`、`database`、`developer_tools`、`browser`。
- 风险标签优先复用 [新增 MCP preset](adding-mcp.md) 中列出的标准值。

## 本地预览

仓库包含一个无依赖的静态文档站点，位于 `web/`。本地预览：

```bash
python3 -m http.server 4177
```

然后打开：

```text
http://127.0.0.1:4177/web/
```

## ACP 路由

主项目里与 MCP catalog 相关的工作走：

```text
Capability: native-agent-skills
Slice: mcp-catalog
```

优先阅读：

- `OhMyYuwan/SuperLeaf.MCPs`
- `services/backend/app/services/mcp_catalog_service.py`
- `services/backend/app/services/mcp_tool_service.py`
- `services/frontend/src/features/right-panel/TeamTab.tsx`
- `services/frontend/src/stores/nativeAgentStore.ts`
- `services/frontend/src/services/backendApi.ts`
