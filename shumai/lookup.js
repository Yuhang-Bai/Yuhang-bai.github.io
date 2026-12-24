'use strict';
const lookup=$('#lookup'),selectionTool=$('#selectionTool');
let lookupAnchor=null,lookupFrames=[],markedText=null,positionFrame=0;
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
  const r=lookupFrames[0]?.selectionRect||(lookupAnchor?.isConnected?lookupAnchor:$('#dictionary')).getBoundingClientRect();
  const width=Math.min(438,innerWidth-36),mid=r.left+r.width/2;
  const x=Math.max(18,Math.min(innerWidth-width-18,mid-width/2));
  lookup.style.setProperty('--cardW',width+'px');
  lookup.style.setProperty('--cardX',x+'px');
  const above=r.top>=innerHeight-r.bottom;
  const room=above?r.top:innerHeight-r.bottom;
  lookup.style.setProperty('--cardH',Math.min(565,Math.max(146,room-33))+'px');
  const y=above?r.top-lookup.offsetHeight-13:r.bottom+13;
  lookup.style.setProperty('--cardY',Math.max(10,Math.min(innerHeight-lookup.offsetHeight-10,y))+'px');
  lookup.style.setProperty('--pointerX',Math.max(20,Math.min(width-20,mid-x))+'px');
  lookup.classList.toggle('below',!above);
}
function schedulePosition(){
  cancelAnimationFrame(positionFrame);positionFrame=requestAnimationFrame(lookupPosition);
}
window.addEventListener('resize',schedulePosition);
new ResizeObserver(schedulePosition).observe(lookup);
$('#reading').addEventListener('scroll',()=>{
  if(lookup.hidden)return;
  if(lookupFrames[0]?.selectionRect){closeLookup(false);return}
  if(lookupAnchor===$('#dictionary'))return;
  const pane=readingScroll().getBoundingClientRect(),pos=lookupAnchor?.getBoundingClientRect();
  if(!pos||pos.bottom<pane.top||pos.top>pane.bottom)closeLookup(false);
  else schedulePosition();
},true);
function startLookup(anchor,frame){
  const same=lookupAnchor===anchor&&!lookup.hidden;
  closeLookup(false);hidePeek();closePopups();
  if(same&&frame.ids&&!frame.selectionRect)return;
  lookupAnchor=anchor;anchor.setAttribute('aria-expanded','true');
  lookup.hidden=false;
  openFrame(frame);
  reveal(lookup,mobile()?20:6);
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
function whereFound(item){return item.page?'第 '+item.page+' 页':'第 '+item.line+' 行'}
function sourceTitle(item){
  if(item.origin==='inline')return '本文正文 · '+whereFound(item);
  return item.origin==='paper'?'本文定义':item.origin==='mine'?'我的释义':'通用释义';
}
function information(id){
  const n=byId.get(id);
  if(n)return {id,title:n.name||Paper.titleOf(n),origin:'paper',body:n.statement,n};
  return Glossary.get(id);
}
function noteHTML(body,own){
  return Paper.display(body).replace(/\\\[([\s\S]+?)\\\]/g,(_,s)=>'$$'+s+'$$').split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\(.+?\\\))/g).map((piece,i)=>{
    if(i%2===0)return termsHTML(piece,own);
    const block=piece.startsWith('$$');
    const start=piece.startsWith('$')&&!block?1:2;
    return mathMarkup(piece.slice(start,-start),block);
  }).join('');
}
function rowFor(item){
  return `<button class="lookupRow" data-lookup="${item.id}"><span>${esc(simpleMath(item.title))}</span><small>${item.origin==='paper'&&byId.has(item.id)?esc(Paper.titleOf(byId.get(item.id))):sourceTitle(item)}</small>${ico('right')}</button>`;
}
function passageHTML(found,owner){
  return found.map(p=>`<section class="excerpt"><small>${whereFound(p)}</small><div class="prose">${noteHTML(p.body,owner)}</div></section>`).join('');
}
function renderFrame(dir=1){
  const frame=lookupFrames.at(-1);
  if(!frame)return closeLookup();
  selectionTool.hidden=true;
  const {ids,edit,search}=frame,one=ids?.length===1?information(ids[0]):null;
  let title=one?sourceTitle(one):edit!==undefined?'个人词条':ids?'选择释义':'查找术语';
  let body='',footer='';
  $('.lookupTarget')?.classList.remove('lookupTarget');
  if(one){
    const {id,n}=one;
    const fromArticle=n||one.origin==='inline';
    const surface=one.names?.find(s=>/[a-zA-Z]/.test(s));
    if(n){
      $('.vertex[data-go="'+id+'"]')?.classList.add('lookupTarget');
      title='本文 · '+Paper.titleOf(n);
    }
    const aid=Glossary.explain(id);
    const personal=one.origin==='mine'?id:aid?.origin==='mine'?aid.id:null;
    const intro=aid?.body?noteHTML(aid.body,id):'';
    const formatted=n?partsHTML(n.bodyParts,n.id,true):noteHTML(one.body,id);
    // Explanations are reading views. Only the explicit original-file control shows TeX.
    body=`<h2>${inText(one.title)}</h2>${surface&&surface!==one.title?'<p class="englishTerm">'+esc(surface)+'</p>':''}`;
    if(intro){
      if(fromArticle)body+=`<div class="explainLabel">${personal?'我的释义':aid.showArticle?'直观理解':'通用解释'}</div>`;
      body+=`<div class="prose brief">${intro}</div>`;
    }
    if(!intro||n||formatted){
      const content=formatted||'<span class="muted">这条定义只有标题，可以补充自己的解释。</span>';
      if(intro)body+=`<details class="formal" ${aid.showArticle?'open':''}><summary>${ico('down')}${n?'本文定义':fromArticle?'正文中的说明':'数学定义'}</summary><div class="prose">${content}</div></details>`;
      else body+=`<div class="prose">${content}</div>`;
    }
    if(!fromArticle&&one.origin==='basic'){
      if(one.title==='robustly matchable'){
        body+=`<div class="termSources"><small>不同用法的例子</small>
          <a href="https://doi.org/10.1002/rsa.21102" target="_blank" rel="noopener noreferrer">删点与完美匹配 · Gould 和 Kelly，定义 4.2 ↗</a>
          <a href="https://doi.org/10.1112/jlms.12561" target="_blank" rel="noopener noreferrer">顶点权重 · Lang 和 Sanhueza-Matamala，定义 1.6 ↗</a></div>`;
      }
      const found=Glossary.passages(one.title);
      if(found.length)body+=`<details class="formal"><summary>${ico('down')}本文中的用法</summary>${passageHTML(found,id)}</details>`;
    }
    if(n)footer=`<button class="lookupAction" data-go="${n.id}">${ico('network')}打开节点</button>`;
    if(personal){
      footer+=`<button data-lu="change" data-personal="${personal}">${ico('pen')}编辑</button><button data-lu="delete" data-personal="${personal}">移除</button>`;
    }else if(!n||n.kind==='def')footer+=`<button data-lu="personal">${ico('pen')}补充释义</button>`;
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
    let timer;
    function match(){
      if(!query.isConnected)return;
      const key=query.value.trim();frame.search=key;
      const list=Glossary.search(key);
      const hits=key&&Glossary.byName(key);
      const found=key&&!hits.length?Glossary.passages(key):[];
      const box=$('#wordList');
      let html=list.map(rowFor).join('');
      if(found.length){
        const label=`<div class="contextCaption">本文相关段落 <small>仅供核对用法</small></div>`;
        html+=label+passageHTML(found);
      }
      box.innerHTML=html||'<p class="muted">这篇文章和内置词典都没找到该术语。试试更短的词组，或补充自己的释义。</p>';
      box.scrollTop=0;
      if(found.length)typeset(box);
      schedulePosition();
    }
    query.oninput=()=>{frame.search=query.value;clearTimeout(timer);timer=setTimeout(match,105)};
    match();
    query.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){clearTimeout(timer);match();$('#wordList .lookupRow')?.click()}};
    if(!query.value||!frame.selectionRect)query.focus({preventScroll:true});
  }else if($('#saveEntry')){
    $('#saveEntry').onsubmit=e=>{
      e.preventDefault();
      const term=$('#entryKey').value.trim(),body=$('#entryBody').value.trim();
      const error=$('#saveEntry .error');
      let note='';
      if(!term||!body)note='请填写名词和释义。';
      if(term.includes('$')||term.includes('\n'))note='名词请用普通文字，公式可以写在释义里。';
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
  const y=readingScroll().scrollTop,proofOpen=$('#proof')?.open;
  closeLookup(false);Glossary.rebuild(nodes,article.glossary,article.text);
  renderReader(proofOpen);
  readingScroll().scrollTop=y;remember();
}
lookup.addEventListener('click',e=>{
  const btn=e.target.closest('[data-lu]');if(!btn)return;
  const frame=lookupFrames.at(-1),id=btn.dataset.personal||frame.ids?.[0];
  switch(btn.dataset.lu){
    case 'back':lookupBack();break;
    case 'close':closeLookup();break;
    case 'add':openFrame({edit:-1,term:frame.search||''});break;
    case 'personal':openFrame({edit:-1,term:information(id).title});break;
    case 'change':openFrame({edit:Number(id.slice(1))});break;
    case 'delete':btn.dataset.lu='confirm';btn.textContent='确认移除';break;
    case 'confirm':article.glossary.splice(Number(id.slice(1)),1);refreshGlossary();notify('已移除个人释义');break;
  }
});
// Chromium suppresses native drag selection starting inside a focusable button.
// Temporarily remove the tab stop only during the mouse gesture.
let mouseWord=null;
function restoreWord(){
  if(mouseWord?.isConnected)mouseWord.tabIndex=0;
  mouseWord=null;
}
document.addEventListener('pointerdown',e=>{
  restoreWord();
  if(e.pointerType!=='mouse'||e.button!==0)return;
  mouseWord=e.target.closest('.word[role=button]');
  mouseWord?.removeAttribute('tabindex');
},true);
window.addEventListener('pointerup',restoreWord,true);
window.addEventListener('pointercancel',restoreWord,true);
window.addEventListener('blur',restoreWord);
document.addEventListener('keydown',e=>{
  const word=e.target.closest('.word[role=button]');
  if(word&&(e.key==='Enter'||e.key===' ')){
    e.preventDefault();if(!e.repeat)word.click();
  }
});
function readerSelection(){
  const sel=getSelection();
  if(!sel?.rangeCount||sel.isCollapsed||$('#dialog').open)return;
  const range=sel.getRangeAt(0),container=range.commonAncestorContainer;
  const el=container.nodeType===1?container:container.parentElement;
  if(!el?.closest('#reader .prose,#lookup .prose,#nodeTitle'))return;
  const text=Paper.typography(sel.toString()).replace(/\s+/g,' ').trim();
  if(!text||text.length>120)return;
  const rect=range.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  return {text,rect,inCard:lookup.contains(el)};
}
function searchSelection(mark){
  const ids=Glossary.byName(mark.text);
  const frame=ids.length?{ids}:{search:mark.text};
  selectionTool.hidden=true;markedText=null;
  getSelection()?.removeAllRanges();
  if(mark.inCard&&!lookup.hidden)openFrame(frame);
  else startLookup($('#dictionary'),{...frame,selectionRect:mark.rect});
}
$('#dictionary').onclick=()=>{
  const mark=readerSelection()||markedText;
  if(mark)searchSelection(mark);else startLookup($('#dictionary'),{search:''});
};
document.addEventListener('click',e=>{
  const word=e.target.closest('[data-lookup]');
  if(!word)return;
  if(e.detail&&readerSelection())return;
  const ids=word.dataset.lookup.split(',').filter(id=>information(id));
  if(!ids.length)return;
  if(lookup.contains(word))openFrame({ids});
  else startLookup(word,{ids});
});
document.addEventListener('pointerdown',e=>{
  if(selectionTool.contains(e.target))return;
  markedText=$('#dictionary').contains(e.target)?readerSelection():null;
  if(!lookup.hidden&&!lookup.contains(e.target)&&!lookupAnchor?.contains(e.target))closeLookup(false);
  selectionTool.hidden=true;
},true);
function checkSelection(){
  markedText=readerSelection();
  if(!markedText){selectionTool.hidden=true;return}
  const {rect}=markedText;
  selectionTool.hidden=false;
  const y=rect.top>=70?rect.top-46:rect.bottom+7;
  selectionTool.style.top=Math.min(innerHeight-43,Math.max(8,y))+'px';
  selectionTool.style.left=Math.max(10,Math.min(innerWidth-112,rect.x+rect.width/2-47))+'px';
}
document.addEventListener('pointerup',e=>{
  if(selectionTool.contains(e.target)||$('#dictionary').contains(e.target))return;
  requestAnimationFrame(checkSelection);
});
document.addEventListener('keyup',e=>{if(e.shiftKey&&e.key.startsWith('Arrow'))checkSelection()});
for(const el of [$('#reading'),lookup])el.addEventListener('scroll',()=>{selectionTool.hidden=true;markedText=null},true);
selectionTool.onpointerdown=e=>e.preventDefault();
selectionTool.onclick=()=>{const mark=markedText||readerSelection();if(mark)searchSelection(mark)};
