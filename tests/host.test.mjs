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

test('host registers smart_ui and returns a concise rendered result', async () => {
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
  assert.match(content[0].text, /Interactive UI rendered: 储蓄计算器/);
  await assert.rejects(() => tool.execute({ spec: '{"version":"9.9"}' }, {}), /Invalid smart_ui spec/);
});
