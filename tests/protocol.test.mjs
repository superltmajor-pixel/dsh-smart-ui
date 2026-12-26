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

test('expressions are arithmetic only and handle functions', () => {
  assert.equal(evaluateExpression('2 + 3 * 4'), 14);
  assert.equal(evaluateExpression('(2 + 3) * 4'), 20);
  assert.equal(evaluateExpression('2 ^ 3 ^ 2'), 512);
  assert.equal(evaluateExpression('max(1, 5, 3) + round(2.6)'), 8);
  assert.equal(evaluateExpression('monthly * 12 * years', { monthly: 1000, years: 10 }), 120000);
  assert.throws(() => evaluateExpression('missing + 1', {}), /Unknown variable/);
  assert.throws(() => evaluateExpression('1 / 0', {}), /Division by zero/);
});
