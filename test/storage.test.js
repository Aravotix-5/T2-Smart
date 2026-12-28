const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore } = require('../src/storage');

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'store-'));

test('a project can be reopened with its notes', () => {
  const root = temp();
  const { id } = createStore(root).create('  Demo  ');
  createStore(root).save(id, 'hello');
  const p = createStore(root).load(id);
  assert.deepStrictEqual([p.name, p.notes, p.recovered], ['Demo', 'hello', false]);
});

test('a damaged file is restored from backup and kept', () => {
  const root = temp();
  const store = createStore(root);
  const { id } = store.create('Demo');
  store.save(id, 'one');
  store.save(id, 'two');
  fs.writeFileSync(path.join(root, id, 'project.json'), '{broken');
  const p = store.load(id);
  assert.deepStrictEqual([p.notes, p.recovered], ['one', true]);
  assert.ok(fs.readdirSync(path.join(root, id)).some(f => f.startsWith('damaged-')));
});

test('a missing main file is recovered', () => {
  const root = temp();
  const store = createStore(root);
  const { id } = store.create('Demo');
  fs.unlinkSync(path.join(root, id, 'project.json'));
  assert.strictEqual(store.load(id).name, 'Demo');
});

test('bad input is rejected', () => {
  const store = createStore(temp());
  assert.throws(() => store.create('   '));
  assert.throws(() => store.load('../outside'));
});
