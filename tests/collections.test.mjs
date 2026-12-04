import test from 'node:test';
import assert from 'node:assert/strict';
import { COLLECTIONS_KEY, saveCollection, loadCollection, collectionBackup } from '../collections-model.js';
const entry = (kind = 'film') => ({ id: crypto.randomUUID(), kind, name: '我的收藏', creator: '作者', year: '2026', cover: '', state: 'wish', note: '一点感受', updatedAt: new Date().toISOString() });
test('film and book collections persist separately from the existing diary and export together', () => {
  const data = new Map([['shiguang.entries.v1', 'existing diary']]);
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const items = [entry(), entry('book')];
  saveCollection(storage, items);
  assert.deepEqual(loadCollection(storage), items);
  assert.equal(data.get('shiguang.entries.v1'), 'existing diary');
  assert.deepEqual(JSON.parse(collectionBackup(items)).items, items);
});
test('invalid cover or duplicate items leave the previous saved collection intact', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const valid = entry(); saveCollection(storage, [valid]);
  const saved = data.get(COLLECTIONS_KEY);
  for (const cover of ['javascript:alert(1)', 'http://example.com/cover.jpg', 'https://user:secret@example.com/cover.jpg']) {
    assert.throws(() => saveCollection(storage, [{ ...valid, cover }]));
  }
  assert.throws(() => saveCollection(storage, [valid, valid]));
  assert.throws(() => saveCollection(storage, [{ ...valid, state: 'reading' }]));
  assert.equal(data.get(COLLECTIONS_KEY), saved);
});
