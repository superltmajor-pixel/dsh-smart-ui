# Smart UI v0.1 协议

[English](./PROTOCOL.en.md) | 简体中文

`smart_ui` 工具接收一个 JSON 对象参数 `spec`，结构如下（校验器也兼容直接传 JSON 字符串）。

## 顶层

```json
{
  "version": "0.1",
  "title": "可选标题",
  "description": "可选说明",
  "initial": { "monthly": 1000, "years": 10 },
  "root": {
    "type": "stack",
    "children": [
      { "type": "metric", "label": "累计本金", "value": { "expr": "monthly * 12 * years" }, "suffix": "元", "emphasis": "primary" },
      { "type": "slider", "bind": "years", "label": "存入年数", "min": 1, "max": 30 },
      { "type": "details", "label": "调整月存款", "children": [
        { "type": "number", "bind": "monthly", "label": "每月存入", "min": 0 }
      ] }
    ]
  }
}
```

- `initial` 的值只能是数字、布尔值或字符串；所有 `bind` 都必须在这里声明，且不能使用保留名 `pi`。`slider` 初值须在 `min`–`max` 内并对齐 `min + step` 刻度（未写 `step` 按 1）；`number` 初值须在给定范围内；`select` 初值须与某个选项的值及类型一致；`toggle` 初值须为布尔值。
- `root` 是一棵节点树。

## 对话中的视觉规范

客户端依据完整节点树决定外框。模型只描述内容，不需要传样式字段。切换视图、调整数值和展开详情都保留同一种外框。所有内容仍在本轮回复末尾。

|形式|适用条件|回归示例（examples 目录）|
|---|---|---|
|嵌入|独立图表、表格或少量只读指标，与正文左侧对齐|weekly-trend.json、phone-comparison.json|
|轻容器|简单输入或模拟，12px 上下留白，背景轻微着色|mortgage.json、travel-budget.json|
|分析|含视图切换、多图表、图表搭配输入或指标，或复杂内容|investment.json、douyin-traffic-analyzer.json|

分析布局也适用于超过 4 个控件、4 个指标或 7 个叶节点的内容。折叠区计作一个控件，重置按钮不占控件额度。视觉层级从主结果开始，辅助指标并排，次要参数收进详情。标题 15px，正文 13px，说明 12px。继承宿主字体和主题色。按钮与输入框采用 8px 圆角，外框 12px。短反馈为 120ms，遵循减少动态效果设置。

### 回归检查

在插件目录运行 `npm test` 检查协议、布局选择、滑块边界、基准线避让和键盘状态。目测时逐个把上表 JSON 作为 `smart_ui` 的 `spec` 传入。分别检查明暗主题与约 320px、640px 内容宽度。

- 单图标题和表格首列对齐正文。窄表只在表格内部横向滚动。
- 房贷月供调整后可重置。旅行预算在 1 天时不计住宿，窄栏输入框换行。
- 投资收益率跨过零时关注刻度和基准。抖音示例切换表格后保留模拟值。
- 图表聚焦后左右键查看数据，指针移出后恢复键盘位置，Esc 关闭提示。检查深色背景中柱体的亮度与标签避让。

## 节点

| type | 字段 |
|---|---|
| `stack` | `children`，可选 `gap: sm / md / lg` |
| `grid` | `children`，可选 `columns: 1..4` |
| `details` | `label`（1–160 字符）、`children`（1–40 个节点），可选 `open` 布尔值，默认收起 |
| `switcher` | `labels`（2–4 个不同标签，每项 1–40 字符）、`children`（等长节点数组）。默认显示第一项，多节点视图用 `stack` 包裹 |
| `text` | `text`，可选 `tone: default / muted / strong` |
| `metric` | `label`，`value`，可选 `hint`、`suffix`、`emphasis`（`primary` 主指标、`secondary` 常规指标，默认、`quiet` 辅助指标） |
| `slider` | `bind`，`label`，`min`，`max`，可选 `step`、`suffix` |
| `number` | `bind`，`label`，可选 `min`、`max`、`step`、`suffix` |
| `select` | `bind`，`label`，`options: [{ label, value }]` |
| `toggle` | `bind`，`label` |
| `button` | `label`，`action`，可选 `variant: primary / secondary` |
| `table` | `columns: [{ key, label }]`，`rows`，可选 `caption` |
| `chart` | `kind: bar / line`，`categories`，`series: [{ label, values }]`，可选 `height`、`referenceLine`（数值基准线）、`referenceLabel`、`showValues`（柱顶数值，单系列柱状默认开启） |
| `callout` | `text`，可选 `tone: info / warn / success` |
| `divider` | 无 |

`details` 和 `switcher` 的标签不能全为空白。每个视图都使用顶层 `initial`，即使默认隐藏的节点也会校验。下面的节点可放入 `root`，用来切换同一组数据的两个视图。

```json
{
  "type": "switcher",
  "labels": ["图表", "表格"],
  "children": [
    { "type": "chart", "kind": "bar", "categories": ["一月", "二月"], "series": [{ "label": "订单", "values": [12, 18] }] },
    { "type": "table", "columns": [{ "key": "month", "label": "月份" }, { "key": "count", "label": "订单" }], "rows": [{ "month": "一月", "count": 12 }, { "month": "二月", "count": 18 }] }
  ]
}
```

`button.action` 支持以下两种写法，任选其一。

```json
{ "type": "reset" }
```

```json
{ "type": "set", "bind": "years", "value": 20 }
```

## 值表达式

`metric.value`、`table` 单元格和 `chart` 的数值可以写字面量，或：

```json
{ "expr": "monthly * (((1 + annualRate / 100 / 12) ^ (years * 12)) - 1) / (annualRate / 100 / 12)" }
```

表达式支持 `+ - * / % ^`、括号、`min`、`max`、`round`、`floor`、`ceil`、`abs`、`sqrt`、`pow` 和常量 `pi`。`min` / `max` 至少 1 个参数，`pow` 恰好 2 个，其余函数恰好 1 个。变量只能来自 `initial`。表达式在浏览器本地计算，不调用模型或网络。
