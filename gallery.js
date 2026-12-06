import { COLLECTIONS_KEY, loadCollection, saveCollection, collectionBackup, parseCollectionBackup, mergeCollections } from './collections-model.js';
import { favorites } from './favorites-data.js?v=public-bookshelf';
import { loadMovieRecords, renderMovieReview } from './movie-records.js';

import { setupBookshelfTheme } from './bookshelf-theme.js?v=violet-dots';

const $ = id => document.getElementById(id);
const kind = new URLSearchParams(location.search).get('room') === 'film' ? 'film' : 'book';
const managing = document.body.dataset.mode === 'manage';
const authorOrder = new Intl.Collator('zh-CN-u-co-pinyin', { sensitivity: 'base' });
const publishedBooks = favorites.books.map(({ title, author, year, cover, spineColor, reflection }) => ({
  name: title, creator: author ?? '', year: year ?? '', cover: cover ?? '', spineColor, note: reflection ?? '',
}));
const states = kind === 'book' ? { wish: '想读', reading: '在读', done: '读过', favorite: '最爱' } : { wish: '想看', done: '看过', favorite: '最爱' };
let items = [], blocked = false, movieRecords = [];
try { items = loadCollection(localStorage); } catch { blocked = true; }
const selectedItems = () => items.filter(item => item.kind === kind).sort((a, b) => Number(b.state === 'favorite') - Number(a.state === 'favorite') || b.updatedAt.localeCompare(a.updatedAt));
function text(tag, value, className) {
  const element = document.createElement(tag); element.textContent = value;
  if (className) element.className = className;
  return element;
}
function cover(target, item) {
  if (!item.cover) return;
  const image = document.createElement('img'); image.src = item.cover; image.alt = item.name + '封面';
  image.className = 'gallery-cover'; image.loading = 'lazy'; image.referrerPolicy = 'no-referrer';
  image.addEventListener('error', () => image.remove()); target.append(image);
}
function error(message) {
  const target = $(managing ? 'manage-error' : 'gallery-error'); target.hidden = false; target.textContent = message;
}
for (const tab of document.querySelectorAll('[data-tab]')) if (tab.dataset.tab === kind) tab.setAttribute('aria-current', 'page');
if (managing) setupManager(); else setupExhibit();
if (blocked) error('无法读取原有收藏，已暂停写入。请到整理页面下载原始备份后检查。');
window.addEventListener('storage', event => {
  if (event.key !== COLLECTIONS_KEY && event.key !== null) return;
  if (managing) {
    blocked = true; lockForm();
    error('其他标签页已更新收藏。请先复制尚未保存的文字，再刷新继续。');
  } else {
    try { items = loadCollection(localStorage); renderExhibit(); } catch { error('收藏数据无法读取，请到整理页面保留备份后检查。'); }
  }
});
function setupExhibit() {
  $('library').hidden = kind !== 'book'; $('cinema').hidden = kind !== 'film';
  document.body.dataset.room = kind;
  document.title = `Pocket Planet · ${kind === 'book' ? 'books' : '电影世界'}`;
  document.body.style.background = kind === 'book' ? '#a1dcd7' : '#30212f';
  document.querySelector('meta[name="theme-color"]').content = kind === 'book' ? '#a1dcd7' : '#30212f';
  if (kind === 'book') setupBookshelfTheme();
  $('close-story').addEventListener('click', () => $('story').close());
  renderExhibit();
  if (kind === 'film') {
    loadMovieRecords().then(records => {
      movieRecords = records;
      renderExhibit();
    }).catch(() => error('电影记录暂时无法加载，请刷新重试。'));
  }
}
function renderBooks(items) {
  const shelf = $('bookshelf');
  const count = $('book-count');
  count.textContent = `${items.length} 本书`;
  count.hidden = false;
  const label = count.parentElement;
  label.classList.toggle('show-book-count', String(items.length) !== label.dataset.printedCount);
  $('bookshelf-hint').hidden = items.length === 0;
  if (!items.length) {
    shelf.replaceChildren(text('p', '这里还没有展出的书。', 'library-empty'));
    return;
  }

  const ordered = items.map(item => ({
    item,
    author: item.creator.trim().replace(/^\[\s*\p{Script=Han}{1,4}\s*\]\s*/u, ''),
  })).sort((a, b) => Number(!a.author) - Number(!b.author) || authorOrder.compare(a.author, b.author));

  shelf.replaceChildren(...ordered.map(({ item }) => {
    const slot = text('div', '', 'library-slot');
    applyBookBinding(slot, item.spineColor);
    const button = text('button', '', 'library-book');
    button.type = 'button';
    button.setAttribute('aria-label', item.name);
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => openStory(item));

    const volume = text('span', '', 'library-volume');
    volume.setAttribute('aria-hidden', 'true');
    const spine = text('span', '', 'library-spine');
    spine.append(text('span', item.name, 'library-spine-title'));
    const front = text('span', '', 'library-front');
    front.append(text('strong', item.name));
    if (item.creator) front.append(text('small', item.creator));
    cover(front, item);
    volume.append(spine, front);
    button.append(volume);
    slot.append(button);
    return slot;
  }));
}

function renderExhibit() {
  const publishedTitles = new Set(movieRecords.map(movie => movie.name));
  const list = kind === 'film'
    ? [...movieRecords, ...selectedItems().filter(item => !publishedTitles.has(item.name))]
    : selectedItems();
  if (kind === 'book') {
    const publishedTitles = new Set(publishedBooks.map(book => book.name));
    renderBooks([...publishedBooks, ...list.filter(book => !publishedTitles.has(book.name))]);
    return;
  }
  const wall = $('poster-wall');
  if (!wall.dataset.emptyMarkup) wall.dataset.emptyMarkup = wall.innerHTML;
  if (!list.length) {
    wall.replaceChildren(text('p', '还没有展出的电影记录。', 'gallery-empty'));
    wall.classList.remove('has-collection');
    $('film-count').textContent = '0 部电影';
    $('film-credit').textContent = '';
    return;
  }
  wall.replaceChildren(); wall.classList.add('has-collection');
  $('film-count').textContent = `${list.length} 部电影，还想再见。`;
  $('film-credit').textContent = movieRecords.length ? '点开海报，阅读完整观后感。' : '收藏只保存在当前浏览器。';
  list.forEach((item, index) => {
    const wrap = document.createElement('article'); wrap.className = 'poster-wrap';
    const poster = document.createElement('button'); poster.className = `poster p${index % 3 + 1}`;
    poster.setAttribute('aria-label', item.name);
    const art = document.createElement('span'); art.className = 'poster-art'; art.setAttribute('aria-hidden', 'true');
    poster.append(text('small', item.creator || 'A PERSONAL PICTURE HOUSE'), art, text('strong', item.name), text('small', [item.year, states[item.state]].filter(Boolean).join(' / ')));
    cover(poster, item); poster.addEventListener('click', () => openStory(item));
    const caption = document.createElement('div'); caption.className = 'poster-description';
    caption.append(text('b', item.name + ' ↗'), text('p', item.note.slice(0, 100) || '散场之后，还留在心里的故事。'));
    wrap.append(poster, caption); wall.append(wrap);
  });
}
function applyBookBinding(target, color) {
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) {
    target.style.removeProperty('--binding');
    target.style.removeProperty('--binding-ink');
    return;
  }
  const [red, green, blue] = color.slice(1).match(/../g).map(hex => {
    const channel = Number.parseInt(hex, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  target.style.setProperty('--binding', color);
  target.style.setProperty('--binding-ink', luminance > 0.179 ? '#000' : '#fff');
}

function openStory(item, demo = false) {
  const book = kind === 'book';
  $('story-label').textContent = book ? '阅读记录' : 'after the credits.';
  $('story-title').textContent = item.name;
  $('story-meta').textContent = [item.creator, item.year, item.watched && '观看于 ' + item.watched,
    item.score != null && item.score + ' / 10'].filter(Boolean).join(' · ');
  const state = demo ? '陈列样例' : (states[item.state] || '');
  $('story-state').textContent = state;
  $('story-state').hidden = book && !state;
  $('story-text').textContent = item.note || (book ? '这本书还没有附上阅读记录。' : '有些感受，等下一次再遇见时慢慢写。');
  const art = $('story-art');
  art.replaceChildren(text('span', item.name));
  if (book) applyBookBinding(art, item.spineColor);
  cover(art, item);
  const review = $('movie-review');
  review.hidden = book || !item.review;
  review.innerHTML = !book && item.review ? renderMovieReview(item.review) : '';
  const source = $('movie-review-source');
  source.hidden = book || !item.recordPath;
  if (!source.hidden) source.href = './movies/' + encodeURIComponent(item.recordPath);
  $('story').showModal();
}
function lockForm() {
  $('manage-form').setAttribute('aria-disabled', String(blocked));
  for (const field of $('manage-form').querySelectorAll('input,textarea,select,button')) field.disabled = blocked;
  $('new-item').disabled = blocked; $('import-items').disabled = blocked;
}
function setupManager() {
  $('manage-title').textContent = `整理我的${kind === 'book' ? '书籍' : '电影'}`;
  document.title = `Pocket Planet · 整理${kind === 'book' ? '书籍' : '电影'}`;
  $('creator-label').textContent = kind === 'book' ? '作者' : '导演';
  $('back-to-exhibit').href = `./gallery.html?room=${kind}`;
  $('item-state').replaceChildren(...Object.entries(states).map(([value, name]) => { const option = text('option', name); option.value = value; return option; }));
  $('new-item').addEventListener('click', () => editItem());
  $('manage-form').addEventListener('submit', event => {
    event.preventDefault(); if (blocked) return;
    const item = { id: $('item-id').value || crypto.randomUUID(), kind, name: $('item-name').value.trim(), creator: $('item-creator').value.trim(), year: $('item-year').value.trim(), cover: $('item-cover').value.trim(), state: $('item-state').value, note: $('item-note').value, updatedAt: new Date().toISOString() };
    try { items = saveCollection(localStorage, [item, ...items.filter(existing => existing.id !== item.id)]); }
    catch (cause) { error('未保存：' + cause.message); return; }
    $('item-id').value = item.id; $('manage-error').hidden = true;
    $('manage-status').textContent = '已保存在当前浏览器'; renderManager();
  });
  $('backup-items').addEventListener('click', () => {
    let data;
    try { data = blocked ? localStorage.getItem(COLLECTIONS_KEY) || '[]' : collectionBackup(items); }
    catch { error('浏览器无法读取收藏，请保留当前文字后再检查。'); return; }
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `Pocket-Planet-collections${blocked ? '-raw' : ''}-${new Date().toISOString().slice(0, 10)}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });
  $('import-items').addEventListener('change', async event => {
    const file = event.target.files[0]; if (!file || blocked) return;
    if ($('manage-form').dataset.dirty === 'true') { error('请先保存正在编辑的收藏，再导入备份。'); event.target.value = ''; return; }
    if (file.size > 40 * 1024 * 1024) { error('备份超过 40 MB，请检查文件。'); event.target.value = ''; return; }
    try {
      const incoming = parseCollectionBackup(await file.text()); if (blocked) return;
      items = saveCollection(localStorage, mergeCollections(items, incoming));
      $('manage-error').hidden = true; $('manage-status').textContent = '已合并收藏备份，原有收藏保留'; renderManager();
    } catch (cause) { error('未导入：' + cause.message); }
    event.target.value = '';
  });
  $('manage-form').addEventListener('input', () => { $('manage-form').dataset.dirty = 'true'; $('manage-status').textContent = '尚未保存'; });
  $('manage-form').addEventListener('change', () => { $('manage-form').dataset.dirty = 'true'; });
  $('manage-form').addEventListener('submit', () => { if ($('manage-status').textContent === '已保存在当前浏览器') $('manage-form').dataset.dirty = 'false'; });
  window.addEventListener('beforeunload', event => { if ($('manage-form').dataset.dirty === 'true') { event.preventDefault(); event.returnValue = ''; } });
  editItem(); renderManager(); lockForm();
}
function renderManager() {
  const list = $('manage-list'); list.replaceChildren();
  const entries = selectedItems();
  if (!entries.length) list.append(text('p', '这里还没有收藏。收进第一份喜欢，再回到展览看看。', 'manage-empty'));
  for (const item of entries) {
    const button = document.createElement('button'); button.className = 'manage-item';
    button.setAttribute('aria-pressed', String(item.id === $('item-id').value));
    button.append(text('b', item.name), text('small', [item.creator, states[item.state]].filter(Boolean).join(' · ')));
    button.addEventListener('click', () => editItem(item)); list.append(button);
  }
}
function editItem(item) {
  if ($('manage-form').dataset.dirty === 'true') { error('请先保存当前填写的文字，再切换收藏。'); return; }
  $('manage-form').reset(); $('manage-form').dataset.dirty = 'false';
  for (const key of ['id', 'name', 'creator', 'year', 'cover', 'note']) $('item-' + key).value = item?.[key] || '';
  $('item-state').value = item?.state || 'wish';
  $('manage-status').textContent = item ? '已保存在当前浏览器' : '填写后点“收好”保存';
  renderManager();
}
