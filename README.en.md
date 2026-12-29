# Smart UI

[![npm](https://img.shields.io/npm/v/dsh-smart-ui?color=2b7fff&label=npm)](https://www.npmjs.com/package/dsh-smart-ui)

[简体中文](./README.md) | English

Give DeepSeek Harness agents a way to grow interactive interfaces inside a reply. The model submits declarative JSON; after validation the plugin renders a calculator, comparison table, trend chart or small planner below the answer text. Calculations run locally in the browser.

## What it can do

- **Change assumptions, see the result**: sliders, number fields and selects drive metrics, tables and charts, recalculating as you edit.
- **Compare alternatives**: align several criteria in one place and see the trade-offs together.
- **See patterns**: line and bar charts offer hover details, arrow-key inspection, reference lines and value labels.
- **Stay in the flow**: the model describes content only; the renderer chooses an inline, light card or analysis layout automatically.

Components: `stack`, `grid`, `details`, `switcher`, `text`, `metric`, `slider`, `number`, `select`, `toggle`, `button`, `table`, `chart`, `callout`, `divider`.

## Install

Search for `dsh-smart-ui` in the DeepSeek Harness plugin market, or install the package from the plugin manager. From the command line:

```sh
dsh plugin --profile desktop add dsh-smart-ui
```

Use `desktop` for the desktop app and `web` for a standalone web profile. If the earlier local development copy (old package name `dsh-intelligent-ui`) is still enabled, disable it before enabling this package so `smart_ui` is not registered twice.

Supports DSH `^0.4.0-rc.1`, including **0.4.0-rc.2**. For DSH 0.3.0-rc.5, install `dsh-smart-ui@0.1.0`. It uses the `tool.call.toolview` and `conversation.chat.turnTail` client slots.

## Usage

Ask a question that benefits from exploring values — for example, “build me a savings calculator with adjustable parameters”. The agent calls `smart_ui` when it fits. The interface appears at the end of that reply, above the feedback buttons, not folded into a tool step.

The default proactive policy is balanced. The model decides from the task whether a UI helps; there are no fixed keywords. Expected behaviour, depending on the model:

| User intent | Typical response |
|---|---|
| «Same loan: 20 or 30 years?» | Let the user change the term and compare payment and total interest |
| «When did these views start growing?» | Plot the trend when enough data exists and state the change briefly |
| «Which of these phones balances battery, weight and price?» | Compare them side by side when reliable data is available |
| «What is the payment? Just the number, please.» | Answer directly |
| «When does Smart UI trigger?» | Explain the rules without rendering a card |

An explicit request for `smart_ui` or an interactive interface is called in that turn; a request for text-only is respected; no observations are invented when data is missing.

### Three automatic layouts

The model needs no style fields. The renderer chooses a frame from the whole node tree, and a view switch, value change or expanded detail keeps the same layout.

| Form | Best for | Examples |
|---|---|---|
| Inline | One chart, one table or a few read-only metrics, aligned with the answer's left edge | [Weekly views](./examples/weekly-trend.json), [Phone comparison](./examples/phone-comparison.json) |
| Light card | Simple inputs and simulations with a faint surface and fine border | [Mortgage](./examples/mortgage.json), [Travel budget](./examples/travel-budget.json) |
| Analysis | Several metrics, charts combined with inputs, view switching or more complex content | [Five-year compound interest](./examples/investment.json), [Douyin traffic model](./examples/douyin-traffic-analyzer.json) |

### Design and interaction

- Inherits DSH typography, colours and light/dark themes; hierarchy separates headline, body and notes, with the main result most prominent.
- Put optional parameters and methodology in `details`; use `switcher` to toggle a chart and a table of the same data.
- Charts support hover; once focused, use the left and right arrows to inspect points and Escape to dismiss the tooltip.
- Controls and values have restrained transitions, disabled under prefers-reduced-motion.
- An invalid number keeps the last valid value and shows the allowed range instead of turning the page into placeholders.

## Examples

- [Savings calculator](./examples/savings-calculator.json): compound growth from a monthly deposit.
- [Weekend planner](./examples/weekend-planner.json): the trade-off between two plans.
- [Douyin traffic model](./examples/douyin-traffic-analyzer.json): a lead health score; expand “编辑基础数据” to enter real numbers and switch between chart and table. Move the simulated completion rate from 35% to 15% to see the simulated score change while the actual score stays put.
- [Mortgage](./examples/mortgage.json), [Travel budget](./examples/travel-budget.json): light calculators.
- [Five-year compound interest](./examples/investment.json), [Weekly views](./examples/weekly-trend.json), [Phone comparison](./examples/phone-comparison.json): chart and table scenarios.

## Limits

- Only the declarative component allow-list is accepted. Model-generated HTML, CSS or JavaScript is never executed.
- Expressions support arithmetic, parentheses and `min` / `max` / `round` / `floor` / `ceil` / `abs` / `sqrt` / `pow` / `pi`; `min` / `max` take at least one argument, `pow` takes exactly two, and the other functions take exactly one. Variables come from numeric, boolean or string values in `initial`; toggle values participate in arithmetic as 0 or 1, and small nonzero decimals keep significant digits (scientific notation below 1e-6). `initial` cannot use the reserved name `pi`.
- `slider` initial values must lie within `min`–`max` and align with the `min + step` grid (default step 1); `number` initial values must lie within any given bounds; `select` initial values must match both the value and type of an option; `toggle` initial values must be boolean. Non-evaluable initial expressions are rejected by the tool call, and runtime errors are reported on the affected values instead of silently showing `—`.
- Interactive state lives in the current browser's `localStorage`, keyed by `sessionId + callId`. It survives reloads from the same origin, but not another device or cleared site data.
- Streaming progressive renders, sending interaction results back to the agent and host storage are not implemented yet.

## Development and verification

```sh
npm test
```

See [docs/PROTOCOL.en.md](./docs/PROTOCOL.en.md) for the protocol reference (the Chinese original is [docs/PROTOCOL.md](./docs/PROTOCOL.md)).

## License

Starting with 0.1.1, this package is licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE). In addition to the MIT-style terms, it excludes Anthropic, PBC, its affiliates and Claude products/services from using the Work; commercial use by non-excluded parties is allowed. It is source-available and not an OSI-approved open-source license. Versions already released under MIT remain MIT.

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
