import test from 'node:test';
import assert from 'node:assert/strict';
import { createEntry, validateEntries, parseBackup, makeBackup, mergeEntries, selectEntries, STORAGE_KEY, loadEntries, persistEntries } from '../model.js';
import * as classic from '../classic/model.js';

test('backup round trip preserves validated entries', () => {
  const entry = createEntry(); entry.title='今天'; entry.tags=['生活'];
  const parsed = parseBackup(makeBackup([entry]));
  assert.equal(parsed[0].title, '今天'); assert.deepEqual(parsed[0].tags,['生活']);
});
test('invalid backup rejected without partial import', () => {
  assert.throws(() => parseBackup(JSON.stringify({app:'shiguang-diary',version:1,entries:[{id:'x'}]})));
});
test('merge keeps newer version by updatedAt', () => {
  const old=createEntry(); old.id='same'; old.title='old'; old.updatedAt='2025-01-01T00:00:00.000Z';
  const newer={...old,title:'new',updatedAt:'2026-01-01T00:00:00.000Z'};
  assert.equal(mergeEntries([old],[newer])[0].title,'new');
});
test('filters deleted and searches tags', () => {
  const a=createEntry(); a.title='散步'; a.tags=['健康'];
  const b=createEntry(); b.deletedAt=new Date().toISOString();
  assert.equal(selectEntries([a,b],'all','健康').length,1); assert.equal(selectEntries([a,b],'trash').length,1);
});

test('world and classic views preserve the existing stored diary including trash', () => {
  const data=new Map();
  const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  const oldEntry=classic.createEntry(); oldEntry.title='升级前的手记'; oldEntry.tags=['保留'];
  const trashed=classic.createEntry(); trashed.deletedAt=new Date().toISOString();
  classic.persistEntries(storage,[oldEntry,trashed]);
  assert.equal(STORAGE_KEY,'shiguang.entries.v1');
  const loaded=loadEntries(storage);
  assert.deepEqual(loaded,[oldEntry,trashed]);
  loaded[0].content='新版继续写'; persistEntries(storage,loaded);
  assert.equal(classic.loadEntries(storage)[0].content,'新版继续写');
  assert.equal(classic.selectEntries(classic.loadEntries(storage),'trash').length,1);
});
