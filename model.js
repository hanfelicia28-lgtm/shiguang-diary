export const STORAGE_KEY = 'shiguang.entries.v1';
export const MOODS = { happy: '☀️', calm: '🍃', inspired: '✨', tired: '🌙', sad: '🌧️' };
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function createEntry(type = 'diary') {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), title: '', content: '', type, date: localDate(), mood: '', tags: [], pinned: false, deletedAt: null, createdAt: now, updatedAt: now };
}
function validTimestamp(value) { return typeof value === 'string' && Number.isFinite(Date.parse(value)); }
function validPageOption(value) { return value === undefined || (typeof value === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(value)); }
function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}
export function validateEntries(entries) {
  if (!Array.isArray(entries) || entries.length > 20000) throw new Error('备份格式无效或手记超过 20,000 篇。');
  const ids = new Set();
  return entries.map(e => {
    if (!e || typeof e.id !== 'string' || !e.id || e.id.length > 128 || ids.has(e.id) ||
      typeof e.title !== 'string' || e.title.length > 160 || typeof e.content !== 'string' || e.content.length > 2000000 ||
      !['diary', 'note'].includes(e.type) || !validDate(e.date) || !['', ...Object.keys(MOODS)].includes(e.mood) ||
      !Array.isArray(e.tags) || e.tags.length > 30 || e.tags.some(t => typeof t !== 'string' || t.length > 100) ||
      typeof e.pinned !== 'boolean' || !validTimestamp(e.createdAt) || !validTimestamp(e.updatedAt) ||
      !validPageOption(e.pageLayout) || !validPageOption(e.pageDesign) ||
      !(e.deletedAt === null || validTimestamp(e.deletedAt))) throw new Error('备份包含无效或重复的手记，未导入任何内容。');
    ids.add(e.id);
    const entry = { id:e.id, title:e.title, content:e.content, type:e.type, date:e.date, mood:e.mood, tags:[...e.tags], pinned:e.pinned, deletedAt:e.deletedAt, createdAt:e.createdAt, updatedAt:e.updatedAt };
    if (e.pageLayout !== undefined) entry.pageLayout = e.pageLayout;
    if (e.pageDesign !== undefined) entry.pageDesign = e.pageDesign;
    return entry;
  });
}
export function parseBackup(text) {
  const data = JSON.parse(text);
  if (data?.app !== 'shiguang-diary' || data.version !== 1) throw new Error('请选择拾光日记导出的 v1 JSON 备份。');
  return validateEntries(data.entries);
}
export function makeBackup(entries) {
  return JSON.stringify({ app: 'shiguang-diary', version: 1, exportedAt: new Date().toISOString(), entries }, null, 2);
}
export function mergeEntries(current, incoming) {
  const merged = new Map(current.map(e => [e.id, e]));
  for (const e of incoming) {
    const existing = merged.get(e.id);
    if (!existing || Date.parse(e.updatedAt) > Date.parse(existing.updatedAt)) merged.set(e.id, e);
  }
  return validateEntries([...merged.values()]);
}
export function selectEntries(entries, filter, search = '', sort = 'updated') {
  const query = search.toLocaleLowerCase().trim();
  return entries.filter(e => {
    if (filter === 'trash' ? !e.deletedAt : e.deletedAt) return false;
    if (['diary','note'].includes(filter) && e.type !== filter) return false;
    if (filter === 'pinned' && !e.pinned) return false;
    return !query || `${e.title}\n${e.content}\n${e.tags.join(' ')}`.toLocaleLowerCase().includes(query);
  }).sort((a, b) => Number(b.pinned) - Number(a.pinned) ||
    (sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt) : sort === 'date' ? b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt) : b.updatedAt.localeCompare(a.updatedAt)));
}
export function loadEntries(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  return raw === null ? [] : validateEntries(JSON.parse(raw));
}
export function persistEntries(storage, entries) {
  storage.setItem(STORAGE_KEY, JSON.stringify(validateEntries(entries)));
}
