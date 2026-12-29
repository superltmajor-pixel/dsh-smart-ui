// Check the release manifest and resource names before publishing.
import assert from 'node:assert/strict';
import { accessSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const manifest = JSON.parse(read('package.json'));
assert.equal(manifest.name, 'dsh-smart-ui');
assert.match(manifest.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/);
assert.notEqual(manifest.private, true, 'publication must not be blocked by the private flag');
assert.equal(manifest.publishConfig?.access, 'public');
assert.equal(manifest.publishConfig?.registry, 'https://registry.npmjs.org/');
assert.equal(manifest.license, 'SEE LICENSE IN LICENSE');
assert.equal(manifest.author, 'superltmajor-pixel');
assert.equal(manifest.repository?.url, 'git+https://github.com/superltmajor-pixel/dsh-smart-ui.git');
assert.equal(manifest.engines.dsh, '^0.4.0-rc.1');
assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml');
assert.deepEqual(manifest.dsh.client.inject, ['@deepseek-ai/dsh-client-ui-tool', '@deepseek-ai/dsh-client-ui-chat']);
assert.match(read('cordis.patch.yml'), /id:\s*dsh-smart-ui/);
assert.match(read('cordis.patch.yml'), /name:\s*dsh-smart-ui/);
assert.match(read('client.js'), /id:\s*'dsh-smart-ui'/);
assert.doesNotMatch(read('client.js'), /@local\//);
assert.doesNotMatch(read('client.js'), /dsh-intelligent-ui/);
assert.match(read('LICENSE'), /MIT \+ NO CLAUDE License \(MITNC-1\.0\)/);
assert.match(read('LICENSE'), /NO CLAUDE EXCLUSION/);
for (const file of ['README.md', 'README.en.md', 'CHANGELOG.md', 'LICENSE', 'docs/PROTOCOL.md', 'docs/PROTOCOL.en.md']) {
  accessSync(new URL(file, root));
}
for (const file of ['README.md', 'README.en.md', 'CHANGELOG.md', 'LICENSE']) assert.ok(manifest.files.includes(file), `files must include ${file}`);
for (const locale of ['en', 'zh']) assert.ok(JSON.parse(read(`locale/${locale}.json`)).meta.title);
assert.ok(fileURLToPath(import.meta.resolve('dsh-smart-ui/client')).endsWith('client.js'));
assert.ok(fileURLToPath(import.meta.resolve('dsh-smart-ui/icon')).endsWith('icon.svg'));
const host = await import('dsh-smart-ui');
assert.equal(host.name, 'intelligent-ui');
assert.equal(typeof host.apply, 'function');
assert.deepEqual(host.inject, ['tools', 'systemPrompt']);
console.log('Smart UI package metadata, loader names and exports: passed.');
