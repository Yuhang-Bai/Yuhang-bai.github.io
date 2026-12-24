'use strict';
const graph=$('#graph'),world=$('#world');
let view={x:0,y:0,z:1},layout,visible=[],autoFit=true;
const drawn={...view};
let nextFrame=0,lastFrame=0,ready=false,byEndpoint=new Map(),longEdges=[];
let pendingMove=null,moveFrame=0;
const art='<svg class="nodeArt" viewBox="0 0 136 82" aria-hidden="true">'+Array.from({length:13},(_,i)=>`<path d="M${i*4} 96 C 65 ${80-i*5}, 85 ${122-i*6}, 148 ${6-i*4}"/>`).join('')+'</svg>';
function setView(){
  graph.hidden=mode!=='graph';$('#list').hidden=!graph.hidden;
  $('.zoom').hidden=graph.hidden;
  for(const b of $$('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode);
  drawGraph();
  if(mode==='list'){reveal($('#list'));$('#list').scrollTop=0}
}
function drawGraph(){
  finishMove();closeLookup(false);
  const connected=new Set([current,...active().deps.map(d=>d.id),...active().used.map(d=>d.id)]);
  visible=nodes.filter(n=>!hiddenKinds.has(n.kind)&&(!focusOnly||connected.has(n.id)));
  $('#focus').setAttribute('aria-pressed',focusOnly);$('#focusNote').hidden=!focusOnly;
  $('#list').classList.toggle('filtered',focusOnly);
  const kinds=[...new Set(nodes.map(n=>n.kind))];
  $('#legend').innerHTML=kinds.map(k=>`<button class="${k}" aria-pressed="${!hiddenKinds.has(k)}" data-filter="${k}" title="显示或隐藏${Paper.kinds[k][0]}">${ico(k)}${Paper.kinds[k][0]}</button>`).join('');
  $('#legend').classList.toggle('many',kinds.length>5);
  if(mode!=='graph'){renderList();return}
  layout=AtlasGraph.layout(visible,innerWidth<=560,graph.clientHeight<745);
  $('#vertices').innerHTML=visible.map(n=>{
    const c=layout.coords.get(n.id);
    return `<button data-go="${n.id}" class="vertex ${n.kind}" style="transform:translate3d(${c.x}px,${c.y}px,0) translate(-50%,-50%)" aria-label="${esc(Paper.titleOf(n)+' '+keyTitle(n))}" title="${esc(keyTitle(n))}"><span class="nodeCard">${nodes.length<65?art:''}<span class="nodeIcon">${ico(n.kind)}</span><span class="nodeInfo"><span class="vhead">${esc(Paper.titleOf(n))}<span class="vread">${ico('checked')}</span></span><strong>${inText(keyTitle(n))}</strong></span></span></button>`;
  }).join('');
  if(visible.length<130)typeset($('#vertices'));
  $('#paths').innerHTML=layout.edges.map(e=>`<path data-from="${e.from}" data-to="${e.to}" class="wire ${e.kind}" d="${AtlasGraph.connect(e,layout.coords)}"/>`).join('');
  const paths=$('#paths').children;
  byEndpoint=new Map(visible.map(n=>[n.id,[]]));longEdges=[];
  layout.edges.forEach((edge,i)=>{
    const item={edge,path:paths[i]};
    byEndpoint.get(edge.from).push(item);byEndpoint.get(edge.to).push(item);
    if(edge.b.r-edge.a.r>1)longEdges.push(item);
  });
  highlight();fit(false);
  if(!lowMotion.matches&&visible.length<70){
    for(const b of $$('.vertex')){
      const row=layout.coords.get(b.dataset.go).r;
      b.firstElementChild.animate([{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:230,delay:Math.min(row*23,76),easing:'cubic-bezier(.2,.8,.25,1)',fill:'backwards'});
    }
  }
}
function highlight(){
  const related=new Set([current,...active().deps.map(d=>d.id),...active().used.map(d=>d.id)]);
  for(const b of $$('.vertex')){
    const id=b.dataset.go;
    b.setAttribute('aria-current',id===current);
    b.classList.toggle('read',isRead(id));
    b.classList.toggle('adjacent',related.has(id));
  }
  for(const wire of $$('.wire'))wire.classList.toggle('active',wire.dataset.from===current||wire.dataset.to===current);
  updatePhone();
}
function renderList(){
  const elem=$('#list');
  elem.innerHTML=`<div class="listSummary"><b>节点列表</b><span>${visible.length} 个节点 · 已读 ${visible.filter(n=>isRead(n.id)).length}</span></div>`+visible.map(n=>`<button class="listNode" data-go="${n.id}" aria-current="${n.id===current}">
    <div>${badge(n)}<b>${esc(simpleMath(keyTitle(n)))}</b>${isRead(n.id)?ico('checked'):''}</div>
    <p>${esc(simpleMath(n.statement))}</p><small>${n.deps.length} 个依赖项 · 被引用 ${n.used.length} 次</small></button>`).join('');
}
function paintCamera(){
  world.style.transform=`translate3d(${drawn.x}px,${drawn.y}px,0) scale(${drawn.z})`;
  const output=Math.round(drawn.z*100)+'%';
  if($('#percent').textContent!==output)$('#percent').textContent=output;
  $('#minus').disabled=view.z<=0.08;$('#plus').disabled=view.z>=2.4;
}
function animateCamera(now){
  const delta=lastFrame?Math.max(1,now-lastFrame):16;
  lastFrame=now;
  const amount=1-Math.exp(-delta/49);
  const settle=Math.abs(view.x-drawn.x)<.35&&Math.abs(view.y-drawn.y)<.35&&Math.abs(view.z-drawn.z)<.0006;
  for(const k of ['x','y','z'])drawn[k]=settle?view[k]:drawn[k]+(view[k]-drawn[k])*amount;
  paintCamera();
  nextFrame=settle?0:requestAnimationFrame(animateCamera);
  if(settle)lastFrame=0;
}
function applyTransform(smooth=false){
  if(smooth&&ready&&!lowMotion.matches){
    if(!nextFrame)nextFrame=requestAnimationFrame(animateCamera);
    return;
  }
  cancelAnimationFrame(nextFrame);nextFrame=lastFrame=0;
  ready=true;Object.assign(drawn,view);paintCamera();
}
function region(){
  const top=(focusOnly?115:76),bottom=mobile()?124:75;
  return {w:graph.clientWidth,h:graph.clientHeight-top-bottom,top};
}
function fit(smooth=true){
  if(graph.hidden||!layout)return;
  const area=region(),b=AtlasGraph.bounds(layout.coords);
  if(!area.w)return;
  const max=mobile()?1:1.16;
  view.z=Math.max(0.08,Math.min((area.w-(mobile()?26:78))/b.w,(area.h-(mobile()?12:38))/b.h,max));
  if(Math.abs(view.z-1)<0.04)view.z=1;
  view.x=area.w/2-b.x*view.z;view.y=area.top+area.h/2-b.y*view.z;
  autoFit=true;applyTransform(smooth);
}
function locateCurrent(){
  if(!layout||mode!=='graph')return;
  const c=layout.coords.get(current);if(!c)return;
  const area=region();
  const x=view.x+c.x*view.z,y=view.y+c.y*view.z;
  const minimum=mobile()?0.66:0.73;
  const half=innerWidth<=560?80:118;
  if(x<half*view.z||x>area.w-half*view.z||y<area.top+40*view.z||y>area.top+area.h-40*view.z||view.z<minimum){
    view.z=Math.max(view.z,minimum);
    view.x=area.w/2-c.x*view.z;view.y=area.top+area.h/2-c.y*view.z;
    applyTransform(true);autoFit=false;
  }
}
function zoomAt(z,x=graph.clientWidth/2,y=graph.clientHeight/2){
  z=Math.max(0.08,Math.min(2.4,z));
  const ratio=z/view.z;view.x=x-(x-view.x)*ratio;view.y=y-(y-view.y)*ratio;view.z=z;
  autoFit=false;applyTransform(!pinch);
}
$('#minus').onclick=()=>zoomAt(view.z/1.18);
$('#plus').onclick=()=>zoomAt(view.z*1.18);
$('#percent').onclick=()=>zoomAt(1);
$('#fit').onclick=()=>fit();
for(const b of $$('[data-mode]'))b.onclick=()=>{if(mode!==b.dataset.mode){mode=b.dataset.mode;setView()}};
$('#legend').onclick=e=>{
  const b=e.target.closest('[data-filter]');if(!b)return;
  const k=b.dataset.filter;
  if(hiddenKinds.has(k))hiddenKinds.delete(k);
  else if(visible.every(n=>n.kind===k)){notify('请至少保留一种可见节点');return}
  else hiddenKinds.add(k);
  drawGraph();
};
$('#focus').onclick=$('#resetFocus').onclick=()=>{focusOnly=!focusOnly;hiddenKinds.clear();drawGraph()};
graph.addEventListener('wheel',e=>{
  e.preventDefault();
  const r=graph.getBoundingClientRect();
  zoomAt(view.z*Math.exp(-Math.sign(e.deltaY)*Math.min(0.21,Math.abs(e.deltaY)*(e.ctrlKey?0.012:0.0014))),e.clientX-r.x,e.clientY-r.y);
},{passive:false});
let drag, pinch, ignoreClick=false;
const touches=new Map();
const pinchData=()=>{
  const [a,b]=[...touches.values()],r=graph.getBoundingClientRect();
  return {dist:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2-r.x,y:(a.y+b.y)/2-r.y};
};
graph.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(nextFrame){Object.assign(view,drawn);applyTransform()}
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  ignoreClick=false;
  if(touches.size===2){finishMove();pinch=pinchData();drag=null;return}
  const button=e.target.closest('.vertex'),id=button?.dataset.go;
  const origin=id?layout.coords.get(id):view;
  drag={id,button,sx:e.clientX,sy:e.clientY,x:origin.x,y:origin.y,ptr:e.pointerId};
});
function drawMove(){
  moveFrame=0;
  if(!pendingMove)return;
  const {handle,dx,dy}=pendingMove;pendingMove=null;
  if(!handle.id){
    view.x=handle.x+dx;view.y=handle.y+dy;
    Object.assign(drawn,view);paintCamera();
  }else{
    const c=layout.coords.get(handle.id);if(!c)return;
    c.x=handle.x+dx/view.z;c.y=handle.y+dy/view.z;
    handle.button.style.transform=`translate3d(${c.x}px,${c.y}px,0) translate(-50%,-50%)`;
    for(const {edge,path} of byEndpoint.get(handle.id))path.setAttribute('d',AtlasGraph.connect(edge,layout.coords));
  }
}
function finishMove(){
  if(moveFrame){cancelAnimationFrame(moveFrame);drawMove()}
}
window.addEventListener('pointermove',e=>{
  if(!touches.has(e.pointerId))return;
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&touches.size===2){
    const data=pinchData();
    if(pinch.dist>0)zoomAt(view.z*data.dist/pinch.dist,pinch.x,pinch.y);
    view.x+=data.x-pinch.x;view.y+=data.y-pinch.y;pinch=data;applyTransform();ignoreClick=true;return;
  }
  if(!drag||drag.ptr!==e.pointerId)return;
  const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
  if(!ignoreClick&&Math.hypot(dx,dy)<5)return;
  if(!ignoreClick)graph.setPointerCapture(e.pointerId);
  ignoreClick=true;autoFit=false;graph.classList.add('dragging');
  pendingMove={handle:drag,dx,dy};
  if(!moveFrame)moveFrame=requestAnimationFrame(drawMove);
});
function stopPointer(e){
  if(!touches.has(e.pointerId))return;
  finishMove();
  if(drag?.id&&ignoreClick)for(const {edge,path} of longEdges)path.setAttribute('d',AtlasGraph.connect(edge,layout.coords));
  touches.delete(e.pointerId);if(touches.size<2)pinch=null;
  if(drag?.ptr===e.pointerId)drag=null;
  graph.classList.remove('dragging');
}
window.addEventListener('pointerup',stopPointer);window.addEventListener('pointercancel',stopPointer);
graph.addEventListener('click',e=>{if(ignoreClick&&e.detail){e.stopPropagation();ignoreClick=false}},true);
graph.addEventListener('dblclick',e=>{if(!e.target.closest('button'))drawGraph()});
new ResizeObserver(()=>{if(nodes.length&&mode==='graph'){if(autoFit)fit();else locateCurrent()}}).observe(graph);
matchMedia('(max-width: 760px)').addEventListener('change',()=>{if(nodes.length){$('#detail').hidden=mobile();updatePhone();drawGraph()}});
for(const q of ['(max-width: 560px)','(max-height: 810px)'])matchMedia(q).addEventListener('change',()=>{if(nodes.length)drawGraph()});
const search=$('#search'),results=$('#results');
function clearSearch(){
  search.value='';$('#clearSearch').hidden=true;$('#searchBox kbd').hidden=false;results.hidden=true;
}
function searchList(){
  const q=search.value.trim().toLowerCase();
  $('#clearSearch').hidden=!q;$('#searchBox kbd').hidden=!!q;
  results.hidden=false;$('#shelf').hidden=true;
  const score=n=>[Paper.titleOf(n),n.name,n.num,n.labels.join(' '),n.aliases.join(' '),n.statement,n.proof].findIndex(v=>v.toLowerCase().includes(q));
  const matches=nodes.map(n=>[n,score(n)]).filter(([,s])=>s>=0).sort((a,b)=>a[1]-b[1]);
  results.innerHTML=`<div class="popupCaption">${q?'匹配结果':'全部节点'}<span>${matches.length}</span></div>`+matches.map(([n])=>
    `<button class="searchResult" data-go="${n.id}">${badge(n)}<span>${esc(simpleMath(keyTitle(n)))}</span>${isRead(n.id)?ico('checked'):''}</button>`).join('')+(matches.length?'':'<p class="muted">没有找到匹配的节点</p>');
  results.scrollTop=0;
}
$('#clearSearch').onclick=()=>{clearSearch();search.focus()};
search.oninput=search.onfocus=search.onclick=searchList;
search.onkeydown=e=>{
  if(e.key==='Enter'||e.key==='ArrowDown'){
    e.preventDefault();const first=$('[data-go]',results);if(!first)return;
    if(e.key==='Enter'){search.blur();first.click()}else first.focus();
  }
};
results.onkeydown=e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    const next=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling;
    if(next?.matches('button'))next.focus();else if(e.key==='ArrowUp')search.focus();
  }
};
