# Smart UI v0.1 protocol

The `smart_ui` tool takes one JSON object argument, `spec`, structured as below (the validator also accepts a JSON string).

## Top level

```json
{
  "version": "0.1",
  "title": "Optional title",
  "description": "Optional description",
  "initial": { "monthly": 1000, "years": 10 },
  "root": {
    "type": "stack",
    "children": [
      { "type": "metric", "label": "Total contributions", "value": { "expr": "monthly * 12 * years" }, "suffix": " CNY", "emphasis": "primary" },
      { "type": "slider", "bind": "years", "label": "Years", "min": 1, "max": 30 },
      { "type": "details", "label": "Adjust monthly deposit", "children": [
        { "type": "number", "bind": "monthly", "label": "Monthly deposit", "min": 0 }
      ] }
    ]
  }
}
```

- `initial` values can only be numbers, booleans or strings; every `bind` must be declared here, and the reserved name `pi` cannot be used. `slider` initial values must lie within `min`–`max` and align with the `min + step` grid (default step 1); `number` initial values must lie within any given bounds; `select` initial values must match both the value and type of an option; `toggle` initial values must be boolean.
- `root` is a node tree.

## Visual guidelines inside a conversation

The client chooses the frame from the complete node tree. The model describes content only and passes no style fields. Switching views, changing values and expanding details all keep the same frame. Everything stays at the end of the reply in the current turn.

| Form | When | Regression examples (examples directory) |
|---|---|---|
| Inline | A standalone chart, table or a few read-only metrics, aligned with the answer's left edge | weekly-trend.json, phone-comparison.json |
| Light card | Simple inputs or simulations, 12px vertical padding, faintly tinted background | mortgage.json, travel-budget.json |
| Analysis | View switching, several charts, charts combined with inputs or metrics, or complex content | investment.json, douyin-traffic-analyzer.json |

Analysis also applies above 4 controls, 4 metrics or 7 leaf nodes. A details block counts as one control; reset buttons do not use the control budget. Start visual hierarchy from the main result, put supporting metrics side by side, and tuck optional parameters into details. Title 15px, body 13px, notes 12px. Inherit the host font and theme colours. Buttons and inputs use 8px radius; outer frames 12px. Short feedback is 120ms and respects reduced motion.

### Regression check

Run `npm test` in the plugin directory to check the protocol, layout choice, slider bounds, reference-line label avoidance and keyboard state. For visual checks, pass each JSON in the table above as the `spec` of `smart_ui`. Check light and dark themes separately at about 320px and 640px content widths.

- An inline chart title and table first column align with answer text. Narrow tables scroll only inside the table.
- Mortgage values can be changed and reset. A one-day travel budget excludes lodging; narrow inputs wrap onto their own lines.
- Check the tick marks and reference when investment returns cross zero. In the Douyin example, a switched table keeps the simulated value.
- After focusing a chart, use the left/right arrows to inspect values; pointer exit restores the keyboard position, Escape closes the tooltip. Check bar brightness and value-label avoidance on dark backgrounds.

## Nodes

| type | Fields |
|---|---|
| `stack` | `children`, optional `gap: sm / md / lg` |
| `grid` | `children`, optional `columns: 1..4` |
| `details` | `label` (1–160 characters), `children` (1–40 nodes), optional boolean `open`, collapsed by default |
| `switcher` | `labels` (2–4 distinct labels, each 1–40 characters), `children` (same-length node array). The first view is shown by default; wrap multiple nodes in `stack` |
| `text` | `text`, optional `tone: default / muted / strong` |
| `metric` | `label`, `value`, optional `hint`, `suffix`, `emphasis` (`primary` main metric, `secondary` regular metric, the default, `quiet` supporting metric) |
| `slider` | `bind`, `label`, `min`, `max`, optional `step`, `suffix` |
| `number` | `bind`, `label`, optional `min`, `max`, `step`, `suffix` |
| `select` | `bind`, `label`, `options: [{ label, value }]` |
| `toggle` | `bind`, `label` |
| `button` | `label`, `action`, optional `variant: primary / secondary` |
| `table` | `columns: [{ key, label }]`, `rows`, optional `caption` |
| `chart` | `kind: bar / line`, `categories`, `series: [{ label, values }]`, optional `height`, `referenceLine` (numeric baseline), `referenceLabel`, `showValues` (bar-top values, on by default for single-series bars) |
| `callout` | `text`, optional `tone: info / warn / success` |
| `divider` | none |

`details` and `switcher` labels cannot be entirely whitespace. Every view uses the top-level `initial`; hidden nodes are validated too. The node below can live in `root` to switch between two views of the same data.

```json
{
  "type": "switcher",
  "labels": ["Chart", "Table"],
  "children": [
    { "type": "chart", "kind": "bar", "categories": ["Jan", "Feb"], "series": [{ "label": "Orders", "values": [12, 18] }] },
    { "type": "table", "columns": [{ "key": "month", "label": "Month" }, { "key": "count", "label": "Orders" }], "rows": [{ "month": "Jan", "count": 12 }, { "month": "Feb", "count": 18 }] }
  ]
}
```

`button.action` accepts either of the following:

```json
{ "type": "reset" }
```

```json
{ "type": "set", "bind": "years", "value": 20 }
```

## Value expressions

`metric.value`, `table` cells and `chart` values may be literals or:

```json
{ "expr": "monthly * (((1 + annualRate / 100 / 12) ^ (years * 12)) - 1) / (annualRate / 100 / 12)" }
```

Expressions support `+ - * / % ^`, parentheses, `min`, `max`, `round`, `floor`, `ceil`, `abs`, `sqrt`, `pow` and the constant `pi`. `min` / `max` take at least one argument, `pow` takes exactly two, and the other functions take exactly one. Variables can only come from `initial`. Expressions are evaluated locally in the browser, with no model or network call.
