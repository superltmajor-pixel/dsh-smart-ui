import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { evaluateExpression } from '../expression.js';
import { validateSpec } from '../protocol.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'client.js'), 'utf8');
const douyinSpec = JSON.parse(readFileSync(join(root, 'examples/douyin-traffic-analyzer.json'), 'utf8'));

function loadClient(reactOverride) {
  let loaded = null;
  const fakeReact = reactOverride || {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    useMemo: fn => fn(),
    useState: init => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: () => {},
    useCallback: fn => fn,
  };
  globalThis.document = {
    createElement: () => ({ remove() {}, dataset: {} }),
    head: { appendChild() {} },
  };
  globalThis.window = {
    __ModuleLoader__: {
      load(entry) { loaded = entry; },
    },
    localStorage: { getItem: () => null, setItem: () => {} },
  };
  // eslint-disable-next-line no-eval
  eval(source);
  return loaded.factory(id => {
    if (id === 'react') return fakeReact;
    throw new Error(`Unexpected module ${id}`);
  });
}

function createHookRenderer() {
  const slots = [];
  let cursor = 0;
  const ReactHooks = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    useState: init => {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof init === 'function' ? init() : init;
      return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }];
    },
    useMemo: (fn, deps) => {
      const i = cursor++;
      const prev = slots[i];
      if (prev && deps && prev.deps.length === deps.length && deps.every((d, k) => Object.is(d, prev.deps[k]))) return prev.value;
      const value = fn();
      slots[i] = { deps: deps || [], value };
      return value;
    },
    useEffect: () => { cursor++; },
    useCallback: fn => fn,
  };
  const resolve = el => {
    if (el === null || el === undefined || typeof el !== 'object') return el;
    if (Array.isArray(el)) return el.map(resolve).flat(Infinity);
    if (typeof el.type === 'function') return resolve(el.type(el.props));
    const children = (el.props?.children || []).flat(Infinity)
      .filter(c => c !== null && c !== undefined && typeof c !== 'boolean').map(resolve);
    return { ...el, props: { ...el.props, children } };
  };
  return {
    ReactHooks,
    render: mountFn => { cursor = 0; return resolve(mountFn()); },
  };
}

function findAll(node, predicate, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) { for (const child of node) findAll(child, predicate, out); return out; }
  if (predicate(node)) out.push(node);
  for (const child of node.props?.children || []) findAll(child, predicate, out);
  return out;
}

function makeCtx() {
  const registrations = [];
  const ctx = {
    effect: fn => fn(),
    locale: { register: () => {} },
    slots: {
      inject: (name, cb) => cb(),
      register: (meta, component) => { registrations.push({ meta, component }); },
    },
  };
  return { ctx, registrations };
}

function tailPropsFor(spec) {
  const rootBlock = {
    kind: 'tool-result', isError: false, callId: 'c1',
    call: { name: 'smart_ui', argsRaw: JSON.stringify({ spec }) },
  };
  const snapshot = {
    locations: { getTurn: t => (t === 7 ? ['n1'] : []) },
    nodes: { get: () => ({ kind: 'tool-call', anchorSeq: 41, data: { root: rootBlock } }) },
  };
  return { turn: { turn: 7 }, sessionId: 's1', useChat: sel => sel(snapshot), t: key => key };
}

test('client registers both tool view and inline turn-tail slot', () => {
  const mod = loadClient();
  const { ctx, registrations } = makeCtx();
  mod.apply(ctx);
  const toolView = registrations.find(r => r.meta.name === 'tool.call.toolview');
  const turnTail = registrations.find(r => r.meta.name === 'conversation.chat.turnTail');
  assert.equal(toolView.meta.key, 'smart_ui');
  assert.equal(turnTail.meta.id, 'dsh-smart-ui');
});

test('tool view extracts spec from ToolResultNode call.argsRaw', () => {
  const mod = loadClient();
  const { ctx, registrations } = makeCtx();
  mod.apply(ctx);
  const toolView = registrations.find(r => r.meta.name === 'tool.call.toolview').component;
  const block = {
    kind: 'tool-result',
    isError: false,
    callId: 'c1',
    call: { name: 'smart_ui', argsRaw: JSON.stringify({ spec: douyinSpec }) },
  };
  const el = toolView({ phase: 'result', block, callId: 'c1' });
  assert.equal(el.props['data-smart-ui-inline-note'], '');
  assert.equal(el.props.children[0], '交互界面已通过校验：抖音流量分析模型');
});

test('turn tail collects smart_ui specs from chat snapshot by turn', () => {
  const mod = loadClient();
  const { ctx, registrations } = makeCtx();
  mod.apply(ctx);
  const tail = registrations.find(r => r.meta.name === 'conversation.chat.turnTail').component;
  const rootBlock = {
    kind: 'tool-result',
    isError: false,
    callId: 'c1',
    call: { name: 'smart_ui', argsRaw: JSON.stringify({ spec: douyinSpec }) },
  };
  const nodes = new Map([
    ['n1', { kind: 'tool-call', anchorSeq: 41, data: { root: rootBlock } }],
    ['n2', { kind: 'tool-call', anchorSeq: 46, data: { root: { phase: 'start', name: 'pwsh', callId: 'c2' } } }],
  ]);
  const snapshot = { locations: { getTurn: t => (t === 7 ? ['n1', 'n2'] : []) }, nodes: { get: k => nodes.get(k) } };
  const el = tail({ turn: { turn: 7 }, sessionId: 's1', useChat: selector => selector(snapshot), t: key => key });
  assert.ok(el !== null);
  assert.equal(el.props['data-smart-ui-tail'], '');
  const cards = el.props.children.flat().filter(Boolean);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].props.spec.title, '抖音流量分析模型');
  const other = tail({ turn: { turn: 7 }, sessionId: 's2', useChat: selector => selector(snapshot), t: key => key });
  assert.notEqual(other.props.children.flat()[0].props.key, cards[0].props.key, 'reused call IDs remount state in each session');
});

test('turn tail waits for a result and follows replayed records even at equal argument length', () => {
  const harness = createHookRenderer();
  const { ctx, registrations } = makeCtx();
  loadClient(harness.ReactHooks).apply(ctx);
  const tail = registrations.find(r => r.meta.name === 'conversation.chat.turnTail').component;
  const args = text => JSON.stringify({ spec: { version: '0.1', root: { type: 'text', text } } });
  const call = { name: 'smart_ui', argsRaw: args('A') };
  let root = { phase: 'start', callId: 'c1', ...call };
  const snapshot = { locations: { getTurn: () => ['k'] }, nodes: { get: () => ({ kind: 'tool-call', anchorSeq: 1, data: { root } }) } };
  let items;
  const render = () => harness.render(() => tail({ turn: { turn: 1 }, sessionId: 's1', useChat: select => (items = select(snapshot)), t: key => key }));
  assert.equal(render(), null);
  root = { kind: 'tool-result', callId: 'c1', call, isError: false };
  render();
  assert.equal(items[0].spec.root.text, 'A');
  const previous = items;
  render();
  assert.equal(items, previous);
  root = { ...root, call: { ...call, argsRaw: args('B') } };
  render();
  assert.equal(items[0].spec.root.text, 'B');
  root = { ...root, isError: true };
  assert.equal(render().props.children[0].props.children[0], 'error');
  root = { ...root, isError: false, call: { ...call, argsRaw: '{}' } };
  assert.equal(render().props.children[0].props.children[0], 'invalid');
});

test('douyin analyzer example expressions evaluate to finite numbers', () => {
  const exprs = [];
  const walk = value => {
    if (!value || typeof value !== 'object') return;
    if (typeof value.expr === 'string') exprs.push(value.expr);
    for (const child of Object.values(value)) {
      if (Array.isArray(child)) child.forEach(walk);
      else walk(child);
    }
  };
  walk(douyinSpec.root);
  assert.ok(exprs.length > 0);
  for (const state of [douyinSpec.initial, { ...douyinSpec.initial, boost: 12, views: 500000 }]) {
    for (const expr of exprs) assert.ok(Number.isFinite(evaluateExpression(expr, state)), expr);
  }
});

test('protocol validates referenceLine and showValues and rejects invalid types', () => {
  const base = { version: '0.1', root: { type: 'chart', kind: 'line', categories: ['a', 'b'], series: [{ label: 's', values: [1, 2] }], referenceLine: 1.5, referenceLabel: '基准', showValues: true } };
  assert.ok(validateSpec(base));
  const badRef = structuredClone(base); badRef.root.referenceLine = '100';
  assert.throws(() => validateSpec(badRef), /referenceLine/);
  const badShow = structuredClone(base); badShow.root.showValues = 'yes';
  assert.throws(() => validateSpec(badShow), /showValues/);
});

test('line chart hover keeps same-name series distinct even when rounded values coincide', () => {
  const harness = createHookRenderer();
  const mod = loadClient(harness.ReactHooks);
  const { ctx, registrations } = makeCtx();
  mod.apply(ctx);
  const tail = registrations.find(r => r.meta.name === 'conversation.chat.turnTail').component;
  const spec = {
    version: '0.1',
    root: {
      type: 'chart', kind: 'line', categories: ['第1轮', '第2轮', '第3轮'],
      series: [{ label: 'index', values: [100, 142, 202] }, { label: 'index', values: [100, 142.003, 202] }],
      referenceLine: 100, referenceLabel: '基准',
    },
  };
  const mount = () => tail(tailPropsFor(spec));
  const before = harness.render(mount);
  assert.equal(findAll(before, el => el.props['data-smart-ui-refline'] !== undefined).length, 1);
  assert.equal(findAll(before, el => el.props['data-smart-ui-tooltip'] !== undefined).length, 0);

  const hitRects = findAll(before, el => el.props['data-smart-ui-hit'] !== undefined);
  assert.equal(hitRects.length, 3);
  hitRects[1].props.onMouseEnter();

  const after = harness.render(mount);
  assert.equal(findAll(after, el => el.props['data-smart-ui-crosshair'] !== undefined).length, 1);
  const tooltips = findAll(after, el => el.props['data-smart-ui-tooltip'] !== undefined);
  assert.equal(tooltips.length, 1);
  assert.equal(tooltips[0].props['data-smart-ui-tooltip'], 1);
  const rows = findAll(tooltips[0], el => typeof el.props.className === 'string' && el.props.className.includes('dsh-iui-tooltip-row'));
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(row => row.props.children[1].props.children[0]), ['index (1)', 'index (2)']);
  assert.deepEqual(rows.map(row => row.props.children[2].props.children[0]), ['142', '142.003']);
  const legend = findAll(after, el => el.props.className === 'dsh-iui-legend-item');
  assert.deepEqual(legend.map(el => el.props.children[1]), ['index (1)', 'index (2)', '基准']);

  // Mouse leave clears tooltip
  findAll(after, el => el.type === 'svg')[0].props.onMouseLeave();
  const cleared = harness.render(mount);
  assert.equal(findAll(cleared, el => el.props['data-smart-ui-tooltip'] !== undefined).length, 0);
});

test('select keeps number and text options distinct when their string forms coincide', () => {
  const render = mountSpec({ version: '0.1', initial: { x: '1' }, root: { type: 'select', label: 'X', bind: 'x',
    options: [{ label: 'number', value: 1 }, { label: 'text', value: '1' }] } });
  const select = () => findAll(render(), el => el.type === 'select')[0].props;
  assert.equal(select().value, '1');
  select().onChange({ target: { selectedIndex: 0 } });
  assert.equal(select().value, '0');
});

test('client rejects excess arguments in historical expressions', () => {
  const render = mountSpec({ version: '0.1', root: { type: 'metric', label: 'X', value: { expr: 'round(1.1, 2)' } } });
  assert.equal(findAll(render(), el => el.props.className === 'dsh-iui-error').length, 1);
});

test('single-series bar chart renders top value labels and hover highlight band', () => {
  const harness = createHookRenderer();
  const mod = loadClient(harness.ReactHooks);
  const { ctx, registrations } = makeCtx();
  mod.apply(ctx);
  const tail = registrations.find(r => r.meta.name === 'conversation.chat.turnTail').component;
  const spec = { version: '0.1', root: { type: 'chart', kind: 'bar', categories: ['a', 'b'], series: [{ label: 's', values: [42, 87] }], referenceLine: 50 } };
  const mount = () => tail(tailPropsFor(spec));
  const before = harness.render(mount);
  assert.ok(JSON.stringify(before).includes('42') && JSON.stringify(before).includes('87'));

  findAll(before, el => el.props['data-smart-ui-hit'] !== undefined)[1].props.onMouseEnter();
  const after = harness.render(mount);
  assert.equal(findAll(after, el => el.props['data-smart-ui-tooltip'] !== undefined).length, 1);
  assert.ok(findAll(after, el => el.props.rx === 6 && el.props.fill.includes('bg-layer-2')).length === 1);
});

function mountSpec(spec) {
  const harness = createHookRenderer();
  const { ctx, registrations } = makeCtx();
  loadClient(harness.ReactHooks).apply(ctx);
  const tail = registrations.find(r => r.meta.name === 'conversation.chat.turnTail').component;
  const props = tailPropsFor(spec);
  return () => harness.render(() => tail(props));
}

const scenarios = {
  'weekly-trend': 'inline', 'phone-comparison': 'inline',
  'mortgage': 'light', 'travel-budget': 'light',
  'investment': 'analysis', 'douyin-traffic-analyzer': 'analysis',
};
const layoutOf = tree => findAll(tree, el => el.props['data-smart-ui'] !== undefined)[0].props['data-layout'];
for (const [name, expected] of Object.entries(scenarios)) {
  test(`native layout: ${name} → ${expected}`, () => {
    const spec = JSON.parse(readFileSync(join(root, 'examples', `${name}.json`), 'utf8'));
    validateSpec(spec);
    const render = mountSpec(spec);
    const tree = render();
    assert.equal(layoutOf(tree), expected);
    assert.equal(findAll(tree, el => el.props.className === 'dsh-iui-error').length, 0);
    assert.ok(!JSON.stringify(tree).includes('"—"'));
    for (const slider of findAll(tree, el => el.props.type === 'range')) {
      for (const value of [slider.props.min, slider.props.max]) {
        slider.props.onChange({target:{value:String(value)}});
        const result = render();
        assert.equal(layoutOf(result), expected);
        assert.ok(!JSON.stringify(result).includes('"—"'));
      }
    }
  });
}

test('summary, simulator, reset and alternate views share data', () => {
  const render = mountSpec(douyinSpec);
  const buttons = tree => findAll(tree, el => el.type === 'button');
  const values = tree => findAll(tree, el => el.props.className === 'dsh-iui-metric-value').map(el => el.props.children[0]);
  const tree = render();
  assert.equal(findAll(tree, el => el.props['data-emphasis'] === 'primary').length, 1);
  assert.equal(findAll(tree, el => el.type === 'details' && !el.props.open).length, 2);
  assert.equal(findAll(tree, el => el.props['data-smart-ui-hit'] !== undefined).length, 7);
  findAll(tree, el => el.props['aria-label'] === '模拟完播率')[0].props.onChange({ target: { value: '15' } });
  assert.equal(values(render()).at(-1), '82');
  buttons(render())[2].props.onClick();
  const table = render();
  assert.equal(layoutOf(table), layoutOf(tree));
  assert.equal(findAll(table, el => el.type === 'svg').length, 0);
  assert.equal(findAll(table, el => el.type === 'td' && el.props['data-numeric']).length, 21);
  assert.equal(values(table).at(-1), '82');
  buttons(table)[0].props.onClick();
  assert.equal(values(render()).at(-1), '92');
});

test('invalid edits stay local and blur restores the last valid value', () => {
  const render = mountSpec({version:'0.1', initial:{n:5}, root:{type:'number', label:'n', bind:'n', min:1}});
  const input = () => findAll(render(), el => el.type === 'input')[0].props;
  input().onChange({target:{value:'7', valueAsNumber:7, validity:{valid:true}}});
  for (const value of ['', '0']) {
    input().onChange({target:{value, valueAsNumber:value ? 0 : NaN, validity:{valid:false}}});
    assert.equal(input()['aria-invalid'], true);
    input().onBlur();
    assert.equal(input().value, 7);
  }
});

test('mixed sign bars use zero baseline and support keyboard inspection', () => {
  const render = mountSpec({version:'0.1',root:{type:'chart',kind:'bar',categories:['A','B'],series:[{label:'x',values:[-10,20]}]}});
  const [low, high] = findAll(render(), el => el.props.key?.startsWith('bar-'));
  assert.ok(low.props.height > 0);
  assert.equal(low.props.y, high.props.y + high.props.height);
  const key = key => findAll(render(), el => el.type === 'svg')[0].props.onKeyDown({key,preventDefault(){}});
  key('ArrowRight');
  assert.equal(findAll(render(), el => el.props['data-smart-ui-tooltip'] === 1).length, 1);
  key('Escape');
  assert.equal(findAll(render(), el => el.props['data-smart-ui-tooltip'] !== undefined).length, 0);
});

test('dark theme example: bar labels clear the reference and pointer exit restores keyboard selection', () => {
  const render = mountSpec({version:'0.1',root:{type:'chart',kind:'bar',height:170,referenceLine:100,
    categories:['点赞率','评论率','分享率','收藏率','转粉率','完播率'],series:[{label:'指数',values:[133,89,75,90,88,43]}]}});
  const tree = render();
  const line = findAll(tree, el => el.props['data-smart-ui-refline'] !== undefined)[0];
  const labels = findAll(tree, el => el.props.key?.startsWith('val-'));
  assert.equal(labels.length, 6);
  for (const {props} of labels) assert.ok(props.y <= line.props.y1 - 5 || props.y >= line.props.y1 + 13);
  const svg = findAll(tree, el => el.type === 'svg')[0];
  svg.props.onFocus();
  findAll(tree, el => el.props['data-smart-ui-hit'] === 3)[0].props.onMouseEnter();
  const active = () => findAll(render(), el => el.props['data-smart-ui-tooltip'] !== undefined)[0].props;
  assert.equal(active()['data-smart-ui-tooltip'], 3);
  assert.ok(active().style.right + active().style.maxWidth <= 360);
  svg.props.onMouseLeave();
  assert.equal(active()['data-smart-ui-tooltip'], 0);
});

test('reset does not promote a four-input calculator to analysis', () => {
  const root = {type:'stack',children:['a','b','c','d'].map(bind => ({type:'number',label:bind,bind}))};
  root.children.push({type:'button',label:'重置',action:{type:'reset'}});
  assert.equal(layoutOf(mountSpec({version:'0.1',title:'输入',initial:{a:1,b:2,c:3,d:4},root})()), 'light');
});

test('toggle arithmetic follows the host before and after clicks and reset', () => {
  const expr = '100 + 10 * shipping';
  for (const shipping of [0, false, true]) {
    const spec = { version: '0.1', initial: { shipping }, root: { type: 'stack', children: [
      { type: 'toggle', label: 'Shipping', bind: 'shipping' },
      { type: 'metric', label: 'Total', value: { expr } },
      { type: 'button', label: 'Reset', action: { type: 'reset' } },
    ] } };
    // Historical cards may still contain 0. New calls require a boolean.
    if (shipping === 0) assert.throws(() => validateSpec(spec), /initial\.shipping: must be a boolean/);
    else validateSpec(spec);
    const render = mountSpec(spec);
    const value = () => findAll(render(), el => el.props.className === 'dsh-iui-metric-value')[0].props.children[0];
    const initial = String(evaluateExpression(expr, { shipping }));
    assert.equal(value(), initial);
    for (const checked of [true, false]) {
      findAll(render(), el => el.props.type === 'checkbox')[0].props.onChange({ target: { checked } });
      assert.equal(value(), String(evaluateExpression(expr, { shipping: checked })));
    }
    findAll(render(), el => el.type === 'button')[0].props.onClick();
    assert.equal(value(), initial);
  }
});

test('small prices remain visible on controls, metrics, tables, chart labels and hover', () => {
  const price = { expr: 'unit' };
  const render = mountSpec(validateSpec({ version: '0.1', initial: { unit: 0.003 }, root: { type: 'stack', children: [
    { type: 'slider', label: 'Unit', bind: 'unit', min: 0, max: 0.01, step: 0.001 },
    { type: 'metric', label: 'Unit', value: price },
    { type: 'metric', label: 'Total', value: { expr: 'unit*1000' } },
    { type: 'metric', label: 'Other', value: 12.3456 },
    { type: 'table', columns: [{ key: 'v', label: 'Cost' }], rows: [{ v: price }, { v: -0.003 }, { v: 1e-20 }] },
    { type: 'chart', kind: 'bar', categories: ['A', 'B'], series: [{ label: 'Price', values: [price, 0.005] }] },
  ] } }));
  const tree = render();
  const text = (node, predicate) => findAll(node, predicate).map(el => el.props.children[0]);
  const small = new Intl.NumberFormat().format(0.003);
  assert.deepEqual(text(tree, el => el.props.className === 'dsh-iui-field-value'), [small]);
  assert.deepEqual(text(tree, el => el.props.className === 'dsh-iui-metric-value'), [small, '3', new Intl.NumberFormat().format(12.35)]);
  const cells = text(tree, el => el.type === 'td');
  assert.deepEqual(cells.slice(0, 2), [small, new Intl.NumberFormat().format(-0.003)]);
  assert.equal(Number(cells[2]), 1e-20);
  const hasKey = prefix => el => typeof el.props.key === 'string' && el.props.key.startsWith(prefix);
  assert.ok(text(tree, hasKey('val-')).includes(small));
  assert.ok(text(tree, hasKey('tick-')).includes(small));
  findAll(tree, el => el.props['data-smart-ui-hit'] === 0)[0].props.onMouseEnter();
  assert.deepEqual(text(render(), el => el.props.className === 'dsh-iui-tooltip-val'), [small]);
});

test('dynamic calculation failures identify invalid values and recover when inputs change', () => {
  const cost = { expr: '10/n' };
  const chart = { type: 'chart', kind: 'line', categories: ['A', 'B'] };
  const render = mountSpec(validateSpec({ version: '0.1', initial: { n: 2 }, root: { type: 'stack', children: [
    { type: 'slider', label: 'n', bind: 'n', min: 0, max: 4 },
    { type: 'metric', label: 'Cost', value: cost, suffix: '元' },
    { type: 'table', columns: [{ key: 'v', label: 'Cost' }], rows: [{ v: cost }] },
    { ...chart, series: [{ label: 'Partial', values: [cost, 5] }] },
    { ...chart, series: [{ label: 'All', values: [cost, cost] }] },
  ] } }));
  const change = value => findAll(render(), el => el.props.type === 'range')[0].props.onChange({ target: { value } });
  const errors = tree => findAll(tree, el => el.props.className === 'dsh-iui-error' && el.props.role === 'status');
  change('0');
  const broken = render();
  assert.deepEqual(errors(broken).map(el => el.props.children[0]), ['calculationError', 'calculationError', 'chartPartial', 'calculationError']);
  assert.equal(findAll(broken, el => el.props.className === 'dsh-iui-metric-suffix').length, 0);
  assert.equal(findAll(broken, el => el.type === 'circle').length, 1);
  findAll(broken, el => el.props['data-smart-ui-hit'] === 0)[0].props.onMouseEnter();
  assert.equal(findAll(render(), el => el.props.className === 'dsh-iui-tooltip-val')[0].props.children[0], 'calculationError');
  change('2');
  const valid = render();
  assert.equal(errors(valid).length, 0);
  assert.equal(findAll(valid, el => el.type === 'circle').length, 4);
  assert.equal(findAll(valid, el => el.props.className === 'dsh-iui-metric-value')[0].props.children[0], '5');
});
