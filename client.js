// Client runtime for dsh-smart-ui. It renders declarative Smart UI v0.1
// specifications inside the official tool.call.toolview slot. No model-supplied
// HTML, CSS, or JavaScript is executed.
window.__ModuleLoader__.load({
  id: 'dsh-smart-ui',
  factory(require) {
    'use strict';
    const React = require('react');
    const h = React.createElement;
    const NS = 'smart-ui';

    const COPY = {
      zh: {
        preparing: '正在生成交互界面…',
        invalid: '界面描述无效',
        error: '界面未能生成',
        validated: '交互界面已通过校验',
        calculationError: '无法计算，请调整输入',
        chartPartial: '部分数据无法计算，图中已略去相应数据点。请调整输入。',
        chartHelp: '用左右方向键查看数据，按 Esc 收起提示。',
        range: '范围',
        invalidNumber: '请输入有效数值，当前沿用上次有效值',
      },
      en: {
        preparing: 'Building interactive UI…',
        invalid: 'Invalid UI specification',
        error: 'The interface could not be rendered',
        validated: 'Interactive UI validated',
        calculationError: 'Cannot calculate. Adjust the inputs.',
        chartPartial: 'Some values could not be calculated and are missing from the chart. Adjust the inputs.',
        chartHelp: 'Use left and right arrows to inspect values. Escape hides the tooltip.',
        range: 'Range',
        invalidNumber: 'Enter a valid number. Using the last valid value.',
      },
    };

    const CSS = `
.dsh-iui-tail{display:flex;flex-direction:column;gap:20px;margin:8px 0;min-width:0;container-type:inline-size}
.dsh-iui-card{
  --accent:var(--dsw-alias-brand-primary,#4568d4);--soft:var(--dsw-alias-bg-layer-2,#f6f7f9);
  --muted:var(--dsw-alias-label-secondary,#646b76);--edge:var(--dsw-alias-border-l1,#e8eaed);
  --paper:var(--dsw-alias-bg-layer-1,#fff);--ink:var(--dsw-alias-label-primary,#1f2328);
  --radius:8px;--feedback:120ms;--space:12px;--small:12px;
  box-sizing:border-box;display:flex;flex-direction:column;container-type:inline-size;min-width:0;
  gap:var(--space);font:inherit;font-size:13px;line-height:1.55;font-variant-numeric:tabular-nums;
  color:var(--ink);overflow-wrap:anywhere
}
.dsh-iui-card[data-layout=inline]{--paper:var(--dsw-alias-bg-base,#fff);--space:8px}
.dsh-iui-card[data-layout=light]{padding:12px 16px;border:1px solid var(--edge);border-radius:12px;background:color-mix(in srgb,var(--soft) 40%,transparent)}
.dsh-iui-card[data-layout=analysis]{--space:14px;padding:16px 18px;border:1px solid var(--edge);border-radius:12px;background:var(--paper)}
@container(max-width:420px){.dsh-iui-card:not([data-layout=inline]){padding:12px;--space:12px}}
.dsh-iui-card *{box-sizing:border-box;min-width:0}
.dsh-iui-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:3px 12px}
.dsh-iui-head .dsh-iui-desc{grid-column:1/-1}
.dsh-iui-title{font-size:15px;font-weight:600;line-height:1.45}
.dsh-iui-desc{color:var(--muted);font-size:var(--small)}
.dsh-iui-stack{display:flex;flex-direction:column;gap:var(--space)}
.dsh-iui-stack.dsh-iui-gap-sm{gap:6px}
.dsh-iui-stack.dsh-iui-gap-lg{gap:20px}
.dsh-iui-grid{display:grid;gap:12px 18px}
.dsh-iui-text{white-space:pre-wrap}
.dsh-iui-muted{color:var(--dsw-alias-label-secondary,#667085)}
.dsh-iui-strong{font-weight:650}
.dsh-iui-metrics{display:flex;flex-direction:column;gap:3px}
.dsh-iui-metrics[data-emphasis=primary] .dsh-iui-metric-value{font-size:34px;letter-spacing:-.035em}
.dsh-iui-metrics[data-emphasis=quiet] .dsh-iui-metric-value{font-size:16px;font-weight:550}
.dsh-iui-metric-label{font-size:12px;color:var(--dsw-alias-label-secondary,#667085)}
.dsh-iui-metric-value{font-size:21px;font-weight:650;letter-spacing:-.01em;line-height:1.25}
.dsh-iui-metric-suffix{font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary,#667085);margin-left:3px}
.dsh-iui-metric-hint{font-size:12px;color:var(--muted)}
.dsh-iui-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.dsh-iui-field-head{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
.dsh-iui-field-label{font-size:12px;font-weight:550}
.dsh-iui-field-value{font-size:13px;font-weight:550;color:var(--accent)}
.dsh-iui-range,.dsh-iui-number{width:100%;min-width:0;font:inherit}
.dsh-iui-range{accent-color:var(--accent);cursor:pointer;height:26px;margin:0}
@media(forced-colors:none){
.dsh-iui-range{appearance:none;background:linear-gradient(to right,var(--accent) var(--progress),var(--dsw-alias-border-l2,#c5cad3) var(--progress)) center/100% 4px no-repeat}
.dsh-iui-range::-webkit-slider-thumb{appearance:none;width:15px;height:15px;background:var(--accent);border-radius:50%;transition:transform var(--feedback)}
.dsh-iui-range:hover::-webkit-slider-thumb{transform:scale(1.14)}
.dsh-iui-range::-moz-range-thumb{width:15px;height:15px;background:var(--accent);border:none;border-radius:50%}
}
.dsh-iui-number,.dsh-iui-select{height:34px;width:100%;font:inherit;padding:4px 9px;border:1px solid var(--edge);border-radius:var(--radius);background:var(--dsw-alias-bg-base,#fff);color:var(--ink)}
.dsh-iui-toggle{display:flex;align-items:center;gap:7px;font-size:12px}
.dsh-iui-toggle input{accent-color:var(--dsw-alias-brand-primary,#3156d9)}
.dsh-iui-button{min-height:32px;padding:6px 12px;border:1px solid var(--edge);border-radius:var(--radius);background:var(--paper);color:var(--ink);font:inherit;font-size:var(--small);cursor:pointer}
.dsh-iui-button,.dsh-iui-number,.dsh-iui-select{transition:border-color var(--feedback),background-color var(--feedback)}
.dsh-iui-button:hover,.dsh-iui-number:hover,.dsh-iui-select:hover{border-color:var(--accent)}
.dsh-iui-head .dsh-iui-button{border:none;color:var(--muted);background:transparent;padding:3px 6px;min-height:26px}
.dsh-iui-head .dsh-iui-button:hover{color:var(--accent);background:var(--soft)}
.dsh-iui-details>summary{cursor:pointer;font-size:13px;font-weight:550;padding:4px 0}
.dsh-iui-details>summary::marker{color:var(--muted);font-size:10px}
.dsh-iui-details>summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.dsh-iui-details[open]>summary{margin-bottom:10px}
.dsh-iui-switch{display:flex;flex-wrap:wrap;align-self:flex-start;background:var(--soft);border-radius:8px;padding:3px;gap:2px}
.dsh-iui-stack:has(>.dsh-iui-switch){gap:6px}
.dsh-iui-switch button{background:transparent;border:1px solid transparent;color:var(--muted);border-radius:6px;min-height:28px;padding:3px 12px}
.dsh-iui-switch button[aria-pressed=true]{background:var(--paper);color:inherit;border-color:var(--edge);font-weight:550}
.dsh-iui-button.dsh-iui-primary{background:var(--accent);border-color:var(--accent);color:var(--dsw-alias-bg-base,#fff)}
.dsh-iui-button:focus-visible,.dsh-iui-range:focus-visible,.dsh-iui-number:focus-visible,.dsh-iui-select:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#3156d9);outline-offset:2px}
.dsh-iui-callout{padding:8px 10px;border-left:3px solid var(--dsw-alias-brand-primary,#3156d9);border-radius:6px;background:var(--dsw-alias-bg-layer-2,#f6f7f9);font-size:12px;color:var(--dsw-alias-label-secondary,#667085)}
.dsh-iui-callout.dsh-iui-warn{border-left-color:var(--dsw-alias-state-warn-primary,#b26a00)}
.dsh-iui-callout.dsh-iui-success{border-left-color:var(--dsw-alias-state-success-primary,#16805a)}
.dsh-iui-divider{height:1px;background:var(--dsw-alias-border-l1,#d9dce3)}
.dsh-iui-table-wrap{overflow-x:auto}
.dsh-iui-table [data-numeric=true]{text-align:right}
.dsh-iui-table{width:100%;border-collapse:collapse;font-size:13px}
.dsh-iui-table th,.dsh-iui-table td{padding:9px 10px;text-align:left;border-bottom:1px solid var(--edge);white-space:nowrap}
.dsh-iui-table th{font-weight:550;color:var(--muted)}
.dsh-iui-table tr>:first-child{padding-left:0}
.dsh-iui-table tr>:last-child{padding-right:0}
.dsh-iui-table tbody tr:hover{background:var(--soft)}
.dsh-iui-table tr:last-child td{border-bottom:0}
.dsh-iui-caption{font-size:var(--small);color:var(--muted)}
.dsh-iui-chart{display:flex;flex-direction:column;gap:6px}
.dsh-iui-chart-plot{position:relative}
.dsh-iui-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.dsh-iui-chart svg{display:block;width:100%;height:auto;overflow:visible}
.dsh-iui-chart text{font-family:inherit;font-size:11.5px;fill:var(--muted)}
.dsh-iui-chart rect{transition:opacity var(--feedback)}
.dsh-iui-chart circle{transition:r var(--feedback)}
.dsh-iui-chart svg:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.dsh-iui-tooltip{
  position:absolute;top:2px;pointer-events:none;z-index:5;width:max-content;max-width:min(100%,220px);
  padding:8px 11px;border-radius:var(--radius);font-size:var(--small);line-height:1.45;color:var(--ink);
  background:var(--dsw-alias-bg-layer-1,#fff);
  background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,#fff) 88%,var(--dsw-alias-bg-overlay,#fff));
  border:1px solid var(--edge);box-shadow:0 2px 8px rgb(0 0 0 / 14%);
}
.dsh-iui-tooltip-title{font-weight:600;margin-bottom:4px}
.dsh-iui-tooltip-row{display:flex;align-items:center;gap:6px}
.dsh-iui-tooltip-label{color:var(--muted);margin-right:12px}
.dsh-iui-tooltip-val{margin-left:auto;font-weight:600;font-variant-numeric:tabular-nums}
.dsh-iui-legend{display:flex;flex-wrap:wrap;gap:10px;font-size:11px;color:var(--dsw-alias-label-secondary,#667085)}
.dsh-iui-legend-item{display:inline-flex;align-items:center;gap:4px}
.dsh-iui-dot{width:8px;height:8px;border-radius:2px;display:inline-block}
.dsh-iui-status{display:flex;align-items:center;gap:7px;padding:6px 0;font-size:12px;color:var(--dsw-alias-label-secondary,#667085)}
.dsh-iui-spinner{width:12px;height:12px;border:2px solid var(--dsw-alias-border-l2,#c5cad3);border-top-color:var(--dsw-alias-brand-primary,#3156d9);border-radius:50%;animation:dsh-iui-spin .8s linear infinite}
@keyframes dsh-iui-spin{to{transform:rotate(360deg)}}
.dsh-iui-error{color:var(--dsw-alias-state-error-primary,#b42318);font-size:12px}
@container(max-width:520px){.dsh-iui-grid[data-cols='4'],.dsh-iui-grid[data-cols='3']:not(.dsh-iui-stats){grid-template-columns:repeat(2,minmax(0,1fr)) !important}}
@container(max-width:380px){.dsh-iui-grid:not(.dsh-iui-stats){grid-template-columns:1fr !important}.dsh-iui-grid{gap:12px}.dsh-iui-stats .dsh-iui-metric-value{font-size:18px}}
@container(max-width:280px){.dsh-iui-grid.dsh-iui-stats{grid-template-columns:1fr !important}}
@media(prefers-reduced-motion:reduce){.dsh-iui-card *,.dsh-iui-range::-webkit-slider-thumb{transition:none!important}.dsh-iui-spinner{animation:none}}
`;

    // ---- safe expression evaluator (kept in sync with expression.js) ----
    const FUNCTIONS = { min: Math.min, max: Math.max, round: Math.round, floor: Math.floor, ceil: Math.ceil, abs: Math.abs, sqrt: Math.sqrt, pow: Math.pow };
    const CONSTANTS = { pi: Math.PI };
    function tokenize(source) {
      const tokens = [];
      let i = 0;
      while (i < source.length) {
        const c = source[i];
        if (/\s/.test(c)) { i++; continue; }
        if (/[0-9.]/.test(c)) {
          const m = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(source.slice(i));
          if (!m) throw new Error('Invalid number');
          tokens.push({ type: 'number', value: Number(m[0]) }); i += m[0].length; continue;
        }
        if (/[A-Za-z_]/.test(c)) {
          const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(i));
          tokens.push({ type: 'ident', value: m[0] }); i += m[0].length; continue;
        }
        if ('+-*/%^(),'.includes(c)) { tokens.push({ type: c }); i++; continue; }
        throw new Error('Unsupported character');
      }
      tokens.push({ type: 'eof' });
      return tokens;
    }
    class Parser {
      constructor(source) { this.tokens = tokenize(source); this.i = 0; }
      peek() { return this.tokens[this.i]; }
      take() { return this.tokens[this.i++]; }
      expect(type) { const t = this.take(); if (t.type !== type) throw new Error('Unexpected token'); return t; }
      parse() { const n = this.parseAdditive(); if (this.peek().type !== 'eof') throw new Error('Unexpected token'); return n; }
      parseAdditive() { let left = this.parseMultiplicative(); while (this.peek().type === '+' || this.peek().type === '-') { const op = this.take().type; left = { type: 'binary', op, left, right: this.parseMultiplicative() }; } return left; }
      parseMultiplicative() { let left = this.parseUnary(); while (['*', '/', '%'].includes(this.peek().type)) { const op = this.take().type; left = { type: 'binary', op, left, right: this.parseUnary() }; } return left; }
      parseUnary() { if (this.peek().type === '+' || this.peek().type === '-') { const op = this.take().type; return { type: 'unary', op, value: this.parseUnary() }; } return this.parsePower(); }
      parsePower() { const base = this.parsePrimary(); if (this.peek().type === '^') { this.take(); return { type: 'binary', op: '^', left: base, right: this.parseUnary() }; } return base; }
      parsePrimary() {
        const t = this.take();
        if (t.type === 'number') return { type: 'number', value: t.value };
        if (t.type === 'ident') {
          if (this.peek().type === '(') {
            this.take(); const args = [];
            if (this.peek().type !== ')') { args.push(this.parseAdditive()); while (this.peek().type === ',') { this.take(); args.push(this.parseAdditive()); } }
            this.expect(')'); if (!Object.hasOwn(FUNCTIONS, t.value)) throw new Error('Unknown function');
            const variadic = t.value === 'min' || t.value === 'max';
            if (variadic ? !args.length : args.length !== (t.value === 'pow' ? 2 : 1)) throw new Error('Invalid argument count');
            return { type: 'call', name: t.value, args };
          }
          if (Object.hasOwn(CONSTANTS, t.value)) return { type: 'number', value: CONSTANTS[t.value] };
          return { type: 'variable', name: t.value };
        }
        if (t.type === '(') { const n = this.parseAdditive(); this.expect(')'); return n; }
        throw new Error('Unexpected token');
      }
    }
    function evalNode(node, vars) {
      if (node.type === 'number') return node.value;
      if (node.type === 'variable') {
        if (!Object.hasOwn(vars, node.name)) throw new Error('Unknown variable');
        const value = vars[node.name];
        if (typeof value === 'boolean') return Number(value);
        if (!Number.isFinite(value)) throw new Error('Bad variable');
        return value;
      }
      if (node.type === 'unary') { const v = evalNode(node.value, vars); return node.op === '-' ? -v : v; }
      if (node.type === 'binary') {
        const a = evalNode(node.left, vars), b = evalNode(node.right, vars);
        if (node.op === '+') return a + b;
        if (node.op === '-') return a - b;
        if (node.op === '*') return a * b;
        if (node.op === '/') { if (b === 0) throw new Error('Division by zero'); return a / b; }
        if (node.op === '%') { if (b === 0) throw new Error('Division by zero'); return a % b; }
        if (node.op === '^') return a ** b;
      }
      if (node.type === 'call') return FUNCTIONS[node.name](...node.args.map(arg => evalNode(arg, vars)));
      throw new Error('Bad expression');
    }
    function evaluateExpression(source, vars) {
      const value = evalNode(new Parser(source).parse(), vars);
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Not finite');
      return value;
    }

    // ---- rendering ----
    function parseSpecValue(raw) {
      if (typeof raw === 'string') { try { return JSON.parse(raw); } catch { return null; } }
      return raw && typeof raw === 'object' ? raw : null;
    }
    function parseArgsCandidate(raw) {
      if (typeof raw === 'string') {
        try { return JSON.parse(raw); } catch { return null; }
      }
      return raw && typeof raw === 'object' ? raw : null;
    }
    function extractSpec(block) {
      if (!block) return null;
      const call = block.call || null;
      for (const candidate of [block.args, block.argsRaw, call && call.args, call && call.argsRaw]) {
        if (candidate === undefined || candidate === null) continue;
        const parsed = parseArgsCandidate(candidate);
        if (parsed && typeof parsed === 'object' && parsed.spec !== undefined) {
          const spec = parseSpecValue(parsed.spec);
          if (spec && typeof spec === 'object' && spec.root) return spec;
        }
      }
      return null;
    }
    function createTurnSpecSelector(turnNumber) {
      let lastNodes = [];
      let lastItems = [];
      return snapshot => {
        const keys = (snapshot && snapshot.locations && snapshot.locations.getTurn(turnNumber)) || [];
        const nodes = [];
        for (const key of keys) {
          const node = snapshot.nodes.get(key);
          if (!node || node.kind !== 'tool-call' || !node.data || !node.data.root) continue;
          const root = node.data.root;
          // A stopped turn may contain a started call without a validation result.
          if (root.kind !== 'tool-result' || (root.call?.name || root.name) !== 'smart_ui') continue;
          nodes.push({ key, root });
        }
        // DSH retains unchanged records. A replay may replace a result with the
        // same call ID and argument length but different content or error status.
        if (nodes.length === lastNodes.length && nodes.every(({ key, root }, i) =>
          key === lastNodes[i].key && root === lastNodes[i].root)) return lastItems;
        lastNodes = nodes;
        lastItems = nodes.map(({ key, root }) => ({
          callId: String(root.callId || key),
          isError: !!root.isError,
          spec: root.isError ? null : extractSpec(root),
        }));
        return lastItems;
      };
    }
    function loadState(key, initial) {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return { ...initial };
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ...initial };
        const result = { ...initial };
        for (const name of Object.keys(initial)) if (Object.hasOwn(parsed, name)) result[name] = parsed[name];
        return result;
      } catch { return { ...initial }; }
    }
    function formatNumber(value) {
      const magnitude = Math.abs(value);
      const options = magnitude > 0 && magnitude < 1
        ? { maximumSignificantDigits: 4, notation: magnitude < 1e-6 ? 'scientific' : 'standard' }
        : { maximumFractionDigits: 2 };
      try { return new Intl.NumberFormat(undefined, options).format(value); } catch { return String(value); }
    }
    function formatTick(value) {
      if (Math.abs(value) >= 10000) {
        try { return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value); } catch { /* fall through */ }
      }
      return formatNumber(value);
    }
    function displayValue(value, state) {
      if (typeof value === 'string') return value;
      const number = numericValue(value, state);
      return number === null ? null : formatNumber(number);
    }
    function calculationError(t, key = 'calculationError') {
      return h('span', { className: 'dsh-iui-error', role: 'status' }, t ? t(key) : COPY.zh[key]);
    }
    function numericValue(value, state) {
      if (typeof value === 'number') return Number.isFinite(value) ? value : null;
      if (value && typeof value === 'object' && typeof value.expr === 'string') {
        try { return evaluateExpression(value.expr, state); } catch { return null; }
      }
      return null;
    }
    function safeSet(setValue, bind, value) { if (typeof bind === 'string') setValue(bind, value); }

    function NumberField({ node, state, setValue, t }) {
      const value = typeof state[node.bind] === 'number' ? state[node.bind] : (node.min || 0);
      const [draft, setDraft] = React.useState(null);
      const invalid = draft !== null;
      const onChange = event => {
        const { value: raw, valueAsNumber, validity } = event.target;
        if (!Number.isFinite(valueAsNumber) || !validity.valid) { setDraft(raw); return; }
        setDraft(null);
        safeSet(setValue, node.bind, valueAsNumber);
      };
      const limits = [node.min != null && `≥ ${node.min}`, node.max != null && `≤ ${node.max}`].filter(Boolean).join(' · ');
      return h('label', { className: 'dsh-iui-field' },
        h('span', { className: 'dsh-iui-field-label' }, node.label + (node.suffix || '')),
        h('input', { className: 'dsh-iui-number', type: 'number', min: node.min, max: node.max, step: node.step ?? 'any', value: draft ?? value, 'aria-invalid': invalid, onChange, onBlur: () => setDraft(null) }),
        invalid ? h('span', { className: 'dsh-iui-error', role: 'status' }, [t ? t('invalidNumber') : COPY.zh.invalidNumber, limits].filter(Boolean).join(' · ')) : null);
    }

    function Switcher(props) {
      const [selected, select] = React.useState(0);
      const { labels, children } = props.node;
      const index = selected < children.length ? selected : 0;
      return h('div', { className: 'dsh-iui-stack' },
        h('div', { className: 'dsh-iui-switch', role: 'group', 'aria-label': labels.join(' / ') },
          labels.map((label, i) => h('button', { key: i, type: 'button', className: 'dsh-iui-button', 'aria-pressed': i === index, onClick: () => select(i) }, label))),
        h(RenderNode, { ...props, key: index, node: children[index] }));
    }

    function RenderNode({ node, state, setValue, action, t }) {
      if (!node || typeof node !== 'object') return null;
      const children = node.children || [];
      switch (node.type) {
        case 'switcher':
          return h(Switcher, { node, state, setValue, action, t });
        case 'details':
          return h('details', { className: 'dsh-iui-details', open: node.open || undefined },
            h('summary', null, node.label), h(RenderNode, { node: { type: 'stack', children }, state, setValue, action, t }));
        case 'stack':
          return h('div', { className: `dsh-iui-stack dsh-iui-gap-${node.gap || 'md'}` }, children.map((child, i) => h(RenderNode, { key: i, node: child, state, setValue, action, t })));
        case 'grid':
          return h('div', { className: children.every(c => c.type === 'metric') ? 'dsh-iui-grid dsh-iui-stats' : 'dsh-iui-grid', 'data-cols': node.columns || 2, style: { gridTemplateColumns: `repeat(${node.columns || 2}, minmax(0, 1fr))` } }, children.map((child, i) => h(RenderNode, { key: i, node: child, state, setValue, action, t })));
        case 'text':
          return h('div', { className: `dsh-iui-text ${node.tone === 'muted' ? 'dsh-iui-muted' : node.tone === 'strong' ? 'dsh-iui-strong' : ''}` }, node.text);
        case 'metric': {
          const value = displayValue(node.value, state);
          return h('div', { className: 'dsh-iui-metrics', 'data-emphasis': node.emphasis || 'secondary' },
            h('div', { className: 'dsh-iui-metric-label' }, node.label),
            h('div', { className: 'dsh-iui-metric-value' }, value ?? calculationError(t), value !== null && node.suffix ? h('span', { className: 'dsh-iui-metric-suffix' }, node.suffix) : null),
            node.hint ? h('div', { className: 'dsh-iui-metric-hint' }, node.hint) : null);
        }
        case 'slider': {
          const value = typeof state[node.bind] === 'number' ? state[node.bind] : node.min;
          const step = node.step || 1;
          return h('label', { className: 'dsh-iui-field' },
            h('span', { className: 'dsh-iui-field-head' }, h('span', { className: 'dsh-iui-field-label' }, node.label), h('span', { className: 'dsh-iui-field-value' }, formatNumber(value) + (node.suffix || ''))),
            h('input', { className: 'dsh-iui-range', type: 'range', min: node.min, max: node.max, step, value, 'aria-label': node.label, 'aria-valuetext': value + (node.suffix || ''), style: { '--progress': `${Math.min(100, Math.max(0, 100 * (value - node.min) / (node.max - node.min || 1)))}%` }, onChange: event => { const n = Number(event.target.value); if (Number.isFinite(n)) safeSet(setValue, node.bind, n); } }));
        }
        case 'number':
          return h(NumberField, { node, state, setValue, t });
        case 'select': {
          const selected = node.options.findIndex(option => option.value === state[node.bind]);
          return h('label', { className: 'dsh-iui-field' },
            h('span', { className: 'dsh-iui-field-label' }, node.label),
            h('select', { className: 'dsh-iui-select', value: String(selected), onChange: event => {
              const picked = node.options[event.target.selectedIndex];
              if (picked) safeSet(setValue, node.bind, picked.value);
            } }, node.options.map((option, i) => h('option', { key: i, value: String(i) }, option.label))));
        }
        case 'toggle':
          return h('label', { className: 'dsh-iui-toggle' }, h('input', { type: 'checkbox', checked: Boolean(state[node.bind]), onChange: event => safeSet(setValue, node.bind, event.target.checked) }), node.label);
        case 'button':
          return h('button', { type: 'button', className: `dsh-iui-button ${node.variant === 'primary' ? 'dsh-iui-primary' : ''}`, onClick: () => action(node.action) }, node.label);
        case 'callout':
          return h('div', { className: `dsh-iui-callout ${node.tone === 'warn' ? 'dsh-iui-warn' : node.tone === 'success' ? 'dsh-iui-success' : ''}` }, node.text);
        case 'divider':
          return h('div', { className: 'dsh-iui-divider' });
        case 'table': {
          const columns = node.columns.map(({ key, label }) => ({ label, props: { key, 'data-numeric': node.rows.every(row => typeof row[key] === 'number' || typeof row[key]?.expr === 'string') } }));
          return h('div', { className: 'dsh-iui-stack dsh-iui-gap-sm' },
            node.caption ? h('div', { className: 'dsh-iui-caption' }, node.caption) : null,
            h('div', { className: 'dsh-iui-table-wrap' }, h('table', { className: 'dsh-iui-table' },
              h('thead', null, h('tr', null, columns.map(column => h('th', column.props, column.label)))),
              h('tbody', null, node.rows.map((row, i) => h('tr', { key: i }, columns.map(column => h('td', column.props, displayValue(row[column.props.key], state) ?? calculationError(t)))))))));
        }
        case 'chart':
          return h(Chart, { node, state, t });
        default:
          return h('div', { className: 'dsh-iui-error' }, `${t ? t('invalid') : COPY.zh.invalid}: ${String(node.type)}`);
      }
    }

    function chartScale(values, bars, height) {
      let lo = Math.min(...values), hi = Math.max(...values);
      if (bars || lo === hi) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
      if (hi === lo) hi = 1;
      const target = Math.max(2, Math.min(6, Math.floor(height / 40)));
      const raw = (hi - lo) / target;
      const unit = 10 ** Math.floor(Math.log10(raw));
      const step = unit * [1, 2, 2.5, 5, 10].find(n => n * unit >= raw);
      const start = Math.floor(lo / step), end = Math.ceil(hi / step);
      if (!Number.isFinite(end - start) || end - start > 12) return [lo, hi];
      return Array.from({ length: end - start + 1 }, (_, i) => Number(((start + i) * step).toPrecision(15)));
    }

    function Chart({ node, state, t }) {
      const [hover, setHover] = React.useState(null);
      const [keyboard, setKeyboard] = React.useState(null);
      const height = node.height || 200;
      const [width, setWidth] = React.useState(360);
      const [plot, setPlot] = React.useState(null);
      React.useEffect(() => {
        if (!plot) return;
        const observer = new ResizeObserver(([entry]) => {
          if (entry.contentRect.width > 0) setWidth(Math.max(120, Math.round(entry.contentRect.width)));
        });
        observer.observe(plot);
        return () => observer.disconnect();
      }, [plot]);
      const refValue = typeof node.referenceLine === 'number' && Number.isFinite(node.referenceLine) ? node.referenceLine : null;
      const series = (node.series || []).map((item, index) => ({
        label: node.series.some((other, i) => i !== index && other.label === item.label) ? `${item.label} (${index + 1})` : item.label,
        color: ['var(--dsw-alias-brand-primary,#3156d9)', 'var(--dsw-alias-state-success-primary,#16805a)', 'var(--dsw-alias-state-warn-primary,#b26a00)', 'var(--dsw-alias-state-error-primary,#b42318)'][index % 4],
        values: item.values.map(value => numericValue(value, state)),
      }));
      const all = series.flatMap(item => item.values).filter(value => typeof value === 'number');
      if (!all.length) return calculationError(t);
      const partial = series.some(item => item.values.includes(null));
      const missing = t ? t('calculationError') : COPY.zh.calculationError;
      if (refValue !== null) all.push(refValue);
      const ticks = chartScale(all, node.kind === 'bar', height);
      const min = ticks[0], max = ticks.at(-1);
      const range = max - min || 1;
      const showBarValues = node.showValues !== undefined ? node.showValues : (node.kind === 'bar' && series.length === 1);
      const textWidth = text => [...text].reduce((w, ch) => w + (ch.codePointAt(0) > 255 ? 12 : 7.5), 0);
      const tickText = ticks.map(formatTick);
      if (new Set(tickText).size < ticks.length) ticks.forEach((v, i) => { tickText[i] = String(v); });
      const pad = { l: Math.min(width * .38, Math.max(...tickText.map(textWidth)) + 11), r: 9, t: showBarValues && node.kind === 'bar' ? 22 : 12, b: min < 0 && showBarValues ? 38 : 28 };
      const plotW = width - pad.l - pad.r;
      const plotH = height - pad.t - pad.b;
      const groupWidth = plotW / node.categories.length;
      const groupCenter = index => pad.l + index * groupWidth + groupWidth / 2;
      const xAt = groupCenter;
      const selected = hover ?? keyboard;
      const active = selected !== null && selected >= 0 && selected < node.categories.length ? selected : null;
      const yAt = value => pad.t + (1 - ((value - min) / range)) * plotH;
      const elements = [];
      for (const [i, tick] of ticks.entries()) {
        const y = yAt(tick);
        if (refValue === null || Math.abs(y - yAt(refValue)) > 5)
          elements.push(h('line', { key: `grid-${tick}`, x1: pad.l, y1: y, x2: width - pad.r, y2: y, stroke: 'var(--edge)', strokeWidth: 1, opacity: tick === 0 ? 1 : .65 }));
        elements.push(h('text', { key: `tick-${tick}`, x: pad.l - 7, y: y + 4, textAnchor: 'end' }, tickText[i]));
      }
      const stride = Math.max(1, Math.ceil((Math.min(96, Math.max(...node.categories.map(textWidth))) + 6) / groupWidth));
      node.categories.forEach((label, i) => {
        if (i % stride) return;
        const budget = Math.min(groupWidth * stride, width - 4) - 4;
        const chars = [...label];
        let short = label;
        while (chars.length && textWidth(short) > budget) { chars.pop(); short = chars.join('') + '…'; }
        const half = textWidth(short) / 2;
        const x = Math.max(half, Math.min(groupCenter(i), width - half));
        elements.push(h('text', { key: `cat-${i}`, x, y: height - 7, textAnchor: 'middle' }, short));
      });
      const reference = refValue === null ? null : h('line', { key: 'reference-line', 'data-smart-ui-refline': '', x1: pad.l, y1: yAt(refValue), x2: width - pad.r, y2: yAt(refValue), stroke: 'var(--dsw-alias-state-warn-primary,#b7791f)', strokeWidth: 1.25, strokeDasharray: '5 4' });
      if (node.kind === 'line') {
        elements.push(reference);
        series.forEach((item, seriesIndex) => {
          const d = item.values.map((v, i) => v === null ? '' : `${item.values[i-1] == null ? 'M' : 'L'}${xAt(i).toFixed(2)} ${yAt(v).toFixed(2)}`).join(' ');
          elements.push(h('path', { key: `line-${seriesIndex}`, d, fill: 'none', stroke: item.color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }));
        });
        if (active !== null) {
          elements.push(h('line', { key: 'crosshair', 'data-smart-ui-crosshair': '', x1: xAt(active), x2: xAt(active), y1: pad.t, y2: height - pad.b, stroke: 'var(--muted)', strokeWidth: 1, strokeDasharray: '3 3' }));
        }
        series.forEach((item, seriesIndex) => {
          item.values.forEach((value, index) => {
            if (value === null) return;
            const isActive = active === index;
            elements.push(h('circle', {
              key: `dot-${seriesIndex}-${index}`,
              cx: xAt(index), cy: yAt(typeof value === 'number' ? value : min),
              r: isActive ? 4.5 : 2, fill: item.color,
              stroke: isActive ? 'var(--dsw-alias-bg-base,#fff)' : 'none', strokeWidth: isActive ? 2 : 0,
            }));
          });
        });
      } else {
        if (active !== null) {
          elements.push(h('rect', { key: 'hover-band', x: pad.l + active * groupWidth + 2, y: pad.t - 2, width: Math.max(4, groupWidth - 4), height: plotH + 4, rx: 6, fill: 'var(--dsw-alias-bg-layer-2,#f2f4f7)' }));
        }
        const barWidth = Math.min(38, (groupWidth * .64) / series.length);
        const gap = Math.min(2, barWidth * .12);
        const valueLabels = [];
        const groupOffset = (groupWidth - barWidth * series.length) / 2;
        series.forEach((item, seriesIndex) => {
          item.values.forEach((value, index) => {
            if (value === null) return;
            const v = value;
            const x = pad.l + index * groupWidth + groupOffset + seriesIndex * barWidth + gap / 2;
            const y = yAt(v);
            elements.push(h('rect', {
              key: `bar-${seriesIndex}-${index}`, x, y: Math.min(y, yAt(0)), width: barWidth - gap, height: Math.abs(yAt(0) - y), rx: 3, fill: item.color,
              opacity: active === null ? .68 : active === index ? .95 : .43,
            }));
            if (showBarValues && textWidth(formatTick(v)) + 4 < (series.length === 1 ? groupWidth : barWidth)) {
              let labelY = y + (v < 0 ? 14 : -6);
              if (refValue !== null) {
                const lineY = yAt(refValue);
                if (lineY > labelY - 13 && lineY < labelY + 5) {
                  labelY = v < 0 ? lineY + 14 : lineY - 6;
                }
              }
              valueLabels.push(h('text', { key: `val-${seriesIndex}-${index}`, x: x + (barWidth - gap) / 2, y: labelY, textAnchor: 'middle', style: { paintOrder: 'stroke', stroke: 'var(--paper)', strokeWidth: 3 } }, formatTick(v)));
            }
          });
        });
        elements.push(reference, ...valueLabels);
      }
      node.categories.forEach((category, index) => {
        const xStart = node.kind === 'bar' ? pad.l + index * groupWidth : (index === 0 ? 0 : (xAt(index - 1) + xAt(index)) / 2);
        const xEnd = node.kind === 'bar' ? xStart + groupWidth : (index === node.categories.length - 1 ? width : (xAt(index) + xAt(index + 1)) / 2);
        elements.push(h('rect', {
          key: `hit-${index}`, 'data-smart-ui-hit': index, x: xStart, y: 0, width: xEnd - xStart, height: height,
          fill: 'transparent', style: { cursor: 'crosshair' },
          onMouseEnter: () => setHover(index),
          onMouseMove: () => setHover(index),
        }));
      });
      function rowsAt(index) {
        if (index === null) return [];
        const points = series.map(item => item.values[index]);
        const formatted = points.map(value => value === null ? missing : formatNumber(value));
        return series.map(({ label, color }, i) => {
          // Distinct points can round to the same display value (e.g. 142 and 142.003).
          const collision = formatted.some((text, j) => text === formatted[i] && points[j] !== points[i]);
          return { label, color, value: collision ? String(points[i]) : formatted[i] };
        });
      }
      const tooltipRows = rowsAt(active);
      const keyboardRows = active === keyboard ? tooltipRows : rowsAt(keyboard);
      const legendItems = series;
      const hx = active !== null ? (node.kind === 'bar' ? groupCenter(active) : xAt(active)) : 0;
      // Place the tooltip on the roomier side, outside very narrow plots.
      const onLeft = hx < width / 2;
      const offset = (onLeft ? hx : width - hx) + 10;
      const tooltipStyle = width - offset >= 125
        ? { [onLeft ? 'left' : 'right']: offset, maxWidth: Math.min(220, width - offset) }
        : { left: 0, top: 'auto', bottom: '100%' };
      const onKeyDown = event => {
        if (event.key === 'Escape') { setHover(null); setKeyboard(null); }
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        setHover(null);
        setKeyboard(Math.max(0, Math.min(node.categories.length - 1, (active ?? 0) + (event.key === 'ArrowRight' ? 1 : -1))));
      };
      return h('div', { className: 'dsh-iui-chart', ref: setPlot },
        partial ? calculationError(t, 'chartPartial') : null,
        h('div', { className: 'dsh-iui-chart-plot' },
          h('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', tabIndex: 0, onKeyDown, onFocus: () => setKeyboard(hover ?? 0), onBlur: () => { setKeyboard(null); setHover(null); }, 'aria-label': series.map(item => item.label).join(', '), 'aria-description': t ? t('chartHelp') : COPY.zh.chartHelp, onMouseLeave: () => setHover(null) }, elements),
          h('span', { className: 'dsh-iui-sr', role: 'status', 'aria-atomic': true }, keyboard === null ? '' : [node.categories[keyboard], ...keyboardRows.map(row => `${row.label} ${row.value}`)].join(', ')),
          active !== null && tooltipRows.length ? h('div', { className: 'dsh-iui-tooltip', 'aria-hidden': true, 'data-smart-ui-tooltip': active, style: tooltipStyle },
            h('div', { className: 'dsh-iui-tooltip-title' }, node.categories[active]),
            tooltipRows.map((row, index) => h('div', { key: index, className: 'dsh-iui-tooltip-row' },
              h('span', { className: 'dsh-iui-dot', style: { background: row.color } }),
              h('span', { className: 'dsh-iui-tooltip-label' }, row.label),
              h('span', { className: 'dsh-iui-tooltip-val' }, row.value)))) : null),
        legendItems.length > 1 || reference ? h('div', { className: 'dsh-iui-legend' },
          legendItems.length > 1 ? legendItems.map((item, index) => h('span', { key: index, className: 'dsh-iui-legend-item' }, h('span', { className: 'dsh-iui-dot', style: { background: item.color } }), item.label)) : null,
          reference ? h('span', { className: 'dsh-iui-legend-item' }, h('span', { style: { width: 18, borderTop: '1.5px dashed var(--dsw-alias-state-warn-primary,#b7791f)' } }), node.referenceLabel || formatTick(refValue)) : null) : null);
    }

    // Use the whole tree so a view change never moves the surrounding content.
    function chooseLayout(root) {
      let controls = 0, plots = 0, metrics = 0, leaves = 0, switches = 0, reset = false;
      function visit(node) {
        if (node.type === 'button' && node.action?.type === 'reset') { reset = true; return; }
        if (node.type === 'switcher') switches++;
        if (['stack', 'grid', 'details', 'switcher'].includes(node.type)) {
          for (const child of node.children) visit(child);
          if (node.type === 'details') controls++;
          return;
        }
        leaves++;
        if (node.type === 'chart' || node.type === 'table') plots++;
        if (node.type === 'metric') metrics++;
        if (['slider', 'number', 'select', 'toggle', 'button'].includes(node.type)) controls++;
      }
      visit(root);
      if (switches || plots > 1 || (plots && (controls || metrics)) || controls > 4 || metrics > 4 || leaves > 7) return 'analysis';
      return controls || reset ? 'light' : 'inline';
    }

    function SmartUi({ spec, callId, sessionId, t }) {
      const layout = React.useMemo(() => chooseLayout(spec.root), [spec.root]);
      const initial = React.useMemo(() => ({ ...(spec.initial || {}) }), [spec]);
      const storageKey = `dsh-smart-ui:v0:${sessionId || ''}:${callId || 'ui'}`;
      const [state, setState] = React.useState(() => loadState(storageKey, initial));
      React.useEffect(() => {
        try { window.localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* storage may be unavailable */ }
      }, [storageKey, state]);
      const setValue = React.useCallback((bind, value) => {
        setState(prev => ({ ...prev, [bind]: value }));
      }, []);
      const action = React.useCallback(act => {
        if (!act || typeof act !== 'object') return;
        if (act.type === 'reset') setState({ ...initial });
        else if (act.type === 'set') setState(prev => ({ ...prev, [act.bind]: act.value }));
      }, [initial]);
      const last = spec.root.type === 'stack' && spec.root.children?.at(-1);
      const reset = spec.title && last?.type === 'button' && last.action?.type === 'reset' && last.variant !== 'primary' ? last : null;
      const root = reset ? { ...spec.root, children: spec.root.children.slice(0, -1) } : spec.root;
      return h('div', { className: 'dsh-iui-card', 'data-smart-ui': '', 'data-layout': layout },
        spec.title || spec.description ? h('div', { className: 'dsh-iui-head' },
          spec.title ? h('div', { className: 'dsh-iui-title' }, spec.title) : null,
          reset ? h(RenderNode, { node: reset, state, setValue, action, t }) : null,
          spec.description ? h('div', { className: 'dsh-iui-desc' }, spec.description) : null) : null,
        h(RenderNode, { node: root, state, setValue, action, t }));
    }

    function SmartUiToolView(props) {
      const { phase, block, t } = props;
      const label = text => t ? t(text) : COPY.zh[text];
      if (phase !== 'result') {
        return h('div', { className: 'dsh-iui-status' }, h('span', { className: 'dsh-iui-spinner' }), label('preparing'));
      }
      if (block && block.isError) {
        return h('div', { className: 'dsh-iui-status dsh-iui-error' }, label('error'));
      }
      const spec = extractSpec(block);
      if (!spec || typeof spec !== 'object' || !spec.root) {
        return h('div', { className: 'dsh-iui-status dsh-iui-error' }, label('invalid'));
      }
      return h('div', { className: 'dsh-iui-status', 'data-smart-ui-inline-note': '' },
        `${label('validated')}${spec.title ? `：${spec.title}` : ''}`);
    }

    function SmartUiTurnTail(props) {
      const { turn, useChat, sessionId, t } = props;
      const turnNumber = turn && turn.turn;
      const selector = React.useMemo(
        () => createTurnSpecSelector(turnNumber),
        [turnNumber, sessionId],
      );
      const items = typeof useChat === 'function' ? useChat(selector) : [];
      if (!items.length) return null;
      const label = text => t ? t(text) : COPY.zh[text];
      return h('div', { className: 'dsh-iui-tail', 'data-smart-ui-tail': '' },
        items.map(item => {
          if (item.isError) return h('div', { key: item.callId, className: 'dsh-iui-status dsh-iui-error' }, label('error'));
          if (item.spec) return h(SmartUi, { key: JSON.stringify([sessionId, item.callId]), spec: item.spec, callId: item.callId, sessionId, t });
          return h('div', { key: item.callId, className: 'dsh-iui-status dsh-iui-error' }, label('invalid'));
        }));
    }

    function installStyle() {
      const style = document.createElement('style');
      style.dataset.dshIui = '';
      style.textContent = CSS;
      document.head.appendChild(style);
      return () => style.remove();
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(installStyle);
        for (const [language, copy] of Object.entries(COPY)) ctx.effect(() => ctx.locale.register(NS, language, copy));
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
          name: 'tool.call.toolview', key: 'smart_ui', locale: NS,
        }, SmartUiToolView));
        ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
          name: 'conversation.chat.turnTail', id: 'dsh-smart-ui', order: 10, locale: NS,
        }, SmartUiTurnTail));
      },
    };
  },
});
