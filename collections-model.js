export const COLLECTIONS_KEY = 'pocket-planet.collections.v1';
export function validateCollection(items) {
  if (!Array.isArray(items) || items.length > 5000) throw new Error('收藏格式有误，请保留原始备份后检查。');
  const ids = new Set();
  return items.map(item => {
    if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 128 || ids.has(item.id) ||
      !['film', 'book'].includes(item.kind) || !['wish', 'reading', 'done', 'favorite'].includes(item.state) ||
      (item.kind === 'film' && item.state === 'reading') ||
      typeof item.name !== 'string' || !item.name.trim() || item.name.length > 160 ||
      typeof item.creator !== 'string' || item.creator.length > 160 ||
      typeof item.year !== 'string' || (item.year !== '' && !/^\d{4}$/.test(item.year)) ||
      typeof item.cover !== 'string' || item.cover.length > 2048 ||
      typeof item.note !== 'string' || item.note.length > 4000 ||
      typeof item.updatedAt !== 'string' || !Number.isFinite(Date.parse(item.updatedAt))) {
      throw new Error('收藏包含无效或重复的条目，未保存任何更改。');
    }
    if (item.cover) {
      let cover;
      try { cover = new URL(item.cover); } catch { throw new Error('请填写完整的 https 图片链接。'); }
      if (cover.protocol !== 'https:' || cover.username || cover.password) throw new Error('封面请使用不含登录信息的 https 图片链接。');
    }
    ids.add(item.id);
    return { id: item.id, kind: item.kind, name: item.name.trim(), creator: item.creator, year: item.year,
      cover: item.cover, state: item.state, note: item.note, updatedAt: item.updatedAt };
  });
}
export function loadCollection(storage) {
  const raw = storage.getItem(COLLECTIONS_KEY);
  return raw === null ? [] : validateCollection(JSON.parse(raw));
}
export function saveCollection(storage, items) {
  const validated = validateCollection(items);
  storage.setItem(COLLECTIONS_KEY, JSON.stringify(validated));
  return validated;
}
export function collectionBackup(items) {
  return JSON.stringify({ app: 'pocket-planet-collections', version: 1, exportedAt: new Date().toISOString(), items: validateCollection(items) }, null, 2);
}
export function parseCollectionBackup(text) {
  const data = JSON.parse(text);
  if (data?.app !== 'pocket-planet-collections' || data.version !== 1) throw new Error('请选择 Pocket Planet 导出的收藏备份。');
  return validateCollection(data.items);
}
export function mergeCollections(current, incoming) {
  const merged = new Map(validateCollection(current).map(item => [item.id, item]));
  for (const item of validateCollection(incoming)) {
    const existing = merged.get(item.id);
    if (!existing || Date.parse(item.updatedAt) > Date.parse(existing.updatedAt)) merged.set(item.id, item);
  }
  return validateCollection([...merged.values()]);
}
