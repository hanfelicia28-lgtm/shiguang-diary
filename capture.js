import { cloud, configured, check, kinds } from './cloud-client.js';
const $=id=>document.getElementById(id);
let db,user,current,rows=[],dirty=false,timer,chain=Promise.resolve(),busy=false;
const status=text=>$('status').textContent=text;
function run(task){const next=chain.then(task);chain=next.catch(()=>{});return next;}
function report(error){status('未完成：'+error.message+'。文字仍在页面中，可导出后重试。');}
const fields=['kind','title','body','subject','date'];
function values(){return Object.fromEntries(fields.map(id=>[id,$(id).value]));}
async function save(){
 if(!current||!dirty)return;
 const snapshot=values(),id=current.id;
 const result=check(await db.from('mobile_drafts').update(snapshot).eq('id',id).eq('revision',current.revision).select().maybeSingle());
 if(!result)throw Error('另一台设备已修改这篇记录，请先导出当前文字，再刷新目录');
 current=result;dirty=JSON.stringify(snapshot)!==JSON.stringify(values());status(dirty?'正在继续保存…':'已保存到云端 · 私人草稿');
}
async function list(){rows=check(await db.from('mobile_drafts').select('*').order('updated_at',{ascending:false}));$('list').replaceChildren();for(const row of rows){const b=document.createElement('button');b.textContent=(row.title||row.subject||'未命名')+' · '+kinds[row.kind];b.setAttribute('aria-current',String(row.id===current?.id));b.onclick=()=>run(async()=>{await save();await open(row.id);}).catch(report);$('list').append(b);}}
async function images(){const host=$('images');host.replaceChildren();const record=current;for(const path of record.images){const signed=check(await db.storage.from('mobile-photos').createSignedUrl(path,300));if(current!==record)return;const figure=document.createElement('figure'),img=document.createElement('img'),remove=document.createElement('button');img.src=signed.signedUrl;img.alt='记录照片';remove.textContent='移出草稿';remove.type='button';remove.onclick=()=>run(async()=>{await save();const updated=check(await db.from('mobile_drafts').update({images:current.images.filter(p=>p!==path)}).eq('id',current.id).eq('revision',current.revision).select().maybeSingle());if(!updated)throw Error('记录已变更，请刷新');current=updated;await images();status('照片已移出草稿；已发布版本需重新发布才会改变。');}).catch(report);figure.append(img,remove);host.append(figure);}}
async function open(id){current=check(await db.from('mobile_drafts').select('*').eq('id',id).single());for(const key of fields)$(key).value=current[key];dirty=false;$('editor').hidden=false;await images();await list();}
async function init(){
 if(!configured){status('手机记录本已准备好，等待接通云端。');return;}
 db=await cloud();const session=check(await db.auth.getSession()).session;user=session?.user;
 $('login').hidden=Boolean(user);$('workspace').hidden=!user;$('logout').hidden=!user;
 if(user){const owner=check(await db.from('mobile_owners').select('id').eq('id',user.id).maybeSingle());if(!owner){await db.auth.signOut();throw Error('此账号尚未开通记录权限');}await list();status('你的记录默认仅自己可见。');}else status('登录后，在手机和电脑之间同步记录。');
}
$('login').onsubmit=event=>{event.preventDefault();run(async()=>{check(await db.auth.signInWithPassword({email:$('email').value,password:$('password').value}));$('password').value='';await init();}).catch(report);};
$('logout').onclick=()=>run(async()=>{await save();check(await db.auth.signOut());current=null;$('editor').hidden=true;$('body').value='';await init();}).catch(report);
$('new').onclick=()=>run(async()=>{await save();const row=check(await db.from('mobile_drafts').insert({owner_id:user.id}).select().single());await open(row.id);$('body').focus();}).catch(report);
$('reload').onclick=()=>run(async()=>{if(dirty&&!confirm('当前有未同步文字。确定刷新并放弃这些修改吗？建议先导出文字。'))return;dirty=false;await list();if(current)await open(current.id);}).catch(report);
$('editor').addEventListener('input',event=>{if(!fields.includes(event.target.id))return;dirty=true;status('尚未同步…');clearTimeout(timer);timer=setTimeout(()=>run(save).catch(report),1000);});
$('editor').onsubmit=e=>{e.preventDefault();run(save).catch(report);};
for(const action of ['publish','withdraw'])$(action).onclick=()=>run(async()=>{if(!current)return;if(action==='publish'&&!confirm('将当前文字和照片公开到星球，访客都可以看到。继续吗？'))return;await save();if(dirty)throw Error('保存期间文字又有变化，请等保存完成后再发布');check(await db.rpc('mobile_publish',{record_id:current.id,expected_revision:current.revision,withdraw:action==='withdraw'}));status(action==='publish'?'已放到星球。后续草稿修改需要再次发布才会公开。':'已从星球撤下，私人草稿仍然保留。');}).catch(report);
$('photos').onchange=()=>{const files=[...$('photos').files];$('photos').value='';run(async()=>{await save();busy=true;try{for(const file of files){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('请使用小于 10 MB 的 JPG、PNG 或 WebP 照片');const path=user.id+'/'+current.id+'/'+crypto.randomUUID();status('正在上传照片…');check(await db.storage.from('mobile-photos').upload(path,file,{contentType:file.type}));const next=check(await db.from('mobile_drafts').update({images:[...current.images,path]}).eq('id',current.id).eq('revision',current.revision).select().maybeSingle());if(!next)throw Error('另一台设备已更新，请刷新再添加照片');current=next;}await images();status('照片已存入私人草稿。');}finally{busy=false;}}).catch(report);};
$('download').onclick=()=>{const v=values();const blob=new Blob([v.title+'\n'+v.date+'\n'+v.subject+'\n\n'+v.body],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='随手记.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue='';}});
window.addEventListener('online',()=>run(save).catch(report));
init().catch(report);
