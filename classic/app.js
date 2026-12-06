import { STORAGE_KEY, MOODS, localDate, createEntry, loadEntries, persistEntries, parseBackup, makeBackup, mergeEntries, selectEntries } from './model.js?v=notebook-pages';
const $ = id => document.getElementById(id);
const names = {all:'全部手记',diary:'日记',note:'随手记',pinned:'已置顶',trash:'回收站'};
let entries = [], selected = null, filter = 'all', saveTimer, toastTimer, storageBroken = false, composing = false;
function toast(message) { $('toast').textContent=message; $('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('toast').hidden=true;},3500); }
function storageError(message) { $('storage-error').textContent=message; $('storage-error').hidden=false; }
try { entries=loadEntries(localStorage); } catch { storageBroken=true; storageError('无法读取原有数据，已停止写入以保护内容。请先在“数据与备份”导出原始数据，再检查浏览器存储设置。'); }
try { document.body.classList.toggle('dark',localStorage.getItem('shiguang.theme')==='dark'); } catch {}
function save() {
  clearTimeout(saveTimer);
  if(storageBroken) { $('save-status').textContent='存储不可用，请导出备份'; return false; }
  try { persistEntries(localStorage,entries); $('save-status').textContent='已保存到此浏览器'; $('storage-error').hidden=true; return true; }
  catch { $('save-status').textContent='保存失败，请立即导出备份'; storageError('保存失败：浏览器空间不足或不允许存储。当前内容仍在页面内，请立即从“数据与备份”下载备份。'); return false; }
}
function current() { return entries.find(e=>e.id===selected); }
function preview() {
  const e=current(); if(!e)return;
  $('word-count').textContent=`${[...e.content.replace(/\s/g,'')].length.toLocaleString()} 字`;
  $('updated-at').textContent=`修改于 ${new Date(e.updatedAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}`;
}
function renderList() {
  for(const key of Object.keys(names)) $('count-'+key).textContent=selectEntries(entries,key).length;
  const visible=selectEntries(entries,filter,$('search').value,$('sort').value);
  $('list-title').textContent=names[filter];$('list-count').textContent=visible.length;
  $('result-label').textContent=$('search').value.trim() ? `找到 ${visible.length} 篇手记` : filter==='trash' ? '误删的文字，还在这里' : '每一页，都是生活';
  const root=$('entries');root.replaceChildren();
  if(!visible.length) {const empty=document.createElement('p');empty.className='list-empty';empty.textContent=$('search').value.trim()?'没有找到匹配的手记。':filter==='trash'?'回收站是空的。':'这里还没有手记，写一篇新的吧。';root.append(empty);}
  for(const e of visible) {
    const card=document.createElement('button');card.className='entry-card'+(e.id===selected?' active':'');card.setAttribute('aria-pressed',String(e.id===selected));
    const top=document.createElement('div');top.className='card-top';
    const date=document.createElement('span');date.textContent=e.date.replaceAll('-','.');
    const mood=document.createElement('span');mood.textContent=(e.pinned?'☆ ':'')+(MOODS[e.mood]||'')+' '+(e.type==='diary'?'日记':'随手记');top.append(date,mood);
    const title=document.createElement('span');title.className='card-title';title.textContent=e.title.trim()||'无标题手记';
    const excerpt=document.createElement('div');excerpt.className='card-excerpt';excerpt.textContent=e.content.slice(0,140)||'还没有写下正文…';
    card.append(top,title,excerpt);
    if(e.tags.length){const tags=document.createElement('div');tags.className='card-tags';tags.textContent=e.tags.map(t=>'# '+t).join('   ');card.append(tags);}
    card.addEventListener('click',()=>openEntry(e.id));root.append(card);
  }
}
function renderEditor() {
  const e=current();$('editor').hidden=!e;$('empty-editor').hidden=!!e;
  if(!e) return;
  const trashed=!!e.deletedAt;
  $('entry-title').value=e.title;$('entry-content').value=e.content;$('entry-type').value=e.type;$('entry-date').value=e.date;$('entry-tags').value=e.tags.join(', ');
  for(const id of ['entry-title','entry-content','entry-type','entry-date','entry-tags']) $(id).disabled=trashed;
  for(const b of $('moods').children){b.setAttribute('aria-pressed',String(b.dataset.mood===e.mood));b.disabled=trashed;}
  $('pin-entry').hidden=trashed;$('delete-entry').hidden=trashed;$('restore-entry').hidden=!trashed;
  $('pin-entry').textContent=e.pinned?'★ 已置顶':'☆ 置顶';$('pin-entry').setAttribute('aria-pressed',String(e.pinned));preview();
}
function openEntry(id) { if(current())save();selected=id;document.body.classList.add('editing');renderList();renderEditor(); }
function newEntry() {
  if(storageBroken){toast('请先导出原始数据并恢复浏览器存储。');return;}
  if(current())save(); const e=createEntry(filter==='note'?'note':'diary');entries.unshift(e);selected=e.id;filter=e.type;
  updateNav();$('search').value='';document.body.classList.add('editing');save();renderList();renderEditor();$('entry-title').focus();
}
function updateNav(){for(const b of document.querySelectorAll('[data-filter]')){b.classList.toggle('active',b.dataset.filter===filter);b.setAttribute('aria-current',b.dataset.filter===filter?'page':'false');}}
function changeEntry() {
  const e=current();if(!e||e.deletedAt||composing)return;
  e.title=$('entry-title').value;e.content=$('entry-content').value;e.type=$('entry-type').value;
  if($('entry-date').value && $('entry-date').validity.valid)e.date=$('entry-date').value;
  e.tags=[...new Set($('entry-tags').value.split(/[,，]/).map(s=>s.trim().slice(0,100)).filter(Boolean))].slice(0,30);
  e.updatedAt=new Date().toISOString();$('save-status').textContent='正在保存…';preview();renderList();clearTimeout(saveTimer);saveTimer=setTimeout(save,350);
}
function download(text,name,type='application/json') { const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000); }
for(const id of ['new-entry','empty-new'])$(id).addEventListener('click',newEntry);
for(const id of ['entry-title','entry-content','entry-tags']) {
  $(id).addEventListener('input',changeEntry);
  $(id).addEventListener('compositionstart',()=>{composing=true;});$(id).addEventListener('compositionend',()=>{composing=false;changeEntry();});
}
for(const id of ['entry-type','entry-date'])$(id).addEventListener('change',changeEntry);
for(const b of document.querySelectorAll('[data-filter]'))b.addEventListener('click',()=>{if(current())save();filter=b.dataset.filter;updateNav();$('search').value='';selected=null;document.body.classList.remove('editing');renderList();renderEditor();});
$('search').addEventListener('input',renderList);$('sort').addEventListener('change',renderList);
for(const b of $('moods').children)b.addEventListener('click',()=>{const e=current();if(!e||e.deletedAt)return;e.mood=e.mood===b.dataset.mood?'':b.dataset.mood;e.updatedAt=new Date().toISOString();save();renderList();for(const m of $('moods').children)m.setAttribute('aria-pressed',String(m.dataset.mood===e.mood));});
$('pin-entry').addEventListener('click',()=>{const e=current();if(!e||e.deletedAt)return;e.pinned=!e.pinned;e.updatedAt=new Date().toISOString();save();renderList();renderEditor();});
$('delete-entry').addEventListener('click',()=>{const e=current();if(!e)return;e.deletedAt=new Date().toISOString();e.updatedAt=e.deletedAt;selected=null;save();renderList();renderEditor();document.body.classList.remove('editing');toast('已移入回收站，可随时恢复。');});
$('restore-entry').addEventListener('click',()=>{const e=current();if(!e)return;e.deletedAt=null;e.updatedAt=new Date().toISOString();selected=null;save();renderList();renderEditor();document.body.classList.remove('editing');toast('手记已恢复，可在全部手记中查看。');});
$('back-list').addEventListener('click',()=>{save();document.body.classList.remove('editing');});
$('export-entry').addEventListener('click',()=>{const e=current();if(!e)return;save();const title=e.title.trim()||'无标题手记';download(`# ${title}\n\n${e.date} · ${e.type==='diary'?'日记':'随手记'} ${MOODS[e.mood]||''}\n\n${e.content}\n\n${e.tags.map(t=>'#'+t).join(' ')}\n`,`${e.date}-${title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,60)}.md`,'text/markdown;charset=utf-8');});
$('backup-open').addEventListener('click',()=>{$('backup-dialog').showModal();});$('backup-close').addEventListener('click',()=>{$('backup-dialog').close();});
$('export-all').addEventListener('click',()=>{
  if(storageBroken){try{download(localStorage.getItem(STORAGE_KEY)||'[]',`Pocket-Planet-raw-${localDate()}.json`);toast('已导出原始数据，可保留用于恢复。');}catch{toast('浏览器不允许访问存储，无法读取原始数据。');}return;}
  save();download(makeBackup(entries),`Pocket-Planet-backup-${localDate()}.json`);toast('备份已下载，请妥善保管。');
});
$('import-file').addEventListener('change',async event=>{
  const file=event.target.files[0];if(!file)return;
  try {
    if(storageBroken)throw new Error('原有数据读取失败，已暂停导入以保护内容。');
    if(file.size>20*1024*1024)throw new Error('备份超过 20 MB，请拆分后导入。');
    const incoming=parseBackup(await file.text()); const merged=mergeEntries(entries,incoming);
    // Write the entire validated merge first: quota failures leave existing data unchanged.
    persistEntries(localStorage,merged);entries=merged;selected=null;$('search').value='';filter='all';updateNav();renderList();renderEditor();document.body.classList.remove('editing');$('backup-dialog').close();$('storage-error').hidden=true;toast(`已合并 ${incoming.length} 篇手记。`);
  }catch(error){toast(`导入失败：${error.message}`);}finally{event.target.value='';}
});
$('theme-toggle').addEventListener('click',()=>{document.body.classList.toggle('dark');syncTheme();try{localStorage.setItem('shiguang.theme',document.body.classList.contains('dark')?'dark':'light');}catch{}});
function syncTheme(){$('theme-toggle').textContent=document.body.classList.contains('dark')?'☀ 浅色模式':'☾ 深色模式';}
$('focus-toggle').addEventListener('click',()=>{if(!current()&&!document.body.classList.contains('focus')){toast('先打开或新建一篇手记，再进入专注模式。');return;}document.body.classList.toggle('focus');$('focus-toggle').setAttribute('aria-pressed',String(document.body.classList.contains('focus')));});
document.addEventListener('keydown',event=>{const editing=['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName);if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){event.preventDefault();save();}if(event.key==='/'&&!editing&&!$('backup-dialog').open){event.preventDefault();$('search').focus();}if(event.key==='Escape'&&document.body.classList.contains('focus')){document.body.classList.remove('focus');$('focus-toggle').setAttribute('aria-pressed','false');}});
window.addEventListener('pagehide',()=>{if(current()){composing=false;changeEntry();save();}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&current()){composing=false;changeEntry();save();}});
window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY){storageBroken=true;storageError('此浏览器的另一个标签页修改了手记，当前页面已停止写入。请先导出当前备份，再刷新页面读取最新内容。');clearTimeout(saveTimer);}});
const now=new Date();$('today').textContent=now.toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'});$('day-number').textContent=String(now.getDate()).padStart(2,'0');$('month-label').textContent=`${now.getFullYear()} / ${String(now.getMonth()+1).padStart(2,'0')}`;
syncTheme();renderList();if(entries.some(e=>!e.deletedAt)){selected=selectEntries(entries,'all')[0].id;}renderEditor();
