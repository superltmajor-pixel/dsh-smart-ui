import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateSpec, ProtocolError } from '../protocol.js';
import { evaluateExpression } from '../expression.js';

const example = name => JSON.parse(readFileSync(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));

test('legacy examples validate through the same v0.1 protocol', () => {
  const savings = validateSpec(example('savings-calculator'));
  const planner = validateSpec(example('weekend-planner'));
  assert.equal(savings.version, '0.1');
  assert.equal(planner.version, '0.1');
  assert.equal(savings.title, '储蓄计算器');
  assert.equal(planner.title, '周末安排对比');
  assert.ok(JSON.stringify(savings).includes('slider'));
  assert.ok(JSON.stringify(planner).includes('select'));
});

test('douyin example leads with the original score and keeps simulation independent', () => {
  const { initial, root } = validateSpec(example('douyin-traffic-analyzer'));
  const [main, , inputs, views, simulation] = root.children;
  assert.equal(main.emphasis, 'primary');
  assert.equal(evaluateExpression(main.value.expr, initial), 92);
  assert.equal(inputs.type, 'details');
  assert.ok(!inputs.open);
  assert.equal(views.type, 'switcher');
  assert.deepEqual(views.children.map(child => child.type), ['chart', 'table']);
  const [slider, score] = simulation.children;
  const state = { ...initial, [slider.bind]: 15 };
  assert.equal(evaluateExpression(score.value.expr, state), 82);
  assert.equal(evaluateExpression(main.value.expr, state), 92);
  assert.equal(root.children.at(-1).action.type, 'reset');
});

const validateRoot = root => validateSpec({ version: '0.1', root });
const metric = { type: 'metric', label: 'A', value: 10 };

test('metric emphasis is optional and details validate all descendants', () => {
  const details = { type: 'details', label: '参数', open: true, children: [metric, ...['primary', 'secondary', 'quiet'].map(emphasis => ({ ...metric, emphasis }))] };
  validateRoot(details);
  assert.throws(() => validateRoot({ ...metric, emphasis: 'high' }), /emphasis/);
  assert.throws(() => validateRoot({ ...details, open: 1 }), /open/);
  assert.throws(() => validateRoot({ ...details, label: '  ' }), /label/);
  assert.throws(() => validateRoot({ ...details, children: [] }), /children/);
  assert.throws(() => validateRoot({ ...details, open: false, children: [{ type: 'html' }] }), /unsupported/);
  let nested = metric;
  for (let i = 0; i < 17; i++) nested = { ...details, children: [nested] };
  assert.throws(() => validateRoot(nested), /nesting/);
});

test('switcher requires two to four distinct labels and one valid node per label', () => {
  const views = { type: 'switcher', labels: ['A', 'B'], children: [metric, metric] };
  validateRoot({ ...views, labels: ['A', 'B', 'C', 'D'], children: Array(4).fill(metric) });
  for (const labels of [['A'], ['A', 'B', 'C', 'D', 'E'], ['A', ' A '], ['A', ' '], ['A', 'x'.repeat(41)], ['A', 1]]) {
    assert.throws(() => validateRoot({ ...views, labels, children: labels.map(() => metric) }), /labels/);
  }
  assert.throws(() => validateRoot({ ...views, children: [metric] }), /children/);
  assert.throws(() => validateRoot({ ...views, children: [metric, { ...metric, value: { expr: 'missing' } }] }), /unknown state key/);
});

test('protocol rejects malformed and unsafe UI descriptions', () => {
  const base = example('savings-calculator');
  assert.throws(() => validateSpec('{bad json'), ProtocolError);
  assert.throws(() => validateSpec({ ...base, version: '9.9' }), ProtocolError);
  assert.throws(() => validateSpec({ ...base, root: { type: 'html', text: '<script>alert(1)</script>' } }), ProtocolError);
  assert.throws(() => validateSpec({ ...base, root: { type: 'slider', bind: 'missing', label: 'x', min: 0, max: 1 } }), ProtocolError);
  assert.throws(() => validateSpec({ ...base, root: { type: 'metric', label: 'x', value: { expr: 'window.alert(1)' } } }), ProtocolError);
});

test('control bindings require typed initial values within their bounds and option set', () => {
  const check = (x, control) => validateSpec({ version: '0.1', initial: { x }, root: { label: 'X', bind: 'x', ...control } });
  for (const type of ['slider', 'number']) {
    const control = { type, min: -1, max: 2 };
    for (const x of [-2, 3, '1', true]) assert.throws(() => check(x, control), /\$\.initial\.x/);
    for (const x of [-1, 0, 2]) check(x, control);
  }
  assert.throws(() => check(-1, { type: 'number', min: 0 }), /at least/);
  assert.throws(() => check(1, { type: 'number', max: 0 }), /at most/);
  const select = { type: 'select', options: [{ label: 'one', value: 1 }, { label: 'off', value: false }] };
  for (const x of ['1', 2, 'false']) assert.throws(() => check(x, select), /select option/);
  for (const x of [false, 1]) check(x, select);
  for (const x of [0, 1, 'false']) assert.throws(() => check(x, { type: 'toggle' }), /boolean/);
  check(false, { type: 'toggle' });
});

test('slider initial values must align with the native range step grid', () => {
  const check = (x, control) => validateSpec({ version: '0.1', initial: { x }, root: { type: 'slider', label: 'X', bind: 'x', ...control } });
  assert.throws(() => check(3, { min: 0, max: 10, step: 2 }), /\$\.initial\.x: must align with slider/);
  for (const x of [0, 2, 4, 10]) check(x, { min: 0, max: 10, step: 2 });
  for (const x of [0.1, 3.1, 8]) check(x, { min: 0.1, max: 8, step: 0.05 });
  for (const x of [0.1, 0.3, 1]) check(x, { min: 0.1, max: 1, step: 0.1 });
  check(4, { min: 1, max: 5 });
  assert.throws(() => check(4.5, { min: 1, max: 5 }), /must align with slider/);
  assert.throws(() => check(4.5, { min: 1, max: 5, step: 1 }), /must align with slider/);
  // Number fields display their exact initial value and do not auto-snap like range inputs.
  validateSpec({ version: '0.1', initial: { x: 3 }, root: { type: 'number', label: 'X', bind: 'x', min: 0, max: 10, step: 2 } });
});

test('pi is reserved and argument counts are checked before evaluation', () => {
  assert.throws(() => validateSpec({ version: '0.1', initial: { pi: 4 }, root: metric }), /initial\.pi: .*reserved/);
  assert.equal(evaluateExpression('pi'), Math.PI);
  for (const expr of ['round(1,2)', 'abs()', 'ceil(1,2)', 'floor()', 'sqrt(1,2)', 'min()', 'max()', 'pow(2)', 'pow(2,3,4)']) {
    assert.throws(() => validateRoot({ ...metric, value: { expr } }), /value\.expr: .*expects/);
  }
  assert.equal(evaluateExpression('min(4) + max(1,2,3) + pow(2,3)'), 15);
});

test('expressions are arithmetic only and handle functions', () => {
  assert.equal(evaluateExpression('2 + 3 * 4'), 14);
  assert.equal(evaluateExpression('(2 + 3) * 4'), 20);
  assert.equal(evaluateExpression('2 ^ 3 ^ 2'), 512);
  assert.equal(evaluateExpression('max(1, 5, 3) + round(2.6)'), 8);
  assert.equal(evaluateExpression('monthly * 12 * years', { monthly: 1000, years: 10 }), 120000);
  assert.throws(() => evaluateExpression('missing + 1', {}), /Unknown variable/);
  assert.throws(() => evaluateExpression('1 / 0', {}), /Division by zero/);
});

test('booleans count as 0 or 1 in arithmetic, without coercing strings', () => {
  for (const shipping of [false, true]) {
    const spec = { version: '0.1', initial: { shipping }, root: { ...metric, value: { expr: '100 + 10 * shipping' } } };
    assert.equal(validateSpec(spec), spec);
    assert.equal(evaluateExpression(spec.root.value.expr, spec.initial), shipping ? 110 : 100);
    assert.equal(evaluateExpression('shipping', spec.initial), shipping ? 1 : 0);
  }
  assert.throws(() => evaluateExpression('shipping', { shipping: '1' }), /not a finite number/);
});

test('initial calculation errors locate the exact cell or data point, including hidden views', () => {
  const table = { type: 'table', columns: [{ key: 'cost', label: 'Cost' }], rows: [{ cost: 2 }, { cost: { expr: '10 % count' } }] };
  const chart = { type: 'chart', kind: 'line', categories: ['A', 'B'], series: [{ label: 's', values: [1, { expr: 'sqrt(count)' }] }] };
  const root = { type: 'switcher', labels: ['Values', 'Trend'], children: [table, chart] };
  const check = count => validateSpec({ version: '0.1', initial: { count }, root });
  assert.throws(() => check(0), /\$\.root\.children\[0\]\.rows\[1\]\.cost\.expr: .*Division by zero/);
  assert.throws(() => check(-1), /\$\.root\.children\[1\]\.series\[0\]\.values\[1\]\.expr: .*finite number/);
  assert.throws(() => check('1'), /\$\.root\.children\[0\]\.rows\[1\]\.cost\.expr: .*Variable count/);
  assert.throws(() => validateRoot({ ...metric, value: { expr: 'pow(10,500)' } }), ProtocolError);
  assert.ok(check(4));
});
