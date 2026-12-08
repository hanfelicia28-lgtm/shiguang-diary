import { cloud,configured,check,kinds } from './cloud-client.js';
const section=document.getElementById('published-moments');
if(configured)show().catch(()=>{section.hidden=false;section.textContent='最近的内容暂时没能加载，请刷新重试。';});
async function show(){
 const db=await cloud();const posts=check(await db.from('mobile_posts').select('*').order('published_at',{ascending:false}).limit(12));
 if(!posts.length)return;
 section.hidden=false;const heading=document.createElement('h2');heading.textContent='最近留在心里的';const grid=document.createElement('div');grid.className='published-grid';section.append(heading,grid);
 const dialog=document.createElement('dialog');dialog.className='published-reader';document.body.append(dialog);
 for(const post of posts){const card=document.createElement('button');card.className='published-card';const label=document.createElement('small');label.textContent=kinds[post.kind]+' · '+post.date;const title=document.createElement('h3');title.textContent=post.title||post.subject||post.body.slice(0,20)||'这一刻';const excerpt=document.createElement('p');excerpt.textContent=post.body.slice(0,130);card.append(label,title,excerpt);grid.append(card);
 if(post.images[0]){const image=await picture(post.images[0]);card.prepend(image);}
 card.onclick=async()=>{dialog.replaceChildren();const close=document.createElement('button');close.textContent='合上';close.onclick=()=>dialog.close();const h=document.createElement('h2');h.textContent=title.textContent;const text=document.createElement('p');text.textContent=post.body;text.style.whiteSpace='pre-wrap';dialog.append(close,h,text);dialog.showModal();for(const path of post.images){try{dialog.append(await picture(path));}catch{}}};
 }
 async function picture(path){const signed=check(await db.storage.from('mobile-photos').createSignedUrl(path,300));const img=document.createElement('img');img.src=signed.signedUrl;img.alt='记录里的照片';img.loading='lazy';return img;}
}
