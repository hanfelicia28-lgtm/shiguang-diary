import { COLLECTIONS_KEY, loadCollection, saveCollection, collectionBackup } from './collections-model.js';
const $ = id => document.getElementById(id);
const rooms = {
  film: { title: '私人放映室', wordmark: 'Little Cinema', eyebrow: 'A PERSONAL PICTURE HOUSE',
    description: '一些散场以后，还想留在心里的故事。', empty: '第一张电影票，留给你的心头好。',
    creator: '导演', decoration: '✷', states: { wish: '想看', done: '看过', favorite: '最爱' } },
  book: { title: '夜晚的小书房', wordmark: 'Bedside Library', eyebrow: 'ONE MORE CHAPTER, PLEASE',
    description: '读过的、想读的，还有舍不得合上的。', empty: '第一格书架，等一本你喜欢的书。',
    creator: '作者', decoration: '♡', states: { wish: '想读', reading: '在读', done: '读过', favorite: '最爱' } }
};
let kind = 'film', items = [], blocked = false, viewing = null;
try { items = loadCollection(localStorage); } catch {
  blocked = true;
  $('collection-error').hidden = false;
  $('collection-error').textContent = '无法读取原有收藏，已暂停写入。可点“备份收藏”保留原始数据。';
}
function openRoom(nextKind) {
  kind = nextKind;
  const room = rooms[kind];
  $('collection-dialog').dataset.kind = kind;
  $('collection-title').textContent = room.title;
  $('collection-wordmark').textContent = room.wordmark;
  $('collection-eyebrow').textContent = room.eyebrow;
  $('collection-description').textContent = room.description;
  $('collection-decoration').textContent = room.decoration;
  $('collection-management').open = false;
  render();
  $('collection-dialog').showModal();
  document.querySelector('.collection-room').scrollTo({top:0,behavior:'instant'});
}
function render() {
  const list = items.filter(item => item.kind === kind).sort((a, b) =>
    Number(b.state === 'favorite') - Number(a.state === 'favorite') || b.updatedAt.localeCompare(a.updatedAt));
  $('collection-count').textContent = list.length ? `收好了 ${list.length} ${kind === 'film' ? '部电影' : '本书'}` : '你的展览，从这里开始';
  $('add-collection').disabled = blocked;
  renderScene(list);
  const wall = $('collection-wall'); wall.replaceChildren();
  if (!list.length) {
    const empty = document.createElement('div'); empty.className = 'scene-empty-shelf';
    for (let i=0;i<3;i++) {
      const placeholder=document.createElement('div');placeholder.className='scene-empty-frame';
      const symbol=document.createElement('span');symbol.textContent=kind==='film'?['☾','✷','♡'][i]:['a','b','c'][i];symbol.setAttribute('aria-hidden','true');
      const caption=document.createElement('small');caption.textContent=kind==='film'?'A STORY WILL LIVE HERE':'A PLACE FOR A BOOK';
      placeholder.append(symbol,caption);empty.append(placeholder);
    }
    const note=document.createElement('p');note.textContent=kind==='film'?'海报墙留好了，等你的第一部电影。':'书架留好了，等你带一本书来。';
    empty.append(note);wall.append(empty);
  }
  for (const item of list) {
    const card = document.createElement('button'); card.className = 'collection-card';
    const art = document.createElement('span'); art.className = 'collection-art';
    const letter = document.createElement('span'); letter.className = 'cover-letter';
    letter.textContent = item.name; art.append(letter);
    if (item.cover) {
      const img = document.createElement('img'); img.src = item.cover; img.alt = item.name + '封面';
      img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => img.remove()); art.append(img);
    }
    const state = document.createElement('small'); state.className = 'collection-state'; state.textContent = rooms[kind].states[item.state];
    const name = document.createElement('b'); name.textContent = item.name;
    const meta = document.createElement('span'); meta.className = 'collection-meta'; meta.textContent = [item.creator, item.year].filter(Boolean).join(' · ');
    const note = document.createElement('span'); note.className = 'collection-card-note'; note.textContent = item.note || '留一点感受，给以后再看的自己。';
    const action = document.createElement('span'); action.className = 'collection-edit'; action.textContent = '翻开这段故事 ↗';
    card.append(art, state, name, meta, note, action); card.addEventListener('click', () => openView(item)); wall.append(card);
  }
}
function openEditor(item) {
  if (blocked) return;
  $('collection-form').reset(); $('collection-form-error').hidden = true;
  $('collection-editor-title').textContent = item ? '这一份喜欢' : kind === 'film' ? '收进一部电影' : '收进一本书';
  $('collection-id').value = item?.id || '';
  $('collection-name').value = item?.name || '';
  $('collection-creator-label').firstChild.textContent = rooms[kind].creator;
  $('collection-creator').value = item?.creator || '';
  $('collection-year').value = item?.year || '';
  $('collection-cover').value = item?.cover || '';
  $('collection-note').value = item?.note || '';
  $('collection-state').replaceChildren(...Object.entries(rooms[kind].states).map(([value, text]) => {
    const option = document.createElement('option'); option.value = value; option.textContent = text; return option;
  }));
  $('collection-state').value = item?.state || 'wish';
  $('collection-editor').showModal(); $('collection-name').focus();
}
$('collection-form').addEventListener('submit', event => {
  event.preventDefault();
  if (blocked) { $('collection-form-error').textContent = '收藏在其他标签页中发生变化，请先复制当前文字，再刷新。'; $('collection-form-error').hidden = false; return; }
  const item = { id: $('collection-id').value || crypto.randomUUID(), kind,
    name: $('collection-name').value.trim(), creator: $('collection-creator').value.trim(), year: $('collection-year').value.trim(),
    cover: $('collection-cover').value.trim(), state: $('collection-state').value, note: $('collection-note').value, updatedAt: new Date().toISOString() };
  const next = [item, ...items.filter(old => old.id !== item.id)];
  try { items = saveCollection(localStorage, next); } catch (error) {
    $('collection-form-error').hidden = false;
    $('collection-form-error').textContent = error.name === 'QuotaExceededError' ? '浏览器空间不足，请先备份收藏。当前填写的内容已留在纸页上。' : '未保存：' + error.message;
    return;
  }
  render(); $('collection-editor').close();
  if ($('collection-view').open) openView(item);
});
for (const button of document.querySelectorAll('[data-collection]')) button.addEventListener('click', () => openRoom(button.dataset.collection));
$('add-collection').addEventListener('click', () => openEditor());
$('close-collection').addEventListener('click', () => $('collection-dialog').close());
for (const id of ['close-collection-editor', 'cancel-collection-editor']) $(id).addEventListener('click', () => $('collection-editor').close());
$('collection-backup').addEventListener('click', () => {
  let data;
  try { data = blocked ? localStorage.getItem(COLLECTIONS_KEY) || '[]' : collectionBackup(items); } catch {
    $('collection-error').hidden = false; $('collection-error').textContent = '浏览器暂时不允许读取收藏，无法下载备份。'; return;
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const link = document.createElement('a'); link.href = url;
  link.download = `Pocket-Planet-collections${blocked ? '-raw' : ''}-${new Date().toISOString().slice(0, 10)}.json`;
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
});
window.addEventListener('storage', event => {
  if (event.key !== COLLECTIONS_KEY && event.key !== null) return;
  blocked = true; $('add-collection').disabled = true;
  $('collection-error').hidden = false;
  $('collection-error').textContent = '其他标签页已更新收藏，请先保留当前填写的文字，再刷新继续。';
});

function renderScene(list) {
  const film=kind==='film';
  $('feature-label').textContent=film?'TONIGHT AT POCKET CINEMA':'A QUIET CORNER OF THE UNIVERSE';
  $('feature-script').textContent=film?'a little escape.':'one more chapter.';
  $('feature-note').textContent=film?'灯暗下来，故事就开始了。':'夜已经深了，再读一页吧。';
  $('exhibition-label').textContent=film?'THE POSTER WALL':'ON THE LITTLE SHELF';
  $('exhibition-heading').textContent=film?'留在心里的电影':'舍不得合上的故事';
  $('scene-footnote').textContent=film?'THE END IS JUST ANOTHER BEGINNING.':'SOME STORIES STAY LONG AFTER THE LAST PAGE.';
  $('browse-collection').textContent=film?'去海报墙看看 ↓':'去书架上找找 ↓';
  const art=$('feature-art');art.replaceChildren();
  if(list.length) {
    const button=document.createElement('button');button.className='featured-story';button.setAttribute('aria-label','翻开'+list[0].name);
    const label=document.createElement('span');label.textContent=list[0].name;button.append(label);
    if(list[0].cover){const img=document.createElement('img');img.src=list[0].cover;img.alt='';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.remove());button.prepend(img);}
    button.addEventListener('click',()=>openView(list[0]));art.append(button);art.removeAttribute('aria-hidden');
  } else {
    art.setAttribute('aria-hidden','true');
    const shape=document.createElement('span');shape.className='feature-shape';shape.textContent=film?'☾':'Aa';art.append(shape);
    const star=document.createElement('i');star.textContent='✷';art.append(star);
  }
}
function openView(item) {
  viewing=item;
  $('collection-view-wordmark').textContent=kind==='film'?'after the credits.':'between the pages.';
  $('collection-view-name').textContent=item.name;
  $('collection-view-meta').textContent=[item.creator,item.year].filter(Boolean).join(' · ');
  $('collection-view-state').textContent=rooms[kind].states[item.state];
  $('collection-view-note').textContent=item.note||'这里留着一页空白，等某一天，有话想说。';
  const cover=$('collection-view-cover');cover.replaceChildren();
  const title=document.createElement('span');title.textContent=item.name;cover.append(title);
  if(item.cover){const img=document.createElement('img');img.src=item.cover;img.alt=item.name+'封面';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.remove());cover.append(img);}
  $('edit-collection-item').hidden=!$('collection-management').open||blocked;
  if(!$('collection-view').open)$('collection-view').showModal();
}
$('collection-management').addEventListener('toggle',()=>{
  $('collection-dialog').classList.toggle('is-managing',$('collection-management').open);
  $('edit-collection-item').hidden=!$('collection-management').open||blocked;
});
$('edit-collection-item').addEventListener('click',()=>{if(viewing)openEditor(viewing);});
$('close-collection-view').addEventListener('click',()=>$('collection-view').close());
$('browse-collection').addEventListener('click',event=>{event.preventDefault();$('collection-wall').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});});
$('collection-dialog').addEventListener('close',()=>{$('collection-management').open=false;});
