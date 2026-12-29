// Small, deterministic arithmetic evaluator for declarative UI expressions.
// It deliberately has no JavaScript eval, property access, assignment, or I/O.

const FUNCTIONS = {
  min: Math.min,
  max: Math.max,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  abs: Math.abs,
  sqrt: Math.sqrt,
  pow: Math.pow,
};
const CONSTANTS = { pi: Math.PI };

function tokenize(source) {
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      const m = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(source.slice(i));
      if (!m) throw new Error(`Invalid number at ${i}`);
      tokens.push({ type: 'number', value: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(i));
      tokens.push({ type: 'ident', value: m[0] });
      i += m[0].length;
      continue;
    }
    if ('+-*/%^(),'.includes(c)) { tokens.push({ type: c }); i++; continue; }
    throw new Error(`Unsupported character ${JSON.stringify(c)} at ${i}`);
  }
  tokens.push({ type: 'eof' });
  return tokens;
}

class Parser {
  constructor(source) {
    this.source = source;
    this.tokens = tokenize(source);
    this.i = 0;
  }
  peek() { return this.tokens[this.i]; }
  take() { return this.tokens[this.i++]; }
  expect(type) {
    const t = this.take();
    if (t.type !== type) throw new Error(`Expected ${type}, got ${t.type}`);
    return t;
  }
  parse() {
    const node = this.parseAdditive();
    if (this.peek().type !== 'eof') throw new Error(`Unexpected token ${this.peek().type}`);
    return node;
  }
  parseAdditive() {
    let left = this.parseMultiplicative();
    while (this.peek().type === '+' || this.peek().type === '-') {
      const op = this.take().type;
      left = { type: 'binary', op, left, right: this.parseMultiplicative() };
    }
    return left;
  }
  parseMultiplicative() {
    let left = this.parseUnary();
    while (['*', '/', '%'].includes(this.peek().type)) {
      const op = this.take().type;
      left = { type: 'binary', op, left, right: this.parseUnary() };
    }
    return left;
  }
  parseUnary() {
    if (this.peek().type === '+' || this.peek().type === '-') {
      const op = this.take().type;
      return { type: 'unary', op, value: this.parseUnary() };
    }
    return this.parsePower();
  }
  parsePower() {
    const base = this.parsePrimary();
    if (this.peek().type === '^') {
      this.take();
      return { type: 'binary', op: '^', left: base, right: this.parseUnary() };
    }
    return base;
  }
  parsePrimary() {
    const t = this.take();
    if (t.type === 'number') return { type: 'number', value: t.value };
    if (t.type === 'ident') {
      if (this.peek().type === '(') {
        this.take();
        const args = [];
        if (this.peek().type !== ')') {
          args.push(this.parseAdditive());
          while (this.peek().type === ',') {
            this.take();
            args.push(this.parseAdditive());
          }
        }
        this.expect(')');
        if (!Object.hasOwn(FUNCTIONS, t.value)) throw new Error(`Unknown function ${t.value}`);
        if (t.value === 'min' || t.value === 'max') {
          if (!args.length) throw new Error(`${t.value} expects at least one argument`);
        } else {
          const count = t.value === 'pow' ? 2 : 1;
          if (args.length !== count) throw new Error(`${t.value} expects ${count} argument(s), got ${args.length}`);
        }
        return { type: 'call', name: t.value, args };
      }
      if (Object.hasOwn(CONSTANTS, t.value)) return { type: 'number', value: CONSTANTS[t.value] };
      return { type: 'variable', name: t.value };
    }
    if (t.type === '(') {
      const node = this.parseAdditive();
      this.expect(')');
      return node;
    }
    throw new Error(`Unexpected token ${t.type}`);
  }
}

function evaluateNode(node, vars) {
  switch (node.type) {
    case 'number': return node.value;
    case 'variable': {
      if (!Object.hasOwn(vars, node.name)) throw new Error(`Unknown variable ${node.name}`);
      const value = vars[node.name];
      if (typeof value === 'boolean') return Number(value);
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`Variable ${node.name} is not a finite number`);
      return value;
    }
    case 'unary': {
      const value = evaluateNode(node.value, vars);
      return node.op === '-' ? -value : value;
    }
    case 'binary': {
      const a = evaluateNode(node.left, vars);
      const b = evaluateNode(node.right, vars);
      switch (node.op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': if (b === 0) throw new Error('Division by zero'); return a / b;
        case '%': if (b === 0) throw new Error('Division by zero'); return a % b;
        case '^': return a ** b;
      }
      throw new Error(`Unsupported operator ${node.op}`);
    }
    case 'call': return FUNCTIONS[node.name](...node.args.map(arg => evaluateNode(arg, vars)));
    default: throw new Error(`Unsupported expression node ${node.type}`);
  }
}

export function parseExpression(source) {
  if (typeof source !== 'string' || source.length === 0 || source.length > 500) {
    throw new Error('Expression must be a non-empty string of at most 500 characters');
  }
  return new Parser(source).parse();
}

export function validateExpression(source) {
  parseExpression(source);
}

export function evaluateExpression(source, vars = {}) {
  return evaluateParsedExpression(parseExpression(source), vars);
}

export function evaluateParsedExpression(ast, vars) {
  const value = evaluateNode(ast, vars);
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Expression did not produce a finite number');
  return value;
}

export function variablesOf(node, out = new Set()) {
  if (!node) return out;
  if (node.type === 'variable') out.add(node.name);
  if (node.type === 'unary') variablesOf(node.value, out);
  if (node.type === 'binary') { variablesOf(node.left, out); variablesOf(node.right, out); }
  if (node.type === 'call') for (const arg of node.args) variablesOf(arg, out);
  return out;
}
