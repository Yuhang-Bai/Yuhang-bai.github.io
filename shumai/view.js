'use strict';
const graph=$('#graph'),world=$('#world');
let view={x:0,y:0,z:1},layout,visible=[],autoFit=true;
const drawn={...view};
let nextFrame=0,lastFrame=0,ready=false,byEndpoint=new Map(),longEdges=[];
let pendingMove=null,moveFrame=0;
let gridCols=0,gridStart=0,gridSize=1,gridData=[],minZoom=.04;
let refreshMap=false,automatic=true, nearPage={deps:0,used:0},pageRoot='',pageSize=0;
function setView(){
  graph.hidden=mode!=='graph';$('#list').hidden=!graph.hidden;
  $('.zoom').hidden=graph.hidden;
  $('#focus').hidden=graph.hidden;
  for(const b of $$('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode);
  drawGraph();
  if(mode==='list'){reveal($('#list'));$('#list').scrollTop=0}
}
function updatePager(){
  const idx=nodes.indexOf(active());
  $('#nodeIndex').innerHTML=`<b>${idx+1}</b><span>/</span>${nodes.length}`;
  $('#prevNode').disabled=idx<=0;$('#nextNode').disabled=idx>=nodes.length-1;
  $('#prevNode').title=idx>0?'上一项 · '+simpleMath(keyTitle(nodes[idx-1])):'已到第一项';
  $('#nextNode').title=idx<nodes.length-1?'下一项 · '+simpleMath(keyTitle(nodes[idx+1])):'已到最后一项';
}
function stepNode(step){
  const n=nodes[nodes.indexOf(active())+step];
  if(n)visit(n.id);
}
$('#prevNode').onclick=()=>stepNode(-1);
$('#nextNode').onclick=()=>stepNode(1);
$('#nodeIndex').onclick=()=>{if(mode==='list')$('#list [aria-current=true]')?.scrollIntoView({block:'center'});else locateCurrent(true)};
function region(){
  const top=mobile()?56:54,bottom=mobile()?49:44;
  return {w:graph.clientWidth,h:Math.max(84,graph.clientHeight-top-bottom),top};
}
function arrange(ns,local=false){
  const area=region();
  return AtlasGraph.layout(ns,{width:area.w,height:area.h,vertical:mobile(),anchor:local?current:null,grid:gridCols,hideTermEdges:true});
}
function scaleFor(lay){
  const a=region(),b=AtlasGraph.bounds(lay.coords);
  return Math.max(.0001,Math.min((a.w-(mobile()?22:54))/b.w,(a.h-(mobile()?8:0))/b.h,1));
}
function gridPage(candidates){
  const area=region(),{W,H}=arrange([]),gap=mobile()?18:28;
  gridCols=Math.max(1,Math.floor((area.w-(mobile()?20:52)+gap)/(W+gap)));
  const rows=Math.max(1,Math.floor((area.h+11)/(H+20)));
  gridSize=rows*gridCols;gridData=candidates;
  const index=Math.max(0,candidates.indexOf(active()));
  const page=Math.floor(index/gridSize),count=Math.ceil(candidates.length/gridSize);
  gridStart=page*gridSize;
  if(count>1){
    $('#nearPages').innerHTML=`<div class="sidePager"><button aria-label="上一页节点" data-side="grid" data-delta="-1" ${page?'':'disabled'}>${ico('left')}</button><span>第 ${page+1} / ${count} 页</span><button aria-label="下一页节点" data-side="grid" data-delta="1" ${page+1<count?'':'disabled'}>${ico('right')}</button></div>`;
    $('#nearPages').hidden=false;
  }
  return candidates.slice(gridStart,gridStart+gridSize);
}
function neighborhood(candidates){
  const area=region(),allowed=new Set(candidates.map(n=>n.id)),seen=new Set([current]);
  const limit=mobile()?(area.w>=320?2:1):Math.max(1,Math.min(6,Math.floor((area.h+11)/(area.h<293?87:95))));
  if(pageRoot!==current||pageSize!==limit){nearPage={deps:0,used:0};pageRoot=current;pageSize=limit}
  const selection=[active()],pages=[];
  for(const k of ['deps','used']){
    const ids=active()[k].map(e=>e.id).filter(id=>allowed.has(id)&&!seen.has(id));
    ids.forEach(id=>seen.add(id));
    const count=Math.max(1,Math.ceil(ids.length/limit));
    const pg=nearPage[k]=Math.max(0,Math.min(count-1,nearPage[k]));
    if(count>1){
      const title=k==='deps'?'前置':'引用';
      pages.push(`<div class="sidePager"><button aria-label="上一页${title}" data-side="${k}" data-delta="-1" ${pg?'':'disabled'}>${ico('left')}</button><span>${title} ${pg+1}/${count}</span><button aria-label="下一页${title}" data-side="${k}" data-delta="1" ${pg+1<count?'':'disabled'}>${ico('right')}</button></div>`);
    }
    selection.push(...ids.slice(pg*limit,(pg+1)*limit).map(id=>byId.get(id)));
  }
  $('#nearPages').innerHTML=pages.join('');
  $('#nearPages').hidden=!pages.length;
  return selection;
}
$('#nearPages').onclick=e=>{
  const b=e.target.closest('[data-side]');if(!b)return;
  if(b.dataset.side==='grid'){
    const n=gridData[gridStart+gridSize*Number(b.dataset.delta)];
    if(n)visit(n.id);
  }else{nearPage[b.dataset.side]+=Number(b.dataset.delta);drawGraph()}
};
function originMark(n){
  if(!n.origin||n.origin==='unknown')return '';
  return `<span class="originMark ${n.origin}" title="${esc(n.originEvidence)}">${Paper.originLabel(n)}</span>`;
}
function vertexHTML(n){
  const label=Paper.titleOf(n),width=layout.coords.get(n.id).w;
  const mark=`<span class="kindMark">${ico(n.kind)}</span>`;
  const check=`<span class="vread">${ico('checked')}</span>`;
  // Use actual definition names. Never substitute an excerpt from the statement.
  const term=n.kind==='def'&&n.name&&wordLength(n.name)<=(width-60)/9?n.name:'';
  const wrap=term&&wordLength(term)>(width-(innerWidth<=960?28:79))/16;
  const contents=term?
    `<span class="vhead">${esc(label)}${check}</span><strong>${inText(term)}</strong>`:
    `<strong>${esc(label)}</strong>${originMark(n)}${check}`;
  const variant=term?(wrap?'longNode':''):'resultNode'+(wordLength(label)>(width-126)/16?' longNumber':'');
  const a11y=[label,term?simpleMath(term):'',n.kind==='def'?'':Paper.originLabel(n)].filter(Boolean).join(' · ');
  const c=layout.coords.get(n.id);
  return `<button data-go="${n.id}" class="vertex ${n.kind}" style="transform:translate3d(${c.x}px,${c.y}px,0) translate(-50%,-50%)" aria-label="${esc(a11y)}"><span class="nodeCard ${variant}">${mark}${contents}</span></button>`;
}
function drawGraph(animate=true){
  finishMove();closeLookup(false);updatePager();
  if(mode==='graph'&&desk.classList.contains('expanded')){refreshMap=true;return}
  refreshMap=false;
  const candidates=nodes.filter(n=>!hiddenKinds.has(n.kind));
  const kinds=[...new Set(nodes.map(n=>n.kind))];
  $('#legend').innerHTML=kinds.map(k=>`<button class="${k}" aria-pressed="${!hiddenKinds.has(k)}" data-filter="${k}" title="显示或隐藏${Paper.kinds[k][0]}"><i></i>${Paper.kinds[k][0]}</button>`).join('');
  $('#legend').classList.toggle('many',kinds.length>5);
  clearTrace();hidePeek();$('#overview').hidden=$('#nearPages').hidden=$('#focusNote').hidden=true;
  if(mode==='list'){visible=candidates;renderList();return}
  gridCols=0;gridData=[];
  const unlinked=nodes.every(n=>!n.deps.length);
  $('#focus').hidden=unlinked;
  if(unlinked)focusOnly=false;
  else if(automatic)focusOnly=candidates.length>20||scaleFor(arrange(candidates))<.88;
  if(focusOnly)hiddenKinds.delete(active().kind);
  $('#focus').setAttribute('aria-pressed',focusOnly);
  visible=unlinked?gridPage(candidates):focusOnly?neighborhood(candidates):candidates;
  if(focusOnly&&visible.length===1&&nodes.length>1){
    $('#focusNote').hidden=false;$('#resetFocus').textContent='暂无直接关联，查看全图';
  }
  layout=arrange(visible,focusOnly);minZoom=Math.min(.08,scaleFor(layout));
  const vertices=$('#vertices');
  vertices.style.setProperty('--nodeW',layout.W+'px');vertices.style.setProperty('--nodeH',layout.H+'px');
  vertices.innerHTML=visible.map(vertexHTML).join('');
  if(visible.length<130)typeset(vertices);
  $('#paths').innerHTML=layout.edges.map(e=>`<path data-from="${e.from}" data-to="${e.to}" class="wire ${e.kind}" d="${AtlasGraph.connect(e,layout.coords)}"/>`).join('');
  const paths=$('#paths').children;
  byEndpoint=new Map(visible.map(n=>[n.id,[]]));longEdges=[];
  layout.edges.forEach((edge,i)=>{
    const item={edge,path:paths[i]};
    byEndpoint.get(edge.from).push(item);byEndpoint.get(edge.to).push(item);
    if(edge.b.r-edge.a.r>1)longEdges.push(item);
  });
  highlight();fit(false,false);
  if(animate&&!lowMotion.matches&&visible.length<36){
    for(const b of $$('.vertex'))reveal(b.firstElementChild,5);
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
  updatePhone();updatePager();drawMap();
}
function renderList(){
  const elem=$('#list');
  elem.innerHTML=`<div class="listSummary"><b>节点列表</b><span>${visible.length} 个节点 · 已读 ${visible.filter(n=>isRead(n.id)).length}</span></div>`+visible.map(n=>`<button class="listNode" data-go="${n.id}" aria-current="${n.id===current}">
    <div>${badge(n)}${n.name?'<b>'+esc(simpleMath(n.name))+'</b>':''}${originMark(n)}${isRead(n.id)?ico('checked'):''}</div>
    <p>${esc(simpleMath(n.statement))}</p><small>${n.deps.length} 个依赖项 · 被引用 ${n.used.length} 次</small></button>`).join('');
}
function paintCamera(){
  world.style.transform=`translate3d(${drawn.x}px,${drawn.y}px,0) scale(${drawn.z})`;
  const output=(drawn.z<.01?'<1':Math.round(drawn.z*100))+'%';
  if($('#percent').textContent!==output)$('#percent').textContent=output;
  updateWindow();$('#minus').disabled=view.z<=minZoom;$('#plus').disabled=view.z>=2.4;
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
function fit(smooth=true,overview=true){
  if(graph.hidden||!layout)return;
  const area=region(),b=AtlasGraph.bounds(layout.coords);
  if(!area.w)return;
  const z=scaleFor(layout);
  const center=!overview&&z<.88&&layout.coords.get(current);
  view.z=center?1:z;
  const target=center||b;
  view.x=Math.round(area.w/2-target.x*view.z);view.y=Math.round(area.top+area.h/2-target.y*view.z);
  autoFit=true;applyTransform(smooth);
}
function locateCurrent(force=false){
  if(!layout||mode!=='graph')return;
  if(desk.classList.contains('expanded')){refreshMap=true;return}
  const c=layout.coords.get(current);if(!c)return;
  const a=region(),x=view.x+c.x*view.z,y=view.y+c.y*view.z;
  const dx=(c.w/2+10)*view.z,dy=(c.h/2+5)*view.z;
  if(force||x<dx||x>a.w-dx||y<a.top+dy||y>a.top+a.h-dy||view.z<.85){
    view.z=Math.max(view.z,1);
    view.x=Math.round(a.w/2-c.x*view.z);view.y=Math.round(a.top+a.h/2-c.y*view.z);
    applyTransform(true);autoFit=false;
  }
}
function zoomAt(z,x=graph.clientWidth/2,y=graph.clientHeight/2){
  z=Math.max(minZoom,Math.min(2.4,z));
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
  else if(focusOnly&&mode==='graph'&&active().kind===k){notify('关联视图会保留当前节点');return}
  else if(visible.every(n=>n.kind===k)){notify('请至少保留一种可见节点');return}
  else hiddenKinds.add(k);
  drawGraph();
};
$('#focus').onclick=$('#resetFocus').onclick=()=>{automatic=false;focusOnly=!focusOnly;nearPage={deps:0,used:0};hiddenKinds.clear();drawGraph()};
graph.addEventListener('wheel',e=>{
  e.preventDefault();hidePeek();clearTrace();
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
  hidePeek();clearTrace();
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
  if(drag?.id&&ignoreClick)drawMap();
  touches.delete(e.pointerId);if(touches.size<2)pinch=null;
  if(drag?.ptr===e.pointerId)drag=null;
  graph.classList.remove('dragging');
}
window.addEventListener('pointerup',stopPointer);window.addEventListener('pointercancel',stopPointer);
graph.addEventListener('click',e=>{if(ignoreClick&&e.detail){e.stopPropagation();ignoreClick=false}},true);
graph.addEventListener('dblclick',e=>{if(!e.target.closest('button'))drawGraph()});
let resizeTimer,dimensions='';
new ResizeObserver(()=>{
  if(!nodes.length||mode!=='graph'||!graph.clientWidth)return;
  const latest=graph.clientWidth+'x'+graph.clientHeight;
  if(dimensions===latest)return;
  dimensions=latest;if(mapData)mapData.area=region();
  clearTimeout(resizeTimer);
  if(!autoFit)locateCurrent();else fit(false,false);
  resizeTimer=setTimeout(()=>{
    if(!$('#lookup').hidden||!nodes.length||mode!=='graph'||!graph.clientWidth||document.body.classList.contains('resizing'))return;
    if(autoFit||layout?.vertical!==mobile())drawGraph(false);
  },130);
}).observe(graph);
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
    `<button class="searchResult" data-go="${n.id}">${badge(n)}<span>${esc(simpleMath(n.name))}</span>${originMark(n)}${isRead(n.id)?ico('checked'):''}</button>`).join('')+(matches.length?'':'<p class="muted">没有找到匹配的节点</p>');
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

// Keep a navigable overview for a large full graph without changing its text scale.
const mini=$('#miniature'),mapFrame=$('#overview'),mapBox=$('#viewportBox');
let mapData=null,mapPointer=null,traced=[];
function drawMap(){
  mapFrame.hidden=mode!=='graph'||!layout||focusOnly||!!gridCols||mobile()||scaleFor(layout)>=.88;
  if(mapFrame.hidden){mapData=null;return}
  const b=AtlasGraph.bounds(layout.coords);
  const sx=460/b.w,sy=56/b.h;
  const x0=b.x-b.w/2,y0=b.y-b.h/2;
  mapData={x0,y0,sx,sy,b,area:region()};
  const ctx=mini.getContext('2d');
  ctx.clearRect(0,0,468,64);
  for(const [id,c] of layout.coords){
    if(id===current)continue;
    ctx.fillStyle='#8697b4';
    ctx.fillRect(4+(c.x-c.w/2-x0)*sx,4+(c.y-c.h/2-y0)*sy,Math.max(1.7,c.w*sx),Math.max(1.5,c.h*sy));
  }
  const c=layout.coords.get(current);
  if(c){
    const w=Math.max(5,c.w*sx),h=Math.max(5,c.h*sy);
    ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--purple').trim();
    ctx.fillRect(4+(c.x-x0)*sx-w/2,4+(c.y-y0)*sy-h/2,w,h);
  }
  updateWindow();
}
function updateWindow(){
  if(!mapData||mapFrame.hidden)return;
  const {x0,y0,sx,sy,area:a}=mapData,{x,y,z}=drawn;
  const clamp=(v,max)=>Math.max(0,Math.min(max,v));
  const left=clamp((-x/z-x0)*sx,456),top=clamp(((a.top-y)/z-y0)*sy,52);
  const right=clamp(((a.w-x)/z-x0)*sx,460),bottom=clamp(((a.top+a.h-y)/z-y0)*sy,56);
  mapBox.style.cssText=`left:${100*(4+left)/468}%;top:${100*(4+top)/64}%;width:${100*Math.max(6,right-left)/468}%;height:${100*Math.max(6,bottom-top)/64}%`;
}
function panMap(e){
  if(!mapData||mapPointer!==e.pointerId)return;
  const {x0,y0,sx,sy,b}=mapData,r=mini.getBoundingClientRect(),a=region();
  const x=x0+Math.max(0,Math.min(b.w,((e.clientX-r.left)*468/r.width-4)/sx));
  const y=y0+Math.max(0,Math.min(b.h,((e.clientY-r.top)*64/r.height-4)/sy));
  view.z=Math.max(view.z,1);autoFit=false;
  view.x=Math.round(a.w/2-x*view.z);view.y=Math.round(a.top+a.h/2-y*view.z);
  applyTransform();
}
mini.onpointerdown=e=>{
  if(e.button!==0)return;
  hidePeek();mapPointer=e.pointerId;mini.setPointerCapture(e.pointerId);panMap(e);
};
mini.onpointermove=panMap;
mini.onlostpointercapture=()=>mapPointer=null;
function clearTrace(){
  graph.classList.remove('tracing');
  for(const path of traced)path.classList.remove('traced');
  traced=[];
}
graph.addEventListener('pointerover',e=>{
  const node=e.target.closest('.vertex');
  if(!node||node.contains(e.relatedTarget)||drag||e.pointerType!=='mouse'||focusOnly)return;
  clearTrace();
  const edges=byEndpoint.get(node.dataset.go);
  if(!edges?.length)return;
  graph.classList.add('tracing');
  traced=edges.map(it=>it.path);
  for(const path of traced)path.classList.add('traced');
});
graph.addEventListener('pointerout',e=>{
  const node=e.target.closest('.vertex');
  if(node&&!node.contains(e.relatedTarget))clearTrace();
});
