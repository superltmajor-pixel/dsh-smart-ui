# 智能 UI · Smart UI

[![npm](https://img.shields.io/npm/v/dsh-smart-ui?color=2b7fff&label=npm)](https://www.npmjs.com/package/dsh-smart-ui)

[English](./README.en.md) | 简体中文

让 DeepSeek Harness 的 Agent 在回答里生成可交互的界面。模型提交声明式 JSON，插件校验后在本轮回复正文下方渲染计算器、对比表、趋势图或小型规划器；计算在浏览器本地完成。

## 能做什么

- **调参数看结果**：滑块、数字框和选择项可以驱动指标、表格与图表，改一个字就重新计算。
- **比较方案**：同一组维度并排对齐，把取舍放在一处。
- **看清趋势**：折线图和柱状图支持悬停提示、方向键查看、基准线和柱顶数值。
- **保持对话的节奏**：模型只描述内容，渲染器自动选择嵌入、轻容器或完整分析布局。

组件包括 `stack`、`grid`、`details`、`switcher`、`text`、`metric`、`slider`、`number`、`select`、`toggle`、`button`、`table`、`chart`、`callout`、`divider`。

## 安装

在 DeepSeek Harness 的插件市场搜索 `dsh-smart-ui`，或在插件管理器中安装本包。命令行：

```sh
dsh plugin --profile desktop add dsh-smart-ui
```

`desktop` 用于桌面应用，`web` 用于独立的 Web profile。若此前的本地开发副本（旧包名 `dsh-intelligent-ui`）仍在启用，请先停用它再启用本包，避免重复注册 `smart_ui`。

支持 DSH `^0.4.0-rc.1`，包含 **0.4.0-rc.2**。仍在用 DSH 0.3.0-rc.5 的用户可安装 `dsh-smart-ui@0.1.0`。需要 DSH 提供 `tool.call.toolview` 与 `conversation.chat.turnTail` 两个客户端插槽。

## 使用

不用记命令或打开额外面板，直接提一个适合推演的问题即可，例如“帮我做一个可以调参数的储蓄计算器”。Agent 会按需调用 `smart_ui`；界面显示在该轮回复末尾、点赞按钮上方，不会被折叠进工具执行步骤。

当前采用均衡的主动触发策略。模型会根据任务判断要不要使用界面，不依赖固定关键词；以下是预期行为，实际选择取决于模型。

| 用户意图 | 预期响应 |
|---|---|
| 同样的贷款，20 年和 30 年怎么选？ | 让用户调年限，对照月供和总利息 |
| 这组播放量哪天开始明显增长？ | 数据足够时绘制趋势图，简述关键变化 |
| 这三款手机的续航、重量和价格怎么取舍？ | 有可靠数据时并排比较 |
| 固定条件下月供多少？只告诉我数字 | 直接给结果 |
| 智能 UI 在什么情况下触发？ | 解释规则，无需展示卡片 |

明确要求使用 `smart_ui` 或互动界面时会在当轮调用；要求纯文字时遵从指定格式；缺少实测数据时不会编造观测值。

### 三种自适应布局

模型不需要传样式字段。渲染器根据整棵节点树选择外框，切换视图、调整数值或展开详情都保留同一种布局。

| 形式 | 适用内容 | 样例 |
|---|---|---|
| 嵌入 | 单图、单表或少量只读指标，左边与正文对齐 | [一周播放量趋势](./examples/weekly-trend.json)、[手机参数对比](./examples/phone-comparison.json) |
| 轻容器 | 简单的输入与模拟，淡背景与细边框 | [房贷月供](./examples/mortgage.json)、[旅行预算](./examples/travel-budget.json) |
| 分析 | 多指标、图表搭配输入、视图切换或较复杂的内容 | [五年复利模拟](./examples/investment.json)、[抖音流量分析模型](./examples/douyin-traffic-analyzer.json) |

### 设计与交互

- 继承 DSH 的字体、颜色与明暗主题；标题、正文、说明分层，主结果最醒目。
- 次要参数和计算依据可用 `details` 收起；同一组数据的图表与表格可用 `switcher` 切换。
- 图表支持悬停查看；聚焦后用左右方向键逐项查看，Esc 收起提示。
- 控件和数值变化提供克制的过渡；系统开启“减少动态效果”时关闭。
- 输入无效时保留上次有效值并给出范围提示；空输入不会把全表变成占位符。

## 样例

- [储蓄计算器](./examples/savings-calculator.json)：复利与每月存入的长期积累。
- [周末安排对比](./examples/weekend-planner.json)：两个方案的权衡。
- [抖音流量分析模型](./examples/douyin-traffic-analyzer.json)：综合健康度为主指标；展开「修改基础数据」录入实际值，切换图表和表格看差距。模拟完播率从 35% 调到 15%，可看模拟分数变化，实际评分不变。
- [房贷月供](./examples/mortgage.json)、[旅行预算](./examples/travel-budget.json)：轻量计算器。
- [五年复利模拟](./examples/investment.json)、[一周播放量趋势](./examples/weekly-trend.json)、[手机参数对比](./examples/phone-comparison.json)：图表与表格场景。

## 边界

- 只接受声明式组件白名单，不执行模型生成的 HTML、CSS 或 JavaScript。
- 表达式只支持算术、括号和 `min` / `max` / `round` / `floor` / `ceil` / `abs` / `sqrt` / `pow` / `pi`；`min` / `max` 至少 1 个参数，`pow` 恰好 2 个，其余函数恰好 1 个。变量来自 `initial` 的数值、布尔值或字符串；开关变量在算式中按 0/1 参与计算，小于 1 的非零数值保留有效数字（小于 1e-6 时用科学计数法）。`initial` 不能使用保留名 `pi`。
- `slider` 初值须在 `min`–`max` 内并对齐 `min + step` 刻度（未写 `step` 按 1）；`number` 初值须在给定范围内；`select` 初值须与某个选项的值及类型一致；`toggle` 初值须为布尔值。初值无法计算时工具调用直接报错；运行中调参出错会在对应位置提示，不再静默显示 `—`。
- 交互状态保存在当前浏览器的 `localStorage` 中，按 `sessionId + callId` 隔离；同一浏览器源刷新可恢复，跨设备或清理站点数据不保留。
- 流式渐进渲染、向 Agent 回传操作结果、持久化到 Host 存储尚未实现。

## 开发与验证

```sh
npm test
```

协议细节见 [docs/PROTOCOL.md](./docs/PROTOCOL.md)，英文版见 [docs/PROTOCOL.en.md](./docs/PROTOCOL.en.md)。

## 许可证

从 0.1.1 起采用 [MIT + NO CLAUDE License（MITNC-1.0）](LICENSE)。在 MIT 式授权基础上，明确排除 Anthropic, PBC、其关联方及 Claude 产品/服务使用本作品；非排除主体的正常使用与商业使用不受限制。该协议属于 source-available，不是 OSI 认证的开源协议。此前已按 MIT 发布的版本仍为 MIT。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
