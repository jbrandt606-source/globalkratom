(()=>{
'use strict';
const el=id=>document.getElementById(id), all=sel=>Array.from(document.querySelectorAll(sel));
const {cases,categories,total}=JSON.parse(el('catalog').textContent);

const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const form=el('lookup'), q=el('q'), banner=el('feedback'), list=el('list'), pick=el('caseid');
const base='https://globalkratom.org/';
const source=(d,n=1)=>base+d.path+(d.path.endsWith('.html')?'#p':'#page=')+n;
const number=n=>n.toLocaleString('en-US');
const keys=['kind','brand','person','tier'];
const fileIcon='<svg aria-hidden="true" width="16" height="18" viewBox="0 0 18 20" fill="none" stroke="currentColor" stroke-width="1.45"><path d="M3 1h8l4.5 4.5V19H3zM11 1v5h4.5M6 10h7M6 14h6"/></svg>';
const arrow='<svg width="14" height="14" aria-hidden="true" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 6 6 6 6-6"/></svg>';
const external=' target="_blank" rel="noopener noreferrer"';
let mode='cases',query='',loaded=null,job=0,results=[],visible=0,needle;
const directory=Array.from(list.children).map(node=>node.cloneNode(true));
const docs=cases.flatMap(c=>c.docs.map(d=>({c,d})));
const initialPick=Array.from(pick.options).slice(1).map(o=>o.cloneNode(true));
const getCase=id=>cases.find(c=>c.id===id);
function placeholder(){q.placeholder=innerWidth<630?'Name, brand or phrase':'Search a name, brand, phrase or filing number'}
placeholder();addEventListener('resize',placeholder);
function unzip(){
 if(loaded)return loaded;
 loaded=(async()=>{
  let data;
  if(el('payload')){
   const raw=atob(el('payload').textContent.trim());
   const buf=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
   data=new Blob([buf]).stream();
  }else{
   const r=await fetch(new URL('record-text.bin?v=690-harrison',document.baseURI));
   if(!r.ok)throw Error('Request failed');
   data=r.body;
  }
  const records=await new Response(data.pipeThrough(new DecompressionStream('gzip'))).json();
  if(!docs.every(({d})=>records[d.path]?.length===d.pages))throw Error('Missing pages');
  return records;
 })().catch(e=>{loaded=null;throw e});
 return loaded;
}
function filter(c){
 return (!el('kind').value||c.cats.includes(el('kind').value))&&(!el('brand').value||c.brands.includes(el('brand').value))&&
 (!el('person').value||c.people.includes(el('person').value))&&(!el('tier').value||c.tier===el('tier').value);
}
const regexEscape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function makeNeedle(str){
 let parts=[],input=str.replace(/[“”]/g,'"').trim();
 const aliases={'jopen':'j[.\\s-]*open','partynuts':'party[.\\s-]*nuts','opms':'o[.\\s-]*p[.\\s-]*m[.\\s-]*s','mit45':'mit[.\\s-]*45','7oh':'7[.\\s-]*oh','aka':'(?:\\bA[.\\s-]*K[.\\s-]*A\\b|American\\s+Kratom\\s+Association)'};
 for(let raw of input.match(/"[^"]+"|[^"\s]+/g)||[]){
  const phrase=raw.startsWith('"');
  let s=raw.replace(/"/g,'').trim().slice(0,160); if(!s)continue;
  const folded=s.toLowerCase().replace(/[-.\s]/g,'');
  let pattern=(!phrase&&Object.prototype.hasOwnProperty.call(aliases,folded))?aliases[folded]:regexEscape(s).replace(/[‘’']/g,"['’‘]").replace(/\s+/g,'\\s+').replace(/[‐‑–-]/g,'[-‐‑–]');
  if(/^\d+(?:-\d+)?$/.test(s))pattern='\\b'+pattern+'\\b';
  if(!parts.includes(pattern))parts.push(pattern);
 }
 if(!parts.length)parts=[regexEscape(input)];
 const rs=parts.map(r=>new RegExp(r,'i'));
 const highlight=new RegExp(parts.join('|'),'gi');
 return {test:s=>rs.every(r=>r.test(s)),highlight,first:rs[0]};
}
function excerpt(t){
 const pos=Math.max(0,t.search(needle.first));let a=Math.max(0,pos-94),b=Math.min(t.length,pos+186);
 if(a){const space=t.indexOf(' ',a);if(space!==-1&&space<pos)a=space+1}
 if(b<t.length){const space=t.lastIndexOf(' ',b);if(space>pos+130)b=space}
 let s=t.slice(a,b),p=0,out=a?'…':'';
 for(const m of s.matchAll(needle.highlight)){out+=esc(s.slice(p,m.index))+'<mark>'+esc(m[0])+'</mark>';p=m.index+m[0].length}
 return out+esc(s.slice(p))+(b<t.length?'…':'');
}
function caseText(c){return [c.title,c.number,c.court,c.brand,c.brands.join(' '),c.people.join(' '),c.summary,c.status,c.aliases||'',categories[c.category]].join(' ')}
const label=(d,c)=>d.ecf?(c.id==='mckibban'||(c.id==='cm'&&d.ecf==='132-25')?'Moller ECF ':c.id==='king'?'TTABVUE ':'ECF ')+d.ecf:'';
const pretty=iso=>iso?new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}):'';
function doSearch(pages){
 needle=query?makeNeedle(query):null;
 const found=[];
 const docket=query.match(/^(?:(?:ECF|PACER|Doc(?:ument)?\.?)\s*#?\s*)?(\d{1,4}(?:-\d{1,3})?)$/i)?.[1];
 for(const {d,c} of docs){
  const via= c.id==='moller'? cases.filter(cc=>cc.via?.includes(d.ecf)&&filter(cc)).map(cc=>cc.id):[];
  let owners=(filter(c)?[c.id]:[]).concat(via);
  const related=c.id==='krave'&&d.ecf==='111-1'?getCase('krave-state'):null;
  const hasState=related&&filter(related);
  if(!owners.length&&!hasState)continue;
  const matches=[];let titleMatch=false,exact=false;
  if(needle){
   exact=!!docket&&((d.ecf||'').split(/,\s*/).includes(docket)||!!d.ecfPages?.[docket]);
   titleMatch=needle.test([label(d,c),c.id==='harrison'?c.title+' Harrison v JOpen':'' ,c.id==='happyhippo'?c.title+' HappyHippo LS v Happy Hippo':'',c.id==='cm'||via.includes('cm')?'C.M. et al. v. Martian Sales, Inc. C.M. v. Martian Sales CM v Martian Sales 3:23-cv-06202-AMO 4:23-cv-06202-AMO OPMS':c.id==='ohio'?c.title+' '+c.brand+' 26AP000735 26AP-735 26-AP-000735 26APE-08-735 26CV004790 26-CV-004790 26CV-4790':'',c.id==='utah'?c.title+' Utah Global Kratom Coalition Feel Free':'',c.id==='arizona'?c.title+' '+c.brand+' CV2026039491':'',c.id==='mckibban'||via.includes('mckibban')?'Rachel McKibban v. JOpen, LLC et al. 23-2-01183-08':'',c.id==='seri'?'Noah Seri v. Martian Sales, Inc. et al. OPMS Remarkable Herbs':c.id==='tucker'?'Tucker v. Palaio':c.id==='krave'?'Krave J.J. v. Ashlynn Marketing Group':c.id==='moorhead'?'Moorhead v. MIT45':c.id==='diversified'?'MIT45 Diversified Botanics':'',d.title,d.group||'',d.path.split('/').pop(),c.number].join(' '));
   const texts=pages[d.path];
   for(let i=0;i<texts.length;i++)if(needle.test(texts[i]))matches.push(i+1);

  }
  let stateResult=null;
  if(hasState){
   const {first,last}=related.included;
   const subset=matches.filter(i=>i>=first&&i<=last);
   const entry={...d,title:'M.G. et al. v. Ashlynn Marketing Group · State class action complaint',date:'2025-10-22',ecf:'',pages:last-first+1,group:'Filed as Exhibit H to federal ECF 111-1 · PDF pages 99–142'};
   const relatedTitle=needle&&needle.test([entry.title,related.number,entry.group,'Krave'].join(' '));
   if(!needle||subset.length||relatedTitle||exact){
    owners.push(related.id);
    stateResult={c:related,d:entry,defaultPage:first,matches:subset,titleMatch:relatedTitle,exact,owners:[related.id]};
   }
  }
  const primary=owners.includes(c.id)||via.length;
  if(!primary||(needle&&!matches.length&&!titleMatch&&!exact)){
   if(stateResult)found.push(stateResult);
   continue;
  }
  const defaultPage=d.ecfPages?.[docket]||((c.id==='seri'&&d.ecf==='1, 1-1'&&docket==='1-1')?8:undefined);
  found.push({c,d,matches,titleMatch,exact,owners,stateResult,defaultPage});
 }
 if(query)found.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(b.titleMatch)-Number(a.titleMatch)||Number(!!b.matches.length)-Number(!!a.matches.length));
 return found;
}
let pageTexts;
function hit(r,n){return '<div class="hit"><a'+external+' href="'+source(r.d,n)+'">'+(r.d.path.endsWith('.html')?'Text':'PDF')+' page '+n+' ↗</a><p>'+excerpt(pageTexts[r.d.path][n-1])+'</p></div>'}
function docrow(r,i){
 const {c,d,matches}=r,n=matches[0]||r.defaultPage||(d.path==='opms/pdfs/132-3.pdf'?2:1);
 const entry=r.exact?(r.defaultPage||1):n;
 let type=d.path.endsWith('.html')?'text':'PDF';
 const info=[label(d,c),pretty(d.date),number(d.pages)+(d.pages===1?' page':' pages')].filter(Boolean).map(esc).join(' · ');
 return '<article class="row docrow" data-idx="'+i+'"><div><div class="kicker">'+esc(c.brand)+'<span>'+info+'</span></div>'+
 '<h3><a'+external+' href="'+source(d,entry)+'">'+esc(d.title)+'</a></h3><button class="source" data-origin="'+c.id+'">'+esc(c.title)+'</button>'+
 '<div class="court">'+esc([c.number,d.group].filter(Boolean).join(' · '))+'</div>'+
 (matches.length?hit(r,n)+(matches.length>1?'<details class="morehits"><summary>'+arrow+' '+number(matches.length-1)+' more matching '+(matches.length===2?'page':'pages')+'</summary><div class="morebody"></div></details>':''):query?'<p class="court">File title or docket match</p>':'')+
 '</div><div class="aside"><a class="btn"'+external+' href="'+source(d,entry)+'">'+fileIcon+'Open '+type+' ↗</a><a href="'+base+c.article.slice(1)+'"'+external+'>'+(c.id==='mckibban'||c.id==='arizona'||c.id==='utah'||c.id==='ohio'||c.id==='harrison'?'Browse by source →':'Read the story →')+'</a></div></article>';
}
function appendHits(det){
 const r=results[Number(det.closest('article').dataset.idx)];
 const to=det.querySelector('.morebody');to.querySelector('button')?.remove();
 const start=to.childElementCount+1,last=Math.min(start+8,r.matches.length);
 to.insertAdjacentHTML('beforeend',r.matches.slice(start,last).map(n=>hit(r,n)).join(''));
 if(last<r.matches.length)to.insertAdjacentHTML('beforeend','<button class="action" data-hit>Show more matching pages</button>');
}
list.addEventListener('toggle',e=>{let d=e.target;if(d.matches('details.morehits')&&d.open&&!d.querySelector('.morebody').childElementCount)appendHits(d)},true);
function append(){
 const more=Math.min(visible+20,results.length);
 list.insertAdjacentHTML('beforeend',results.slice(visible,more).map((r,i)=>docrow(r,i+visible)).join(''));
 visible=more;el('next').hidden=visible>=results.length;
 el('next').firstElementChild.textContent='Show more documents ('+number(results.length-visible)+' left)';
}
function empty(){
 list.innerHTML='<div class="message"><h3>No matches found</h3><p>Check the spelling, try fewer words or clear a filter. Scanned text may contain errors.</p><button class="action" data-reset>Show all cases</button></div>';
}
function state(){
 const s=new URLSearchParams();
 if(query)s.set('q',query);
 if(mode!=='cases')s.set('view',mode);
 for(const k of keys)if(el(k).value)s.set(k,el(k).value);
 if(pick.value&&mode==='files')s.set('case',pick.value);
 return s.toString();
}
function save(push){
 try{
 const hash=state(),path=location.href.split('#')[0]+(hash?'#'+hash:'');
 if(location.href!==path)history[push?'pushState':'replaceState'](null,'',path);
 }catch(e){}
}
function gotoList(){el('records').scrollIntoView({block:'start'});}
async function render(scroll=false,historyMode='push'){
 const id=++job;
 banner.hidden=true;
 const hasFilters=keys.some(k=>el(k).value);
 el('reset').disabled=!hasFilters&&!pick.value&&!query;
 for(let key of [...keys,'caseid'])el(key).classList.toggle('active',!!el(key).value);
 all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.view)));
 el('pick').hidden=mode!=='files';el('next').hidden=true;
 el('queryline').hidden=!query;
 el('queryline').firstElementChild.textContent='Showing results for “'+query+'”';
 const title=el('resulttitle'),count=el('count');
 title.textContent=mode==='cases'?'Case directory':mode==='files'?(query?'Search results':'Court documents'):'Rulings & settlements';
 if(scroll)gotoList();
 if(query&&!pageTexts){
  list.innerHTML='<div class="message" role="status">Searching the archive…</div>';count.textContent='';
  try{pageTexts=await unzip()}catch(e){
   if(id!==job)return;
   banner.hidden=false;banner.textContent='Full-text search could not load. Reload the page in a current browser or retry the search. You can still browse the document list.';
   list.innerHTML='<div class="message"><button data-reset class="action">Browse cases</button></div>';return;
  }
 }
 if(id!==job)return;
 const matched=doSearch(pageTexts);
 const hits=new Set(matched.flatMap(r=>r.owners));
 const relevant=cases.filter(c=>filter(c)&&(!query||hits.has(c.id)||needle.test(caseText(c))));
 list.replaceChildren();
 if(mode==='files'){
  const selected=pick.value;
  if(selected==='harrison')title.textContent=query?'Harrison search results':getCase('harrison').title;
  if(selected==='happyhippo')title.textContent=query?'Happy Hippo search results':getCase('happyhippo').title;
  if(selected==='cm')title.textContent=query?'C.M. v. Martian Sales search results':getCase('cm').title;
  if(selected==='ohio')title.textContent=query?'Krazy Daze search results':getCase('ohio').title;
  if(selected==='utah')title.textContent=query?'Pehrson search results':getCase('utah').title;
  if(selected==='arizona')title.textContent=query?'Arizona v. Botanic Tonics search results':getCase('arizona').title;
  if(selected==='mckibban')title.textContent=query?'McKibban search results':'McKibban v. JOpen, LLC et al.';
  if(selected==='seri')title.textContent=query?'Seri search results':'Seri v. Martian Sales, Inc. et al.';
  if(selected==='tucker')title.textContent=query?'Tucker search results':'Tucker v. Palaio et al.';
  if(selected==='krave')title.textContent=query?'Krave search results':'Krave court records';
  const mit=selected==='moorhead'||selected==='diversified'||(!selected&&el('brand').value==='MIT45');
  if(mit)title.textContent=selected==='diversified'?'Diversified Botanics bankruptcy':selected==='moorhead'?'Moorhead v. MIT45':'MIT45 court records';
  if(selected==='krave-state')title.textContent='Krave state complaint';
  pick.replaceChildren(pick.options[0],...initialPick.filter(o=>hits.has(o.value)||o.value===selected).map(o=>o.cloneNode(true)));
  pick.value=selected;
  pick.classList.toggle('active',!!pick.value);
  results=matched.filter(r=>!pick.value||r.owners.includes(pick.value)).map(r=>selected==='krave-state'&&r.stateResult?r.stateResult:r);visible=0;
  if(selected==='cm'){
   const cm=getCase('cm');
   results=results.map(r=>r.c.id==='moller'&&r.d.ecf==='132-25'?{...r,c:cm,defaultPage:2,d:{...r.d,title:'2024 motion to dismiss · Selected pages from California ECF 16',group:'Filed in Moller as ECF 132-25 · California filing dated Feb. 9, 2024'}}:r);
   if(!query)results.sort((a,b)=>Number(a.d.ecf==='132-25')-Number(b.d.ecf==='132-25'));
  }
  if(selected==='mckibban'){
   const mc=getCase(selected);
   results=results.map(r=>r.c.id!=='moller'?r:{...r,c:mc,d:{...r.d,group:'Washington deposition excerpts filed in Moller v. Martian Sales'}});
   if(!query)results.sort((a,b)=>Number(!!a.d.ecf)-Number(!!b.d.ecf)||mc.via.indexOf(a.d.ecf)-mc.via.indexOf(b.d.ecf));
  }
  const n=results.length, nc=pick.value&&n?1:new Set(results.flatMap(r=>r.owners)).size;
  const np=results.reduce((a,r)=>a+r.matches.length,0);
  count.textContent=number(n)+' '+(n===1?'file':'files')+' in '+nc+' '+(nc===1?'case':'cases')+(query&&np?' · '+number(np)+' matching '+(np===1?'page':'pages'):'');
  if(selected==='harrison'){
   const info=document.createElement('p');info.className='court';info.style.marginBottom='16px';
   info.innerHTML='<a href="/lawsuits/harrison/">Browse all 36 Harrison records by filing and exhibit →</a>';
   list.append(info);
  }
  if(selected==='happyhippo'){
   const info=document.createElement('p');info.className='court';info.style.marginBottom='16px';
   info.innerHTML='<a href="/lawsuits/happyhippo/">Browse all 27 Happy Hippo files and download the FDA entries →</a>';
   list.append(info);
  }
  if(selected==='cm'||selected==='ohio'||selected==='utah'||selected==='arizona'||selected==='mckibban'||selected==='seri'||selected==='tucker'||selected==='krave'||mit){
   const info=document.createElement('p');info.className='court';info.style.marginBottom='16px';
   info.innerHTML=selected==='cm'?'<a href="/lawsuits/cm/">Browse all 12 C.M. files and see which exhibits repeat →</a>':selected==='ohio'?'<a href="/lawsuits/ohio/">Browse court orders, appeal filings and the witness index →</a>':selected==='utah'?'<a href="/lawsuits/utah/">Browse Utah filings by ECF number and see how the case ended →</a>':selected==='arizona'?'<a href="/lawsuits/arizona/">Browse the complaint, docket and Arizona Attorney General records →</a>':selected==='mckibban'?'<a href="/lawsuits/mckibban/">Browse all 14 McKibban files by source →</a>':selected==='seri'?'<a href="/lawsuits/seri/">Browse all 11 Seri files by filing number →</a>':mit?(selected==='diversified'?'<a href="/lawsuits/mit45/#bankruptcy">Browse the five bankruptcy files →</a>':'<a href="/lawsuits/mit45/">Browse the MIT45 lawsuit and bankruptcy filings →</a>'):selected==='krave'?'<a href="/lawsuits/krave/">Browse all 62 Krave files by filing number →</a>':'<a href="/lawsuits/tucker/">Browse all 42 Tucker files by filing number →</a>';
   list.append(info);
  }
  if(!n){empty();if(selected)list.querySelector('.message p').textContent='No records match in this case. Try another term or select All cases.';else if(relevant.length)list.querySelector('.message p').textContent='The directory contains related case information. Choose Cases to see it. Otherwise try a shorter search.'}else append();
 }else{
  const showing=relevant.filter(c=>mode==='cases'||c.outcome);
  count.textContent=showing.length===1?'1 case or proceeding':showing.length+' cases and proceedings';
  for(const c of showing){
   const node=directory[cases.indexOf(c)].cloneNode(true);
   if(mode==='outcomes'){
    node.querySelector('.kicker').firstChild.textContent=c.outcome;
    node.querySelector('.summary').textContent=c.status;
    node.querySelector('.event').textContent=c.summary;
    node.querySelector('.eventlabel').textContent='Case overview';
   }
   if(query&&(c.docs.length||c.via||c.included)){
    const n=matched.filter(r=>r.owners.includes(c.id)).length;
    const b=node.querySelector('[data-files]');
    b.innerHTML=fileIcon+(n?n+' matching '+(n===1?'file':'files'):'All case files');
    if(!n)b.dataset.unfiltered='1';
   }
   list.append(node);
  }
  if(!showing.length)empty();
 }
 if(historyMode)save(historyMode==='push');
}
function reset(){q.value=query='';mode='cases';keys.forEach(k=>el(k).value='');pick.value='';render()}
function submit(){query=q.value.trim();if(mode!=='files')pick.value='';mode=query||pick.value?'files':'cases';render(true)}
function restore(){
 const s=new URLSearchParams(location.hash.slice(1));q.value=query=(s.get('q')||'').slice(0,160);
 mode=['cases','files','outcomes'].includes(s.get('view'))?s.get('view'):(query?'files':'cases');
 for(let key of keys){el(key).value=s.get(key)||'';if(el(key).selectedIndex<0)el(key).value=''}
 pick.replaceChildren(pick.options[0],...initialPick.map(o=>o.cloneNode(true)));pick.value=s.get('case')||'';
 render(false,null);
}
form.onsubmit=e=>{e.preventDefault();submit()};
q.addEventListener('input',()=>{if(!q.value&&query){query='';pick.value='';render(false,'replace')}});
all('.examples button').forEach(b=>b.onclick=()=>{keys.forEach(k=>el(k).value='');pick.value='';q.value=b.textContent;submit()});
el('reset').onclick=reset;
el('clear').onclick=()=>{q.value=query='';render()};
el('next').querySelector('button').onclick=()=>{let n=visible;append();list.querySelectorAll('.docrow')[n]?.querySelector('a')?.focus()};
all('[data-view]').forEach(b=>b.onclick=()=>{mode=b.dataset.view;pick.value='';render()});
for(let key of keys)el(key).onchange=()=>{pick.value='';render()};
pick.onchange=()=>render();
list.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-reset'))return reset();
 if(b.hasAttribute('data-hit'))return appendHits(b.closest('details'));
 if(b.dataset.files){
  if(b.dataset.unfiltered){q.value=query=''}
  mode='files';pick.replaceChildren(pick.options[0],...initialPick.map(o=>o.cloneNode(true)));pick.value=b.dataset.files;render(true);
 }else if(b.dataset.origin){
  if(!filter(getCase(b.dataset.origin)))keys.forEach(k=>el(k).value='');mode='cases';pick.value='';render().then(()=>{const item=el('case-'+b.dataset.origin);if(item){item.querySelector('details').open=true;item.scrollIntoView()}});
 }
});
addEventListener('popstate',()=>{if(!['#about','#main','#records'].includes(location.hash))restore()});
if(location.hash.includes('='))restore();
})();

;
(() => {
  const menu = document.querySelector('.mobile-disclosure');
  const trigger = menu.querySelector('summary');
  const mobile = window.matchMedia('(max-width: 960px)');
  function closeMenu() { menu.open = false; }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.open) {
      closeMenu();
      trigger.focus();
    }
  });
  document.addEventListener('click', e => {
    if (menu.open && (!menu.contains(e.target) || e.target.closest('a'))) closeMenu();
  });
  document.addEventListener('focusin', e => {
    if (menu.open && !menu.contains(e.target)) closeMenu();
  });
  if (mobile.addEventListener) mobile.addEventListener('change', closeMenu);
  else mobile.addListener(closeMenu);
  window.addEventListener('pageshow', closeMenu);
})();
