import { evaluateParsedExpression, parseExpression, variablesOf } from './expression.js';

export const SPEC_VERSION = '0.1';
export const MAX_SPEC_CHARS = 120_000;
const MAX_NODES = 240;
const MAX_DEPTH = 16;

export class ProtocolError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ProtocolError';
  }
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
const RESERVED = new Set(['__proto__', 'prototype', 'constructor']);

function fail(path, message) {
  throw new ProtocolError(`${path}: ${message}`);
}

function string(value, path, { min = 1, max = 1000 } = {}) {
  if (typeof value !== 'string' || value.length < min || value.length > max) {
    fail(path, `must be a string of ${min}..${max} characters`);
  }
}

function finite(value, path) {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'must be a finite number');
}

function literal(value, path, maxText = 500) {
  if (typeof value === 'number') { finite(value, path); return; }
  if (typeof value === 'boolean') return;
  if (typeof value === 'string') { string(value, path, { min: 0, max: maxText }); return; }
  fail(path, 'must be a number, boolean, or string');
}

function stateKey(value, path, ctx) {
  if (typeof value !== 'string' || !KEY.test(value) || RESERVED.has(value)) {
    fail(path, 'must be a plain identifier');
  }
  if (!ctx.initialKeys.has(value)) fail(path, `state key "${value}" is not declared in initial`);
}

function numericInitial(control, ctx) {
  const path = `$.initial.${control.bind}`;
  const value = ctx.initial[control.bind];
  finite(value, path);
  if (control.min !== undefined && value < control.min) fail(path, `must be at least ${control.min}`);
  if (control.max !== undefined && value > control.max) fail(path, `must be at most ${control.max}`);
}

function onStepGrid(value, min, step) {
  const steps = (value - min) / step;
  if (!Number.isFinite(steps)) return false;
  const nearest = Math.round(steps);
  const tolerance = Math.max(1e-9, Number.EPSILON * Math.abs(steps) * 8);
  return Math.abs(steps - nearest) <= tolerance;
}

function valueExpr(value, path, ctx, { allowText = true } = {}) {
  if (typeof value === 'number') { finite(value, path); return; }
  if (allowText && typeof value === 'string') { string(value, path, { min: 0, max: 2000 }); return; }
  if (isObject(value) && Object.keys(value).length === 1 && typeof value.expr === 'string') {
    let ast;
    try { ast = parseExpression(value.expr); } catch (error) { fail(path + '.expr', error.message); }
    for (const name of variablesOf(ast)) {
      if (!ctx.initialKeys.has(name)) fail(path + '.expr', `unknown state key "${name}"`);
    }
    try { evaluateParsedExpression(ast, ctx.initial); } catch (error) {
      fail(path + '.expr', `cannot evaluate with initial values: ${error.message}`);
    }
    return;
  }
  fail(path, allowText ? 'must be text, a number, or {"expr": "..."}' : 'must be a number or {"expr": "..."}');
}

function children(value, path, ctx, depth) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 40) {
    fail(path, 'must be an array of 1..40 nodes');
  }
  value.forEach((child, index) => node(child, `${path}[${index}]`, ctx, depth + 1));
}

function node(value, path, ctx, depth) {
  if (depth > MAX_DEPTH) fail(path, `nesting exceeds ${MAX_DEPTH}`);
  if (!isObject(value)) fail(path, 'must be a node object');
  if (++ctx.nodes > MAX_NODES) fail('$', `node count exceeds ${MAX_NODES}`);
  if (typeof value.type !== 'string') fail(path + '.type', 'must be a node type');
  switch (value.type) {
    case 'stack':
      children(value.children, path + '.children', ctx, depth);
      if (value.gap !== undefined && !['sm', 'md', 'lg'].includes(value.gap)) fail(path + '.gap', 'must be sm, md, or lg');
      break;
    case 'grid':
      children(value.children, path + '.children', ctx, depth);
      if (value.columns !== undefined && (!Number.isInteger(value.columns) || value.columns < 1 || value.columns > 4)) {
        fail(path + '.columns', 'must be an integer from 1 to 4');
      }
      break;
    case 'details':
      string(value.label, path + '.label', { max: 160 });
      if (!value.label.trim()) fail(path + '.label', 'must not be blank');
      if (value.open !== undefined && typeof value.open !== 'boolean') fail(path + '.open', 'must be a boolean');
      children(value.children, path + '.children', ctx, depth);
      break;
    case 'switcher': {
      if (!Array.isArray(value.labels) || value.labels.length < 2 || value.labels.length > 4) fail(path + '.labels', 'must contain 2..4 labels');
      const seen = new Set();
      value.labels.forEach((label, index) => {
        const key = `${path}.labels[${index}]`;
        string(label, key, { max: 40 });
        if (!label.trim() || seen.has(label.trim())) fail(key, 'must be nonblank and unique');
        seen.add(label.trim());
      });
      if (!Array.isArray(value.children) || value.children.length !== value.labels.length) fail(path + '.children', 'must match labels length');
      children(value.children, path + '.children', ctx, depth);
      break;
    }
    case 'text':
      string(value.text, path + '.text', { max: 4000 });
      if (value.tone !== undefined && !['default', 'muted', 'strong'].includes(value.tone)) fail(path + '.tone', 'must be default, muted, or strong');
      break;
    case 'metric':
      string(value.label, path + '.label', { max: 160 });
      if (value.emphasis !== undefined && !['primary', 'secondary', 'quiet'].includes(value.emphasis)) fail(path + '.emphasis', 'must be primary, secondary, or quiet');
      valueExpr(value.value, path + '.value', ctx);
      if (value.hint !== undefined) string(value.hint, path + '.hint', { max: 400 });
      if (value.suffix !== undefined) string(value.suffix, path + '.suffix', { max: 24 });
      break;
    case 'slider': {
      stateKey(value.bind, path + '.bind', ctx);
      string(value.label, path + '.label', { max: 160 });
      finite(value.min, path + '.min');
      finite(value.max, path + '.max');
      if (value.min >= value.max) fail(path, 'slider min must be less than max');
      if (value.step !== undefined) { finite(value.step, path + '.step'); if (value.step <= 0) fail(path + '.step', 'must be positive'); }
      numericInitial(value, ctx);
      const step = value.step ?? 1;
      if (!onStepGrid(ctx.initial[value.bind], value.min, step)) {
        fail(`$.initial.${value.bind}`, `must align with slider min ${value.min} and step ${step}`);
      }
      if (value.suffix !== undefined) string(value.suffix, path + '.suffix', { max: 24 });
      break;
    }
    case 'number': {
      stateKey(value.bind, path + '.bind', ctx);
      string(value.label, path + '.label', { max: 160 });
      for (const key of ['min', 'max', 'step']) if (value[key] !== undefined) finite(value[key], `${path}.${key}`);
      if (value.min !== undefined && value.max !== undefined && value.min >= value.max) fail(path, 'number min must be less than max');
      numericInitial(value, ctx);
      if (value.step !== undefined && value.step <= 0) fail(path + '.step', 'must be positive');
      if (value.suffix !== undefined) string(value.suffix, path + '.suffix', { max: 24 });
      break;
    }
    case 'select':
      stateKey(value.bind, path + '.bind', ctx);
      string(value.label, path + '.label', { max: 160 });
      if (!Array.isArray(value.options) || value.options.length < 1 || value.options.length > 30) fail(path + '.options', 'must contain 1..30 options');
      value.options.forEach((option, index) => {
        if (!isObject(option)) fail(`${path}.options[${index}]`, 'must be an object');
        string(option.label, `${path}.options[${index}].label`, { max: 160 });
        literal(option.value, `${path}.options[${index}].value`);
      });
      if (!value.options.some(option => option.value === ctx.initial[value.bind])) {
        fail(`$.initial.${value.bind}`, 'must match a select option value and type');
      }
      break;
    case 'toggle':
      stateKey(value.bind, path + '.bind', ctx);
      string(value.label, path + '.label', { max: 160 });
      if (typeof ctx.initial[value.bind] !== 'boolean') fail(`$.initial.${value.bind}`, 'must be a boolean');
      break;
    case 'button': {
      string(value.label, path + '.label', { max: 80 });
      if (value.variant !== undefined && !['primary', 'secondary'].includes(value.variant)) fail(path + '.variant', 'must be primary or secondary');
      if (!isObject(value.action)) fail(path + '.action', 'must be an action object');
      if (value.action.type === 'reset') break;
      if (value.action.type === 'set') {
        stateKey(value.action.bind, path + '.action.bind', ctx);
        literal(value.action.value, path + '.action.value');
        break;
      }
      fail(path + '.action.type', 'must be reset or set');
      break;
    }
    case 'table': {
      if (!Array.isArray(value.columns) || value.columns.length < 1 || value.columns.length > 8) fail(path + '.columns', 'must contain 1..8 columns');
      const keys = new Set();
      value.columns.forEach((column, index) => {
        if (!isObject(column)) fail(`${path}.columns[${index}]`, 'must be an object');
        if (typeof column.key !== 'string' || !KEY.test(column.key)) fail(`${path}.columns[${index}].key`, 'must be an identifier');
        if (keys.has(column.key)) fail(`${path}.columns[${index}].key`, 'must be unique');
        keys.add(column.key);
        string(column.label, `${path}.columns[${index}].label`, { max: 120 });
      });
      if (!Array.isArray(value.rows) || value.rows.length < 1 || value.rows.length > 50) fail(path + '.rows', 'must contain 1..50 rows');
      value.rows.forEach((row, index) => {
        if (!isObject(row)) fail(`${path}.rows[${index}]`, 'must be an object');
        for (const key of keys) valueExpr(row[key], `${path}.rows[${index}].${key}`, ctx);
      });
      if (value.caption !== undefined) string(value.caption, path + '.caption', { max: 200 });
      break;
    }
    case 'chart': {
      if (!['bar', 'line'].includes(value.kind)) fail(path + '.kind', 'must be bar or line');
      if (!Array.isArray(value.categories) || value.categories.length < 2 || value.categories.length > 24) fail(path + '.categories', 'must contain 2..24 labels');
      value.categories.forEach((category, index) => string(category, `${path}.categories[${index}]`, { max: 80 }));
      if (!Array.isArray(value.series) || value.series.length < 1 || value.series.length > 4) fail(path + '.series', 'must contain 1..4 series');
      value.series.forEach((series, index) => {
        if (!isObject(series)) fail(`${path}.series[${index}]`, 'must be an object');
        string(series.label, `${path}.series[${index}].label`, { max: 120 });
        if (!Array.isArray(series.values) || series.values.length !== value.categories.length) fail(`${path}.series[${index}].values`, 'must match categories length');
        series.values.forEach((item, itemIndex) => valueExpr(item, `${path}.series[${index}].values[${itemIndex}]`, ctx, { allowText: false }));
      });
      if (value.height !== undefined) {
        finite(value.height, path + '.height');
        if (value.height < 100 || value.height > 500) fail(path + '.height', 'must be between 100 and 500');
      }
      if (value.referenceLine !== undefined) finite(value.referenceLine, path + '.referenceLine');
      if (value.referenceLabel !== undefined) string(value.referenceLabel, path + '.referenceLabel', { max: 80 });
      if (value.showValues !== undefined && typeof value.showValues !== 'boolean') fail(path + '.showValues', 'must be a boolean');
      break;
    }
    case 'callout':
      string(value.text, path + '.text', { max: 1200 });
      if (value.tone !== undefined && !['info', 'warn', 'success'].includes(value.tone)) fail(path + '.tone', 'must be info, warn, or success');
      break;
    case 'divider':
      break;
    default:
      fail(path + '.type', `unsupported node type "${value.type}"`);
  }
}

export function validateSpec(raw) {
  let spec = raw;
  if (typeof raw === 'string') {
    if (raw.length > MAX_SPEC_CHARS) fail('$', `spec exceeds ${MAX_SPEC_CHARS} characters`);
    try { spec = JSON.parse(raw); } catch (error) { fail('$', `invalid JSON: ${error.message}`); }
  }
  if (!isObject(spec)) fail('$', 'must be a JSON object');
  if (spec.version !== SPEC_VERSION) fail('$.version', `must be "${SPEC_VERSION}"`);
  if (spec.title !== undefined) string(spec.title, '$.title', { max: 200 });
  if (spec.description !== undefined) string(spec.description, '$.description', { max: 1200 });
  const initial = spec.initial ?? {};
  if (!isObject(initial)) fail('$.initial', 'must be an object');
  const initialKeys = new Set();
  for (const [key, value] of Object.entries(initial)) {
    if (key === 'pi') fail('$.initial.pi', 'pi is a reserved mathematical constant');
    if (!KEY.test(key) || RESERVED.has(key)) fail(`$.initial.${key}`, 'must be a plain identifier');
    if (initialKeys.size >= 50) fail('$.initial', 'must contain at most 50 keys');
    literal(value, `$.initial.${key}`);
    initialKeys.add(key);
  }
  const ctx = { nodes: 0, initialKeys, initial };
  node(spec.root, '$.root', ctx, 0);
  return spec;
}
