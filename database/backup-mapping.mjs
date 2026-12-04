import { parseBackup } from '../model.js';
import { parseCollectionBackup } from '../collections-model.js';
import { createHash } from 'node:crypto';

// Pure conversion: no browser storage access, upload, or credentials.
export function mapBackups({ userId, diaryText, collectionText }) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) throw new Error('请填写 Supabase Auth 的用户 UUID。');
  const entries = diaryText === undefined ? [] : parseBackup(diaryText);
  const items = collectionText === undefined ? [] : parseCollectionBackup(collectionText);
  const diary = entries.map(entry => ({ user_id: userId, id: entry.id, entry_type: entry.type, title: entry.title,
    content: entry.content, entry_date: entry.date, mood: entry.mood, tags: entry.tags, pinned: entry.pinned,
    deleted_at: entry.deletedAt, created_at: entry.createdAt, updated_at: entry.updatedAt }));
  const collections = items.map(item => ({ user_id: userId, id: item.id, kind: item.kind, name: item.name,
    creator: item.creator, release_year: item.year, cover_url: item.cover, state: item.state, note: item.note,
    created_at: item.updatedAt, updated_at: item.updatedAt }));
  const reviews = items.filter(item => item.note.trim()).map(item => ({ user_id: userId,
    id: 'legacy-note:' + createHash('sha256').update(item.id).digest('hex'), collection_item_id: item.id, title: '', body: item.note,
    rating: null, experienced_on: null, contains_spoilers: false, deleted_at: null,
    created_at: item.updatedAt, updated_at: item.updatedAt }));
  return { format: 'pocket-planet-database-import', version: 1,
    tables: { planet_diary_entries: diary, planet_collection_items: collections, planet_reviews: reviews,
      planet_showcase_entries: [] },
    notes: ['仅转换，未上传。导入顺序：收藏、日记、评论。', '旧收藏没有 createdAt，以 updatedAt 填充。',
      '旧短评在收藏 note 中保留，并生成独立评论；导入时同 ID 应先核对时间或仅插入缺少的记录。', '展览快照为空，不会自动公开。'] };
}
