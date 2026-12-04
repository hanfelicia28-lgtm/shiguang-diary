import test from 'node:test';
import assert from 'node:assert/strict';
import { createEntry, makeBackup } from '../model.js';
import { collectionBackup } from '../collections-model.js';
import { mapBackups } from '../database/backup-mapping.mjs';
test('legacy backups convert without losing trash, item notes, or exposing entries', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const entry = createEntry(); entry.id = 'old-non-uuid'; entry.content = '私密文字'; entry.deletedAt = entry.updatedAt;
  const item = { id: 'my-book', kind: 'book', name: '书', creator: '作者', year: '', cover: '', state: 'done', note: '书评', updatedAt: new Date().toISOString() };
  const mapped = mapBackups({ userId, diaryText: makeBackup([entry]), collectionText: collectionBackup([item]) });
  assert.equal(mapped.tables.planet_diary_entries[0].id, entry.id);
  assert.equal(mapped.tables.planet_diary_entries[0].deleted_at, entry.deletedAt);
  assert.equal(mapped.tables.planet_collection_items[0].note, '书评');
  assert.equal(mapped.tables.planet_reviews[0].collection_item_id, item.id);
  assert.equal(mapped.tables.planet_reviews[0].body, '书评');
  assert.deepEqual(mapped.tables.planet_showcase_entries, []);
  assert.deepEqual(mapBackups({ userId, collectionText: collectionBackup([item]) }).tables.planet_reviews, mapped.tables.planet_reviews);
  assert.throws(() => mapBackups({ userId: 'wrong', diaryText: makeBackup([entry]) }));
});
