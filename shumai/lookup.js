'use strict';
const lookup=$('#lookup'),selectionTool=$('#selectionTool');
let lookupAnchor=null,lookupFrames=[],selectedPhrase='',positionFrame=0;
function closeLookup(restore=true){
  cancelAnimationFrame(positionFrame);
  lookup.hidden=true;lookupFrames=[];selectionTool.hidden=true;
  if(lookupAnchor){
    lookupAnchor.setAttribute('aria-expanded','false');
    if(restore&&lookupAnchor.isConnected)lookupAnchor.focus({preventScroll:true});
  }
  lookupAnchor=null;
  $('.lookupTarget')?.classList.remove('lookupTarget');
  lookup.replaceChildren();
}
function lookupPosition(){
  if(lookup.hidden||mobile())return;
  const pane=$('#detail').getBoundingClientRect();
  const r=(lookupAnchor?.isConnected?lookupAnchor:$('#dictionary')).getBoundingClientRect();
  const width=Math.min(393,Math.max(318,pane.x-48));
  const x=Math.max(14,pane.x-width-16);
  lookup.style.setProperty('--cardW',width+'px');
  lookup.style.setProperty('--cardX',x+'px');
  const mid=r.top+r.height/2;
  const top=Math.min(innerHeight-lookup.offsetHeight-18,Math.max(78,mid-68));
  lookup.style.setProperty('--cardY',Math.max(12,top)+'px');
  lookup.style.setProperty('--pointerY',Math.max(25,Math.min(lookup.offsetHeight-25,mid-top))+'px');
}
function schedulePosition(){
  cancelAnimationFrame(positionFrame);positionFrame=requestAnimationFrame(lookupPosition);
}
window.addEventListener('resize',schedulePosition);
new ResizeObserver(schedulePosition).observe(lookup);
$('#reader').addEventListener('scroll',()=>{
  if(lookup.hidden||lookupAnchor===$('#dictionary'))return;
  const pane=$('#reader').getBoundingClientRect(),pos=lookupAnchor?.getBoundingClientRect();
  if(!pos||pos.bottom<pane.top||pos.top>pane.bottom)closeLookup(false);
  else schedulePosition();
});
function startLookup(anchor,frame){
  const same=lookupAnchor===anchor&&!lookup.hidden;
  closeLookup(false);hidePeek();closePopups();
  if(same&&frame.ids)return;
  lookupAnchor=anchor;anchor.setAttribute('aria-expanded','true');
  lookup.hidden=false;
  openFrame(frame);
  reveal(lookup,mobile()?24:12,mobile()?'Y':'X');
}
function openFrame(frame){
  if(lookupFrames.length)lookupFrames.at(-1).top=$('.lookupBody',lookup)?.scrollTop||0;
  const prior=frame.ids?.length===1?lookupFrames.findIndex(f=>f.ids?.length===1&&frame.ids[0]===f.ids[0]):-1;
  if(prior>=0)lookupFrames.length=prior+1;
  else lookupFrames.push(frame);
  renderFrame();
}
function lookupBack(){
  if(lookupFrames.length<=1){closeLookup();return}
  lookupFrames.pop();renderFrame(-1);
}
function handleLookupKey(event){
  if(event.key==='Escape'||(event.altKey&&event.key==='ArrowLeft')){
    event.preventDefault();
    if(event.key==='Escape')closeLookup();else lookupBack();
    return true;
  }
  if(event.altKey&&event.key==='ArrowRight')return true;
  return lookup.contains(event.target)&&event.target.matches('input,textarea');
}
function sourceTitle(item){
  return item.origin==='paper'?'本文定义':item.origin==='mine'?'我的释义':'通用释义';
}
function information(id){
  const n=byId.get(id);
  if(n)return {id,title:n.name||Paper.titleOf(n),origin:'paper',body:n.statement,n};
  return Glossary.get(id);
}
function noteHTML(body,own){
  return body.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\(.+?\\\))/g).map((piece,i)=>{
    if(i%2===0)return termsHTML(piece,own);
    const block=piece.startsWith('$$');
    const start=piece.startsWith('$')&&!block?1:2;
    return mathMarkup(piece.slice(start,-start),block);
  }).join('');
}
function rowFor(item){
  return `<button class="lookupRow" data-lookup="${item.id}"><span>${esc(simpleMath(item.title))}</span><small>${item.origin==='paper'&&byId.has(item.id)?esc(Paper.titleOf(byId.get(item.id))):sourceTitle(item)}</small>${ico('right')}</button>`;
}
function renderFrame(dir=1){
  const frame=lookupFrames.at(-1);
  if(!frame)return closeLookup();
  const {ids,edit,search}=frame,one=ids?.length===1?information(ids[0]):null;
  let title=one?sourceTitle(one):edit!==undefined?'个人词条':ids?'选择释义':'查找术语';
  let body='',footer='';
  $('.lookupTarget')?.classList.remove('lookupTarget');
  if(one){
    const {id,n}=one;
    const surface=one.names?.find(s=>/[a-zA-Z]/.test(s));
    if(n){
      $('.vertex[data-go="'+id+'"]')?.classList.add('lookupTarget');
      title='本文 · '+Paper.titleOf(n);
    }
    body=`<h2>${inText(one.title)}</h2>${surface&&surface!==one.title?'<p class="englishTerm">'+esc(surface)+'</p>':''}
      <div class="prose">${n?partsHTML(n.bodyParts,n.id)||'<span class="muted">此节点只有标题，可查看原文。</span>':noteHTML(one.body,id)}</div>`;
    if(n)footer=`<button class="lookupAction" data-go="${n.id}">${ico('network')}打开节点</button><button data-lu="source">${ico('paper')}定位原文</button>`;
    else if(one.origin==='mine')footer=`<button data-lu="change">${ico('pen')}编辑释义</button><button data-lu="delete">${ico('trash')}移除</button>`;
    else footer=`<button data-lu="personal">${ico('pen')}补充我的释义</button>`;
    footer+=`<button class="returnText" data-lu="close">回到正文</button>`;
  }else if(ids){
    body=ids.map(information).filter(Boolean).map(rowFor).join('');
  }else if(edit!==undefined){
    const old=article.glossary?.[edit];
    body=`<form id="saveEntry">
      <label for="entryKey">名词</label><input class="field" id="entryKey" maxlength="80" required value="${esc(old?.term??frame.term)}">
      <label for="entryBody">释义</label><textarea class="field" id="entryBody" maxlength="6000" rows="5" required placeholder="写下这个名词的含义，支持 $…$ 公式。">${esc(old?.body??'')}</textarea>
      <p class="hint">保存在当前文章中，今后点击这个名词就能查看。</p>
      <div class="error" hidden></div>
      <button type="submit" class="mainBtn">保存释义</button>
    </form>`;
  }else{
    body=`<div class="lookupSearch">${ico('search')}<input id="lookupField" aria-label="查找术语" type="search" autocomplete="off" placeholder="输入中英文名词" value="${esc(search)}"></div><div id="wordList"></div>`;
    footer=`<button class="lookupAction" data-lu="add">${ico('plus')}补充释义</button>`;
  }
  lookup.innerHTML=`<div class="lookupNav"><button class="ico" data-lu="back" title="返回上一条" aria-label="返回上一条" ${lookupFrames.length<2?'hidden':''}>${ico('left')}</button>
    <div tabindex="-1" id="lookupLabel">${ico('dictionary')}${esc(title)}</div>
    <button class="ico" data-lu="close" aria-label="关闭释义">${ico('x')}</button></div>
    <div class="lookupBody">${body}</div>${footer?'<div class="lookupFoot">'+footer+'</div>':''}`;
  typeset(lookup);lookupPosition();
  if(lookupFrames.length>1||dir===-1)reveal($('.lookupBody'),dir*9,'X');
  if($('#lookupField')){
    const query=$('#lookupField');
    function match(){
      const key=query.value.trim().toLowerCase();frame.search=query.value;
      const exact=Glossary.byName(key);
      const list=Glossary.list().filter(w=>exact.includes(w.id)||w.names.some(n=>n.toLowerCase().includes(key)));
      list.sort((a,b)=>Number(exact.includes(b.id))-Number(exact.includes(a.id)));
      $('#wordList').innerHTML=list.map(rowFor).join('')||'<p class="muted">没有找到对应释义。你可以用下方按钮补充。</p>';
    }
    query.oninput=match;match();
    query.onkeydown=e=>{if(e.key==='Enter')$('#wordList button')?.click()};
    if(!mobile()||!query.value)query.focus({preventScroll:true});
  }else if($('#saveEntry')){
    $('#saveEntry').onsubmit=e=>{
      e.preventDefault();
      const term=$('#entryKey').value.trim(),body=$('#entryBody').value.trim();
      const error=$('#saveEntry .error');
      let note='';
      if(!term||!body)note='请填写名词和释义。';
      if(term.includes('$')||term.includes('\n'))note='名词请用普通文字，公式可以写在释义里。';
      if(Glossary.byName(term).some(id=>id.startsWith('n')))note='本文已有此定义。可在节点详情中打开原文进行修改。';
      if((article.glossary||[]).some((t,i)=>i!==edit&&t.term.toLowerCase()===term.toLowerCase()))note='已保存过该词，请直接编辑它。';
      if(note){error.textContent=note;error.hidden=false;return}
      article.glossary??=[];
      if(edit<0)article.glossary.push({term,body});else article.glossary[edit]={term,body};
      refreshGlossary();
      notify('已保存「'+term+'」的释义');
    };
    $(frame.term||frame.edit!==-1?'#entryBody':'#entryKey').focus({preventScroll:true});
  }else $('#lookupLabel').focus({preventScroll:true});
  $('.lookupBody').scrollTop=frame.top||0;
}
function refreshGlossary(){
  const y=$('#reader').scrollTop,proofOpen=$('#proof')?.open;
  closeLookup(false);Glossary.rebuild(nodes,article.glossary);
  renderReader(proofOpen);
  $('#reader').scrollTop=y;remember();
}
lookup.addEventListener('click',e=>{
  const btn=e.target.closest('[data-lu]');if(!btn)return;
  const frame=lookupFrames.at(-1),id=frame.ids?.[0];
  switch(btn.dataset.lu){
    case 'back':lookupBack();break;
    case 'close':closeLookup();break;
    case 'source':visit(id);showSource(active().line);break;
    case 'add':openFrame({edit:-1,term:frame.search||''});break;
    case 'personal':openFrame({edit:-1,term:information(id).title});break;
    case 'change':openFrame({edit:Number(id.slice(1))});break;
    case 'delete':btn.dataset.lu='confirm';btn.textContent='确认移除';break;
    case 'confirm':article.glossary.splice(Number(id.slice(1)),1);refreshGlossary();notify('已移除个人释义');break;
  }
});
$('#dictionary').onclick=()=>startLookup($('#dictionary'),{search:''});
document.addEventListener('click',e=>{
  const word=e.target.closest('[data-lookup]');
  if(!word)return;
  const ids=word.dataset.lookup.split(',').filter(id=>information(id));
  if(!ids.length)return;
  if(lookup.contains(word))openFrame({ids});
  else startLookup(word,{ids});
});
document.addEventListener('pointerdown',e=>{
  if(!lookup.hidden&&!lookup.contains(e.target)&&!lookupAnchor?.contains(e.target))closeLookup(false);
  if(!selectionTool.contains(e.target))selectionTool.hidden=true;
},true);
function checkSelection(){
  const selection=getSelection();
  if(!selection?.rangeCount||selection.isCollapsed||!lookup.hidden||$('#dialog').open)return;
  const range=selection.getRangeAt(0),container=range.commonAncestorContainer;
  const el=container.nodeType===1?container:container.parentElement;
  const text=selection.toString().trim();
  if(!el?.closest('#reader .prose')||!text||text.length>80||/[\r\n]/.test(text))return;
  const rect=range.getBoundingClientRect();
  selectedPhrase=text;
  selectionTool.hidden=false;
  selectionTool.style.top=Math.max(65,rect.top-46)+'px';
  selectionTool.style.left=Math.max(10,Math.min(innerWidth-112,rect.x+rect.width/2-47))+'px';
}
$('#reader').addEventListener('pointerup',()=>requestAnimationFrame(checkSelection));
$('#reader').addEventListener('keyup',checkSelection);
$('#reader').addEventListener('scroll',()=>selectionTool.hidden=true);
selectionTool.onpointerdown=e=>e.preventDefault();
selectionTool.onclick=()=>{
  const ids=Glossary.byName(selectedPhrase);getSelection().removeAllRanges();
  startLookup($('#dictionary'),ids.length?{ids}:{search:selectedPhrase});
};
