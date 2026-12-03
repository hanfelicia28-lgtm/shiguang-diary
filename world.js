import {STORAGE_KEY,createEntry,loadEntries,persistEntries,makeBackup,localDate,selectEntries} from './model.js';
const $=id=>document.getElementById(id);
let entries=[], selected=null, timer, messageTimer, readOnly=false;
try{entries=loadEntries(localStorage);}
catch{readOnly=true;message('无法读取原有手记，已暂停写入。请从“手记与备份”保留原始数据后检查存储。');}
let discoveries=new Set();try{discoveries=new Set(JSON.parse(localStorage.getItem('shiguang.world.secrets')||'[]').filter(x=>['moon','flower','cat'].includes(x)));}catch{}
function message(text){$('message').textContent=text;$('message').hidden=false;clearTimeout(messageTimer);messageTimer=setTimeout(()=>{$('message').hidden=true;},4500);}
function current(){return entries.find(e=>e.id===selected);}
function persist(){clearTimeout(timer);if(readOnly){$('save-status').textContent='已暂停写入，请先导出备份';return false;}try{persistEntries(localStorage,entries);$('save-status').textContent='已存到当前浏览器';$('writing-error').hidden=true;return true;}catch{$('save-status').textContent='未保存成功';$('writing-error').hidden=false;$('writing-error').textContent='浏览器存储不可用或空间不足。请导出这一页或整份备份，保留当前文字。';return false;}}
function update(){const e=current();if(!e)return;e.title=$('note-title').value;e.content=$('note-body').value;if($('note-date').value&&$('note-date').validity.valid)e.date=$('note-date').value;e.updatedAt=new Date().toISOString();$('word-count').textContent=[...e.content.replace(/\s/g,'')].length+' 字';$('save-status').textContent='正在保存…';clearTimeout(timer);timer=setTimeout(()=>{persist();renderIndex();renderWorld();},350);}
function renderIndex(){const list=$('notes-list');list.replaceChildren();const found=selectEntries(entries,'all',$('search-notes').value);for(const e of found){const button=document.createElement('button');button.className='note-row'+(e.id===selected?' active':'');button.setAttribute('aria-pressed',String(e.id===selected));const date=document.createElement('small');date.textContent=e.date;const title=document.createElement('b');title.textContent=e.title.trim()||'还没起名字的一天';button.append(date,title);button.addEventListener('click',()=>{if(current()){update();persist();}selected=e.id;renderEditor();renderIndex();});list.append(button);}if(!found.length){const empty=document.createElement('p');empty.className='no-results';empty.textContent='这里没有找到，换个词试试。';list.append(empty);}}
function renderEditor(){const e=current();if(!e)return;$('note-title').value=e.title;$('note-body').value=e.content;$('note-date').value=e.date;$('word-count').textContent=[...e.content.replace(/\s/g,'')].length+' 字';$('note-title').disabled=readOnly;$('note-body').disabled=readOnly;$('note-date').disabled=readOnly;}
function open(id){selected=id;$('search-notes').value='';renderEditor();renderIndex();if(!$('writing').open)$('writing').showModal();}
function fresh(type='diary',title='',content=''){if(readOnly){message('当前存储不可用，请先保留备份。');return;}if(current()&&$('writing').open){update();persist();}const e=createEntry(type);e.title=title;e.content=content;entries.unshift(e);open(e.id);persist();renderWorld();$('note-title').focus();}
function renderWorld(){$('entry-count').textContent=entries.filter(e=>!e.deletedAt).length;const wall=$('memory-wall');wall.replaceChildren();if(!entries.some(e=>!e.deletedAt)){const invitation=document.createElement('button');invitation.className='memory-card empty-memory';const title=document.createElement('h3');title.textContent='第一张纸，留给今天';const body=document.createElement('p');body.textContent='还没有手记。写点什么，让这个小宇宙慢慢长大。';invitation.append(title,body);invitation.addEventListener('click',()=>fresh());wall.append(invitation);}for(const e of selectEntries(entries,'all').slice(0,6)){const card=document.createElement('button');card.className='memory-card';const date=document.createElement('span');date.className='date';date.textContent=e.date.replaceAll('-',' / ');const title=document.createElement('h3');title.textContent=e.title.trim()||'还没起名字的一天';const body=document.createElement('p');body.textContent=e.content.slice(0,120)||'一页空白，等你写下。';const arrow=document.createElement('span');arrow.className='arrow';arrow.textContent='↗';card.append(date,title,body,arrow);card.addEventListener('click',()=>open(e.id));wall.append(card);}$('discovery-count').textContent=`小秘密 ${discoveries.size} / 3 · 到处点点看`;}
for(const b of document.querySelectorAll('[data-open]'))b.addEventListener('click',()=>{switch(b.dataset.open){case'new':fresh();break;case'album':$('album').showModal();break;case'letter':{const e=entries.find(e=>e.type==='note'&&!e.deletedAt);if(e)open(e.id);else fresh('note','写给未来的自己');break;}case'sample':case'archive':{const all=selectEntries(entries,'all');if(all.length)open(all[0].id);else fresh();break;}}});
const secrets={moon:'月亮说：今天只完成一件小事，也很好。',flower:'这朵花不需要变得有用，它只负责开着。',cat:'纸片猫帮你保管了，那些不必解释的心事。'};
for(const b of document.querySelectorAll('[data-secret]'))b.addEventListener('click',()=>{const id=b.dataset.secret;discoveries.add(id);try{localStorage.setItem('shiguang.world.secrets',JSON.stringify([...discoveries]));}catch{}message(secrets[id]);renderWorld();});
$('new-page').addEventListener('click',()=>fresh());$('search-notes').addEventListener('input',renderIndex);
for(const id of ['note-title','note-body'])$(id).addEventListener('input',event=>{if(!event.isComposing)update();});
for(const id of ['note-title','note-body'])$(id).addEventListener('compositionend',update);
$('note-date').addEventListener('change',update);
function closeWriting(){if(current()){update();if(!persist())return;}$('writing').close();selected=null;renderWorld();}
$('close-writing').addEventListener('click',closeWriting);$('writing').addEventListener('cancel',event=>{event.preventDefault();closeWriting();});$('close-album').addEventListener('click',()=>{$('album').close();});
function download(text,name,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
$('export-note').addEventListener('click',()=>{if(!$('writing').open||!current())return;update();persist();const e=current();download(`# ${e.title||'无标题'}\n\n${e.date}\n\n${e.content}`,`Pocket-Planet-${e.date}.md`,'text/markdown;charset=utf-8');});
$('backup').addEventListener('click',()=>{if($('writing').open&&current()){update();persist();}download(makeBackup(entries),`Pocket-Planet-backup-${localDate()}.json`,'application/json');message('备份已下载。这个小宇宙也值得被好好保管。');});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&$('writing').open&&current()){update();persist();}});window.addEventListener('pagehide',()=>{if($('writing').open&&current()){update();persist();}});
window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY){readOnly=true;clearTimeout(timer);$('save-status').textContent='其他标签页已更新，请先导出当前页再刷新';message('另一个标签页更新了手记，当前页面已暂停写入，请先导出备份。');}});
const appearanceKey='shiguang.world.appearance';
let appearance={paper:'butter',font:'round'};
try{const saved=JSON.parse(localStorage.getItem(appearanceKey)||'{}');if(['butter','rose','lilac'].includes(saved.paper))appearance.paper=saved.paper;if(['round','hand'].includes(saved.font))appearance.font=saved.font;}catch{}
function applyAppearance(){
  $('writing').dataset.paper=appearance.paper;
  $('writing').dataset.font=appearance.font;
  $('page-font').value=appearance.font;
  for(const button of document.querySelectorAll('[data-paper]'))button.setAttribute('aria-pressed',String(button.dataset.paper===appearance.paper));
}
function saveAppearance(){applyAppearance();try{localStorage.setItem(appearanceKey,JSON.stringify(appearance));}catch{message('这次的纸张和字体已换好，浏览器暂时无法记住偏好。');}}
for(const button of document.querySelectorAll('[data-paper]'))button.addEventListener('click',()=>{appearance.paper=button.dataset.paper;saveAppearance();});
$('page-font').addEventListener('change',()=>{appearance.font=$('page-font').value;saveAppearance();});
const pageTemplates={
  ordinary:{type:'diary',title:'平凡的一天',content:'今天的天气与心情：\n\n发生了一件小事：\n\n想留给明天的自己：\n'},
  joy:{type:'diary',title:'收集一点开心',content:'01 / 一个让我笑了的瞬间\n\n02 / 一件小小的幸运\n\n03 / 今天想谢谢的人或事\n'},
  letter:{type:'note',title:'写给未来的自己',content:'亲爱的未来的我：\n\n现在的我，正在……\n\n希望那时的你……\n\n有一句话，想一直记得：\n'}
};
for(const button of document.querySelectorAll('[data-template]'))button.addEventListener('click',()=>{const template=pageTemplates[button.dataset.template];fresh(template.type,template.title,template.content);$('template-menu').open=false;});
$('writing').addEventListener('close',()=>{$('template-menu').open=false;});
document.addEventListener('click',event=>{if(!$('template-menu').contains(event.target))$('template-menu').open=false;});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&$('template-menu').open){event.preventDefault();event.stopPropagation();$('template-menu').open=false;}},true);
applyAppearance();
renderWorld();
