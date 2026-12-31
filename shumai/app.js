'use strict';
let article, parsed, nodes=[], byId, current, trail=[], index=-1, mode='graph', focusOnly=false, relationTab='deps';
const hiddenKinds=new Set(), catalog=new Map();
const active=()=>byId.get(current);
const isRead=id=>article.read.includes(id);
let database=null, dbWarned=false, cloud=null;
// Retain the original Pages database and progress keys across upgrades.
const progressKey=id=>'shumai-progress-v1:'+id;
function restoreProgress(paper){
  if(cloud)return paper;
  try{
    const recent=JSON.parse(localStorage.getItem(progressKey(paper.id)));
    if(recent&&recent.time>=paper.time&&Array.isArray(recent.read)){
      paper.done=recent.done===true;paper.read=recent.read;
      paper.selected=recent.selected;paper.time=recent.time;
    }
  }catch{}
  return paper;
}
function dbWarning(){
  $('#backupBtn').classList.add('attention');
  $('#backupBtn').title='浏览器存储异常，请及时导出备份';
  if(!dbWarned){dbWarned=true;notify('本机存储异常，请及时导出备份。')}
}
function remember(changed=false){
  article.selected=current;
  article.time=Date.now();
  article.total=nodes.length;
  catalog.set(article.id,article);
  if(cloud)return cloud.save(article,changed);
  // An immediate reload can interrupt a pending IndexedDB transaction.
  try{
    const {done,read,selected,time}=article;
    localStorage.setItem(progressKey(article.id),JSON.stringify({done,read,selected,time}));
  }catch{}
  return writePapers(store=>store.put(article));
}
// One transaction per user operation, including multi-paper restores.
function writePapers(action){
  return new Promise(resolve=>{
    let transaction;
    if(!database){dbWarning();resolve(false);return}
    try{
      transaction=database.transaction('papers','readwrite');
      transaction.oncomplete=()=>resolve(true);
      transaction.onabort=()=>{dbWarning();resolve(false)};
      action(transaction.objectStore('papers'));
    }catch{
      try{transaction?.abort()}catch{}
      dbWarning();resolve(false);
    }
  });
}
async function recover(){
  try{
    const saved=await new Promise((resolve,reject)=>{
      const request=indexedDB.open(cloud?.databaseName||'shumai-reader-v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('papers',{keyPath:'id'});
      request.onerror=reject;request.onblocked=reject;
      request.onsuccess=()=>{
        database=request.result;
        const q=database.transaction('papers').objectStore('papers').getAll();
        q.onsuccess=()=>resolve(q.result);q.onerror=reject;
      };
    });
    for(const s of saved){
      if(cloud){
        try{
          const p=await cloud.cache.read(s);
          if(cloud.restore(p))catalog.set(p.id,p);
        }catch{dbWarning()}
      }else catalog.set(s.id,restoreProgress(s));
    }
  }catch{dbWarning()}
  if(!catalog.has('demo'))catalog.set('demo',restoreProgress({id:'demo',text:EXAMPLE,title:'紧致性与连续函数的极值',read:[],done:false,total:8,edits:{},time:0}));
  const newest=[...catalog.values()].sort((a,b)=>b.time-a.time)[0];
  try{loadArticle(newest,null,true,false)}catch{loadArticle(catalog.get('demo'),null,true,false);notify('上次打开的文章读取失败，已切换到示例。')}
  if(cloud){
    $('#backupBtn').title='私人论文库 · 备份与恢复';
    await cloud.start();
  }else{
    Backups.init();
    AccountUI.init();
  }
}
function reindex(){
  nodes=Paper.link(parsed.nodes,article.edits);
  byId=new Map(nodes.map(n=>[n.id,n]));
  Glossary.rebuild(nodes,article.glossary||[],article.text);
}
function loadArticle(record,data,openReader=true,persist=true){
  const parsedData=data||Paper.parse(record.text,record.title);
  if(!parsedData.nodes.length)throw Error('没有找到节点。请检查标题、编号或 LaTeX 环境。');
  closeLookup(false);parsed=parsedData;article=record;
  reindex();
  article.read=article.read.filter(id=>byId.has(id));
  current=byId.has(article.selected)?article.selected:(nodes.find(n=>n.kind==='thm')||nodes[0]).id;
  setMacros(parsed.macros);
  trail=[{id:current,y:0}];index=0;focusOnly=false;hiddenKinds.clear();relationTab='deps';
  mode='graph';automatic=true;nearPage={deps:0,used:0};setExpanded(false);closePopups();clearSearch();$('#detail').hidden=!openReader;
  updateHead();setView();renderReader();
  return persist?remember(!!data):Promise.resolve(true);
}
function updateHead(){
  document.title=article.title+' · 数脉';
  $('#paperTitle').textContent=article.title;
  $('#paperTag').hidden=article.id!=='demo';
  $('#finished').setAttribute('aria-pressed',article.done);
  $('#finished').innerHTML=ico(article.done?'checked':'empty')+'<span>'+(article.done?'已读完':'标记读完')+'</span>';
  $('#finished').title=article.done?'取消整篇已读完标记':'标记整篇文章已读完';
  $('#finished').setAttribute('aria-label',$('#finished').title);
}
$('#finished').onclick=()=>{
  article.done=!article.done;remember();updateHead();
  notify(article.done?'整篇文章已标记为读完':'已取消整篇读完标记');
};
function visit(id,source='link'){
  if(!byId.has(id))return;
  hidePeek();closeLookup(false);closePopups();clearSearch();
  if($('#dialog').open)$('#dialog').close();
  if(current!==id){
    savePlace();
    trail.splice(index+1);trail.push({id,y:0});index++;
  }
  navigate(id,source);
}
function savePlace(){
  if(!trail[index]||$('#detail').hidden)return;
  trail[index].y=readingScroll().scrollTop;
  trail[index].proofOpen=$('#proof')?.open;
}
function navigate(id,source){
  closeLookup(false);
  const prior=current;
  const wasHidden=$('#detail').hidden;
  current=id;
  const unhidden=hiddenKinds.delete(active().kind);
  $('#detail').hidden=false;
  if(id!==prior){
    relationTab='deps';renderReader(trail[index].proofOpen);
    readingScroll().scrollTop=trail[index].y;
  }
  if(wasHidden)reveal($('#detail'),14);
  else if(id!==prior)reveal($('#reader'),source==='history'?-7:7);
  if((mode==='graph'&&(focusOnly||!layout?.coords.has(id)))||unhidden)drawGraph();
  else if(mode==='list'){
    $('#list [aria-current="true"]')?.setAttribute('aria-current','false');
    $('#list [data-go="'+current+'"]')?.setAttribute('aria-current','true');
    updatePhone();updatePager();
  }else highlight();
  if(mode==='list'){
    const row=$('#list [aria-current="true"]');if(row)row.scrollIntoView({block:'nearest'});
  }else if(source!=='node'||wasHidden||view.z<.85)locateCurrent();
  remember();
}
function move(step){
  if(!trail[index+step])return;
  hidePeek();savePlace();index+=step;
  navigate(trail[index].id,'history');
}
$('#back').onclick=()=>move(-1);$('#forward').onclick=()=>move(1);
function closeReader(){
  savePlace();closeLookup(false);$('#detail').hidden=true;hidePeek();
  setExpanded(false);updatePhone();
}
$('#close').onclick=closeReader;
function updatePhone(){
  const peek=$('#phonePeek');
  peek.hidden=!$('#detail').hidden||!active();
  if(!peek.hidden)peek.innerHTML=`<button data-go="${current}">${badge(active())}<b>${esc(simpleMath(keyTitle(active())))}</b>${ico('right')}</button>`;
}
function readButton(){
  const read=isRead(current);
  $('#read').innerHTML=ico(read?'checked':'empty')+(read?'已读':'标记已读');
  $('#read').setAttribute('aria-pressed',read);
  $('#progress').max=nodes.length||1;
  $('#progress').value=article.read.length;
  $('#progressLabel').textContent=`已读 ${article.read.length} / ${nodes.length}`;
  $('#progressPct').textContent=`${Math.round(100*article.read.length/(nodes.length||1))}%`;
}
function renderReader(proofOpen){
  const n=active();if(!n)return;
  proofOpen??=n.proof.length<450;
  $('#back').disabled=index===0;$('#forward').disabled=index>=trail.length-1;
  $('#back').title=index?'返回 '+keyTitle(byId.get(trail[index-1].id)):'没有上一节点';
  $('#forward').title=index<trail.length-1?'前往 '+keyTitle(byId.get(trail[index+1].id)):'没有下一节点';
  const reader=$('#reader');
  const missing=n.missing.filter(t=>!/^(?:eq|fig|sec|tab|app|alg|chapter)[:_-]/i.test(t));
  const tag=$('#originTag');
  tag.hidden=n.kind==='def';
  tag.textContent=Paper.originLabel(n);
  tag.dataset.origin=n.origin;
  tag.title=(n.originEvidence||'缺少明确的出处线索')+' · 点击校对出处';
  tag.onclick=()=>{editNode();$('#editOrigin')?.focus()};
  const title=n.name||Paper.titleOf(n);
  $('#navLabel').hidden=!n.name;
  $('#navLabel').innerHTML=badge(n,'tinted');
  $('#nodeTitle').innerHTML=inText(title);
  $('#nodeTitle').classList.toggle('longTitle',wordLength(title)>6);
  $('#nodeTitle').title=simpleMath(title);typeset($('#nodeTitle'));
  reader.innerHTML=`<div class="statement">
    <div class="prose mainText">${partsHTML(n.bodyParts)||'<span class="muted">正文为空，可在原文中补充。</span>'}</div>
    ${n.proof?`<details id="proof" ${proofOpen?'open':''}><summary>${ico('down')}证明</summary><div class="prose proofText"></div></details>`:''}
    ${missing.length?`<div class="warning">未定位的引用 · ${esc(missing.join('、'))}</div>`:''}
    </div>`;
  $('#relations').innerHTML=`<div class="tabs"><button data-tab="deps">前置知识 <span>${n.deps.length}</span></button><button data-tab="used">被引用 <span>${n.used.length}</span></button></div><div id="connections"></div>`;
  typeset(reader);readButton();
  const proof=$('#proof');
  if(proof){
    // Defer formula layout until the proof is visible.
    function fillProof(){
      if(!proof.open||!proof.isConnected)return;
      const body=$('.proofText',proof);
      if(body.hasChildNodes())return;
      body.innerHTML=partsHTML(n.proofParts,n.id)+'<span class="qed">□</span>';
      typeset(body);
    }
    proof.ontoggle=fillProof;
    if(proof.open)fillProof();
  }
  if(n.deps.length===0&&n.used.length)relationTab='used';
  renderRelations();readingScroll().scrollTop=0;
  $('#read').onclick=()=>{
    if(isRead(current))article.read=article.read.filter(id=>id!==current);
    else article.read.push(current);
    remember();readButton();highlight();
    if(mode==='list')renderList();
    notify(`已读 ${article.read.length} / ${nodes.length} 个节点`);
  };
  for(const b of $$('[data-tab]'))b.onclick=()=>{relationTab=b.dataset.tab;renderRelations()};
  updatePhone();
}
function renderRelations(){
  for(const b of $$('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===relationTab);
  const edges=active()[relationTab];
  const box=$('#connections');
  box.scrollTop=0;box.innerHTML=edges.map(e=>{
    const n=byId.get(e.id);
    const reason=e.type==='term'?'术语匹配':e.type==='manual'?'手动添加':e.where==='proof'?'证明引用':'正文引用';
    return `<button class="connection" data-go="${n.id}" title="${reason}">${badge(n)}<span class="connName">${inText(n.name||'')}</span><small>${reason}</small>${ico('right')}</button>`;
  }).join('')||`<p class="muted">${relationTab==='deps'?'没有识别到前置节点。':'没有识别到其他节点引用此项。'}</p>`;
  typeset(box);
}
let peekTimer;
function hidePeek(){clearTimeout(peekTimer);$('#peek').hidden=true}
function showPeek(target){
  hidePeek();
  if(mobile()||$('#dialog').open||!$('#lookup').hidden)return;
  const n=byId.get(target.dataset.go);
  if(!n)return;
  peekTimer=setTimeout(()=>{
    if(!target.isConnected||!$('#lookup').hidden)return;
    const el=$('#peek'),r=target.getBoundingClientRect();
    let short='',used=0;
    for(const part of n.bodyParts){
      if(used+part.value.length>168){
        short+=part.math?'…':textRun(part.value.slice(0,Math.max(0,164-used)))+'…';
        break;
      }
      used+=part.value.length;
      short+=part.math?mathMarkup(part.value):textRun(part.value);
    }
    el.innerHTML=`<div>${badge(n)} <strong>${inText(n.name)}</strong></div><p>${short}</p>`;
    typeset(el);el.hidden=false;
    el.style.left=Math.max(10,Math.min(r.x-12,innerWidth-el.offsetWidth-16))+'px';
    el.style.top=(r.top>el.offsetHeight+15?r.top-el.offsetHeight-9:Math.min(innerHeight-el.offsetHeight-10,r.bottom+9))+'px';
  },330);
}
document.addEventListener('pointerover',e=>{
  const t=e.target.closest('#reader [data-go],#connections [data-go],.vertex');
  if(t?.classList.contains('vertex')&&(drag||e.pointerType!=='mouse'||byId.get(t.dataset.go)?.kind!=='def'||(view.z>=.87&&!t.querySelector('.longNode'))))return;
  if(t&&!t.contains(e.relatedTarget))showPeek(t);
});
document.addEventListener('pointerout',e=>{
  const t=e.target.closest('#reader [data-go],#connections [data-go],.vertex');
  if(t&&!t.contains(e.relatedTarget))hidePeek();
});
$('#reader').onscroll=hidePeek;
document.addEventListener('click',e=>{
  const dest=e.target.closest('[data-go]');
  if(dest){visit(dest.dataset.go,dest.classList.contains('vertex')?'node':'link');return}
  if(!e.target.closest('.paper-control')){$('#shelf').hidden=true;$('#choose').setAttribute('aria-expanded','false')}
  if(!e.target.closest('#searchBox'))$('#results').hidden=true;
});
document.addEventListener('keydown',e=>{
  if($('#dialog').open)return;
  if(!$('#lookup').hidden&&handleLookupKey(e))return;
  if(e.key==='Escape'&&!$('#selectionTool').hidden){
    $('#selectionTool').hidden=true;getSelection()?.removeAllRanges();return;
  }
  if(e.key==='Escape'){
    if(!$('#typePanel').hidden){closeType();$('#typeButton').focus();return}
    if(!$('#shelf').hidden||!$('#results').hidden||document.activeElement===$('#search')){
      closePopups();clearSearch();$('#search').blur();
    }else if($('main').classList.contains('expanded'))setExpanded(false);
    else if(!$('#detail').hidden)closeReader();
    return;
  }
  if(e.target.matches('input,textarea'))return;
  if(e.defaultPrevented||e.isComposing)return;
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
    if(!getSelection()?.isCollapsed||e.target.closest('.math,#lookup'))return;
    e.preventDefault();stepNode(e.key==='ArrowLeft'?-1:1);return;
  }
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();setExpanded(false);$('#search').focus()}
  if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}
});
$('#edit').onclick=()=>editNode();
$('#source').onclick=()=>showSource();
$('#help').onclick=()=>showHelp();
$('#import').onclick=()=>importDialog();
$('#choose').onclick=()=>toggleShelf();
$('#dialog').onclick=e=>{
  if(e.target!==$('#dialog'))return;
  const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
};
