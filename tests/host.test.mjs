import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { apply, inject } from '../index.js';

const example = name => JSON.parse(readFileSync(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));

test('registered prompt includes proactive cases, exclusions and explicit requests', () => {
  let prompt;
  apply({ tools: { register() {} }, systemPrompt: { section(s) { prompt = s; } } });
  assert.equal(prompt.name, 'smart-ui');
  assert.equal(prompt.interpolate, false);
  for (const rule of [/proactively/, /adjustable inputs/, /comparing alternatives/, /trend, outlier or gap/,
    /text-only/, /single calculation/, /MUST call smart_ui/, /Never invent observations/]) {
    assert.match(prompt.text, rule);
  }
});

test('host confirms validation only and rejects invalid initial calculations', async () => {
  const tools = [];
  const sections = [];
  const ctx = {
    tools: { register: tool => { tools.push(tool); return () => {}; } },
    systemPrompt: { section: section => { sections.push(section); return () => {}; } },
  };
  assert.deepEqual(inject, ['tools', 'systemPrompt']);
  apply(ctx);
  assert.equal(tools.length, 1);
  assert.equal(sections.length, 1);
  const tool = tools[0];
  assert.equal(tool.name, 'smart_ui');
  assert.equal(tool.parameters.required[0], 'spec');
  assert.equal(tool.parameters.properties.spec.type, 'object');

  const result = await tool.execute({ spec: example('savings-calculator') }, {});
  assert.deepEqual(result, { ok: true, version: '0.1', title: '储蓄计算器', summary: example('savings-calculator').description });
  const content = tool.output.render({ spec: 'ignored' }, result);
  assert.match(content[0].text, /Interactive UI validated: 储蓄计算器/);
  assert.doesNotMatch(content[0].text, /rendered|displayed/i);
  const spec = { version: '0.1', initial: { n: 2 }, root: { type: 'metric', label: 'Price', value: { expr: '10/n' } } };
  const fallback = await tool.execute({ spec });
  assert.match(fallback.summary, /Validated/);
  await assert.rejects(() => tool.execute({ spec: { ...spec, initial: { n: 0 } } }),
    /Invalid smart_ui spec: \$\.root\.value\.expr: .*Division by zero/);
  await assert.rejects(() => tool.execute({ spec: '{"version":"9.9"}' }, {}), /Invalid smart_ui spec/);
});
