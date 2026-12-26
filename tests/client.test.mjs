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
  const el = toolView({ phase: 'result', block, callId: 'c1', t: key => ({ renderedBelow: '交互界面已显示在本轮回复下方', invalid: '界面描述无效' }[key] || key) });
  assert.equal(el.props['data-smart-ui-inline-note'], '');
  assert.ok(JSON.stringify(el).includes('抖音流量分析模型'));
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

test('line chart hover renders crosshair and tooltip with deduplicated labels, plus reference line', () => {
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
  assert.equal(rows.length, 1); // duplicate label deduplicated
  assert.ok(JSON.stringify(tooltips[0]).includes('142'));

  // Mouse leave clears tooltip
  findAll(after, el => el.type === 'svg')[0].props.onMouseLeave();
  const cleared = harness.render(mount);
  assert.equal(findAll(cleared, el => el.props['data-smart-ui-tooltip'] !== undefined).length, 0);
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
