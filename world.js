import {STORAGE_KEY,createEntry,loadEntries,persistEntries,makeBackup,localDate,selectEntries} from './model.js?v=page-combinations-20261204';
import {pageDesigns,pageLayouts,selectableLayouts,readPageFields,writePageFields} from './page-templates.js?v=page-combinations-20261204';
const $=id=>document.getElementById(id);
let entries=[], selected=null, timer, messageTimer, readOnly=false;
try{entries=loadEntries(localStorage);}
catch{readOnly=true;message('无法读取原有手记，已暂停写入。请从“手记与备份”保留原始数据后检查存储。');}
let discoveries=new Set();try{discoveries=new Set(JSON.parse(localStorage.getItem('shiguang.world.secrets')||'[]').filter(x=>['moon','flower','cat'].includes(x)));}catch{}
function message(text){$('message').textContent=text;$('message').hidden=false;clearTimeout(messageTimer);messageTimer=setTimeout(()=>{$('message').hidden=true;},4500);}
function current(){return entries.find(e=>e.id===selected);}
function entryTitle(e){return e.title.trim()||pageLayouts.get(e.pageLayout)?.title||'无标题手记';}
function persist(){clearTimeout(timer);if(readOnly){$('save-status').textContent='已暂停写入，请先导出备份';return false;}try{persistEntries(localStorage,entries);$('save-status').textContent='已存到当前浏览器';$('writing-error').hidden=true;return true;}catch{$('save-status').textContent='未保存成功';$('writing-error').hidden=false;$('writing-error').textContent='浏览器存储不可用或空间不足。请导出这一页或整份备份，保留当前文字。';return false;}}
function refreshWordCount(text){$('word-count').textContent=[...text.replace(/\s/g,'')].length+' 字';}
function update(){
  const e=current();
  if(!e)return;
  const title=$('note-title').value;
  const body=$('note-body');
  let content=body.value;
  if(!body.hidden){
    refreshWordCount(content);
  }else{
    const values=Array.from($('template-leaf').querySelectorAll('textarea'),field=>field.value);
    content=writePageFields(pageLayouts.get(e.pageLayout),values);
    refreshWordCount(values.join(''));
  }
  const dateInput=$('note-date');
  const date=dateInput.value&&dateInput.validity.valid?dateInput.value:e.date;
  if(e.title===title&&e.content===content&&e.date===date)return;
  e.title=title;
  e.content=content;
  e.date=date;
  e.updatedAt=new Date().toISOString();
  $('save-status').textContent='正在保存…';
  clearTimeout(timer);
  timer=setTimeout(()=>{persist();renderIndex();renderWorld();},350);
}
function renderIndex(){
  const list=$('notes-list');
  const query=$('search-notes').value;
  const found=selectEntries(entries,'all',query);
  list.replaceChildren();
  for(const e of found){
    const button=document.createElement('button');
    button.className='note-row'+(e.id===selected?' active':'');
    button.setAttribute('aria-pressed',String(e.id===selected));
    const date=document.createElement('small');
    date.textContent=e.date;
    const title=document.createElement('b');
    title.textContent=entryTitle(e);
    button.append(date,title);
    button.addEventListener('click',()=>{
      if(current()){update();persist();}
      selected=e.id;
      renderEditor();
      renderIndex();
    });
    list.append(button);
  }
  if(!found.length&&query.trim()){
    const empty=document.createElement('p');
    empty.className='no-results';
    empty.textContent='这里没有找到，换个词试试。';
    list.append(empty);
  }
}
function stylePage(leaf,layoutId,layout,design){
  leaf.dataset.layout=layoutId||'';
  leaf.dataset.design=design;
  leaf.dataset.ruling=layout.ruling||'';
}
function renderEditor(){
  const e=current();
  $('note-controls').hidden=!e;
  $('notebook-entry').hidden=!e;
  $('notebook-empty').hidden=Boolean(e);
  if(!e)return;
  const title=$('note-title');
  title.value=e.title;
  title.disabled=readOnly;
  $('note-date').value=e.date;
  $('note-date').disabled=readOnly;
  $('delete-note').disabled=readOnly;
  const layout=pageLayouts.get(e.pageLayout);
  const values=layout?.fields&&readPageFields(layout,e.content);
  const design=pageDesigns.has(e.pageDesign)?e.pageDesign:layout?.design;
  const body=$('note-body');
  const leaf=$('template-leaf');
  if(leaf.contains(title))leaf.before(title,body);
  body.hidden=Boolean(values);
  body.disabled=readOnly;
  body.value=values?'':e.content;
  leaf.hidden=!design;
  leaf.replaceChildren();
  refreshWordCount(values?values.join(''):e.content);
  if(leaf.hidden)return;

  stylePage(leaf,e.pageLayout,layout||{},design);
  leaf.setAttribute('aria-label',layout?.title||'手记内页');
  const heading=document.createElement('div');
  heading.className='template-heading';
  heading.append(title);
  if(!values){
    leaf.append(heading,body);
    return;
  }
  const fields=document.createElement('div');
  fields.className='template-fields';
  layout.fields.forEach(([label,prompt,rows],index)=>{
    const group=document.createElement('label');
    const caption=document.createElement('span');
    caption.textContent=label;
    const field=document.createElement('textarea');
    field.rows=rows;
    field.placeholder=prompt;
    field.value=values[index];
    field.disabled=readOnly;
    field.spellcheck=false;
    group.append(caption,field);
    fields.append(group);
  });
  leaf.append(heading,fields);
}
function open(id){selected=id;$('search-notes').value='';renderEditor();renderIndex();if(!$('writing').open)$('writing').showModal();}
function openNotebook(){
  const [entry]=selectEntries(entries,'all');
  open(entry?.id??null);
}
function fresh(type='diary',title='',content='',pageLayout,pageDesign){
  if(readOnly){message('当前存储不可用，请先保留备份。');return;}
  if(current()&&$('writing').open){update();persist();}
  const e=createEntry(type);
  e.title=title;
  e.content=content;
  if(pageLayout)e.pageLayout=pageLayout;
  if(pageDesign)e.pageDesign=pageDesign;
  entries.unshift(e);
  open(e.id);
  persist();
  renderWorld();
  $('note-title').focus();
}
function memoryExcerpt(entry){
  const layout=pageLayouts.get(entry.pageLayout);
  const values=layout?.fields&&readPageFields(layout,entry.content);
  return (values?values.filter(value=>value.trim()).join('\n'):entry.content).slice(0,120);
}
function renderWorld(){$('entry-count').textContent=entries.filter(e=>!e.deletedAt).length;const wall=$('memory-wall');wall.replaceChildren();if(!entries.some(e=>!e.deletedAt)){const invitation=document.createElement('button');invitation.className='memory-card empty-memory';const title=document.createElement('h3');title.textContent='第一张纸，留给今天';const body=document.createElement('p');body.textContent='还没有手记。写点什么，让这个小宇宙慢慢长大。';invitation.append(title,body);invitation.addEventListener('click',openNotebook);wall.append(invitation);}for(const e of selectEntries(entries,'all').slice(0,6)){const card=document.createElement('button');card.className='memory-card';const date=document.createElement('span');date.className='date';date.textContent=e.date.replaceAll('-',' / ');const title=document.createElement('h3');title.textContent=entryTitle(e);const body=document.createElement('p');body.textContent=memoryExcerpt(e)||'一页空白，等你写下。';const arrow=document.createElement('span');arrow.className='arrow';arrow.textContent='↗';card.append(date,title,body,arrow);card.addEventListener('click',()=>open(e.id));wall.append(card);}$('discovery-count').textContent=`小秘密 ${discoveries.size} / 3 · 到处点点看`;}
for(const b of document.querySelectorAll('[data-open]'))b.addEventListener('click',()=>{
  switch(b.dataset.open){
    case'notebook':case'archive':openNotebook();break;
    case'album':$('album').showModal();break;
  }
});
const secrets={moon:'给今天贴一颗星。只完成一件小事，也很好。',flower:'有些页只夹一朵小花，就够了。',cat:'这枚邮票寄给未来的你，盖章日期是今天。'};
for(const b of document.querySelectorAll('[data-secret]'))b.addEventListener('click',()=>{const id=b.dataset.secret;discoveries.add(id);try{localStorage.setItem('shiguang.world.secrets',JSON.stringify([...discoveries]));}catch{}message(secrets[id]);renderWorld();});
$('new-page').addEventListener('click',()=>fresh());$('search-notes').addEventListener('input',renderIndex);
const writingFields='#note-title, #note-body, .template-fields textarea';
for(const eventName of ['input','compositionend']){
  $('writing').addEventListener(eventName,event=>{
    if(!event.isComposing&&event.target.matches(writingFields))update();
  });
}
$('note-date').addEventListener('change',update);
const deleteNoteDialog=$('delete-note-confirm');
$('delete-note').addEventListener('click',()=>{
  const entry=current();
  if(!entry||readOnly)return;
  $('delete-note-name').textContent=entryTitle(entry);
  deleteNoteDialog.showModal();
});
$('confirm-delete-note').addEventListener('click',()=>{
  const entry=current();
  if(!entry||readOnly){deleteNoteDialog.close();return;}

  update();
  const editedAt=entry.updatedAt;
  entry.deletedAt=entry.updatedAt=new Date().toISOString();
  if(!persist()){
    entry.deletedAt=null;
    entry.updatedAt=editedAt;
    deleteNoteDialog.close();
    return;
  }

  deleteNoteDialog.close();
  const search=$('search-notes').value;
  const match=selectEntries(entries,'all',search)[0];
  const next=match||selectEntries(entries,'all')[0];
  const notice='已移到回收站，可在「手记与备份」恢复。';
  if(next){
    selected=next.id;
    if(!match)$('search-notes').value='';
    renderEditor();
    renderIndex();
    $('save-status').textContent=notice;
    $('notes-list').querySelector('[aria-pressed="true"]')?.focus();
  }else{
    selected=null;
    $('writing').close();
    message(notice);
  }
  renderWorld();
});
function closeWriting(){if(current()){update();if(!persist())return;}$('writing').close();selected=null;renderWorld();}
$('close-writing').addEventListener('click',closeWriting);$('writing').addEventListener('cancel',event=>{event.preventDefault();closeWriting();});$('close-album').addEventListener('click',()=>{$('album').close();});
function download(text,name,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
$('export-note').addEventListener('click',()=>{if(!$('writing').open||!current())return;update();persist();const e=current();download(`# ${entryTitle(e)}\n\n${e.date}\n\n${e.content}`,`Pocket-Planet-${e.date}.md`,'text/markdown;charset=utf-8');});
$('backup').addEventListener('click',()=>{if($('writing').open&&current()){update();persist();}download(makeBackup(entries),`Pocket-Planet-backup-${localDate()}.json`,'application/json');message('备份已下载。这个小宇宙也值得被好好保管。');});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&$('writing').open&&current()){update();persist();}});window.addEventListener('pagehide',()=>{if($('writing').open&&current()){update();persist();}});
window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY){readOnly=true;clearTimeout(timer);$('delete-note').disabled=true;$('save-status').textContent='其他标签页已更新，请先导出当前页再刷新';message('另一个标签页更新了手记，当前页面已暂停写入，请先导出备份。');}});
const appearanceKey='shiguang.world.appearance';
let appearance={paper:'lilac',font:'round'};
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
const templateMenu=$('template-menu');
function fillTemplateChoices(container,name,choices){
  let first=true;
  for(const [id,choice] of choices){
    const label=document.createElement('label');
    label.className='template-choice';
    const input=document.createElement('input');
    input.type='radio';
    input.name=name;
    input.value=id;
    input.checked=first;
    first=false;
    const face=document.createElement('span');
    face.className='template-choice-face';
    if(choice.icon){
      const swatch=document.createElement('span');
      swatch.className='template-swatch';
      swatch.dataset.design=id;
      swatch.setAttribute('aria-hidden','true');
      swatch.textContent=choice.icon;
      face.append(swatch);
    }
    face.append(choice.title);
    label.append(input,face);
    container.append(label);
  }
}
function templateSelection(){
  const design=templateMenu.querySelector('[name="new-page-design"]:checked').value;
  const layoutId=templateMenu.querySelector('[name="new-page-layout"]:checked').value;
  return {design,layoutId,layout:selectableLayouts.get(layoutId)};
}
function renderTemplatePreview(){
  const {design,layoutId,layout}=templateSelection();
  stylePage($('template-preview'),layoutId,layout,design);
  $('template-selection').textContent=`${pageDesigns.get(design).title} × ${layout.title}`;
  $('template-preview-title').textContent=layout.fields?layout.title:'标题';
  const body=$('template-preview-body');
  body.className=layout.fields?'template-fields':'template-preview-ruling';
  body.replaceChildren();
  for(const [label] of layout.fields||[]){
    const field=document.createElement('span');
    field.className='template-preview-field';
    field.textContent=label;
    body.append(field);
  }
}
fillTemplateChoices($('template-designs'),'new-page-design',pageDesigns);
fillTemplateChoices($('template-layouts'),'new-page-layout',selectableLayouts);
renderTemplatePreview();
templateMenu.addEventListener('change',renderTemplatePreview);
$('create-template-page').addEventListener('click',()=>{
  const {design,layoutId,layout}=templateSelection();
  templateMenu.open=false;
  fresh('diary',layout.fields?layout.title:'',layout.fields?writePageFields(layout):'',layoutId,design);
});
$('writing').addEventListener('close',()=>{$('template-menu').open=false;});
document.addEventListener('click',event=>{if(!$('template-menu').contains(event.target))$('template-menu').open=false;});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&templateMenu.open){event.preventDefault();event.stopPropagation();templateMenu.open=false;templateMenu.querySelector('summary').focus();}},true);
applyAppearance();
renderWorld();
