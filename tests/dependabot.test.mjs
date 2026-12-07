// dependabot.test.mjs — GOV-REPO-02: Dependabot watches EVERY ecosystem the repo has, and every entry follows the
// fleet rules (PRs to `staging`, 7-day cooldown). File check only, no YAML library (the game has no dependencies).
// Run: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfgPath = path.join(root, '.github', 'dependabot.yml');
const read = () => fs.readFileSync(cfgPath, 'utf8').replace(/\r\n/g, '\n');

// One entry per `- package-ecosystem:` block: { ecosystem, directory, text }.
function entries(text) {
  return text.split(/^ {2}- (?=package-ecosystem:)/m).slice(1).map((block) => ({
    ecosystem: (block.match(/package-ecosystem:\s*"([^"]+)"/) || [])[1],
    directory: (block.match(/^\s*directory:\s*"([^"]+)"/m) || [])[1],
    text: block,
  }));
}

// The ecosystems this repo actually has, found from its files.
function expected() {
  const want = [{ ecosystem: 'github-actions', directory: '/' }];
  if (fs.existsSync(path.join(root, 'tests', 'ui', 'package.json'))) want.push({ ecosystem: 'npm', directory: '/tests/ui' });
  if (fs.existsSync(path.join(root, 'package.json'))) want.push({ ecosystem: 'npm', directory: '/' });
  if (fs.existsSync(path.join(root, 'requirements.txt'))) want.push({ ecosystem: 'pip', directory: '/' });
  return want;
}

test('dependabot.yml exists, version 2', () => {
  assert.ok(fs.existsSync(cfgPath), '.github/dependabot.yml is missing');
  assert.match(read(), /^version: 2$/m);
});

test('every ecosystem of the repo has a Dependabot entry', () => {
  const have = entries(read()).map((e) => `${e.ecosystem} ${e.directory}`);
  for (const w of expected()) assert.ok(have.includes(`${w.ecosystem} ${w.directory}`), `missing: ${w.ecosystem} ${w.directory}`);
});

test('every entry targets staging with a 7-day cooldown and a weekly schedule', () => {
  const all = entries(read());
  assert.ok(all.length > 0);
  for (const e of all) {
    assert.match(e.text, /target-branch:\s*"staging"/, `${e.ecosystem} ${e.directory}: target-branch`);
    assert.match(e.text, /cooldown:\n\s+default-days: 7/, `${e.ecosystem} ${e.directory}: cooldown`);
    assert.match(e.text, /interval:\s*"weekly"/, `${e.ecosystem} ${e.directory}: schedule`);
  }
});
