'use strict';
const divider=$('#divider'),desk=$('main');
let splitRatio=0,sliding=null;
const readingScroll=()=>mobile()?$('#reading'):$('#reader');
function setExpanded(on){
  if(desk.classList.contains('expanded')===on)return;
  closeLookup(false);hidePeek();
  desk.classList.toggle('expanded',on);
  const button=$('#expand');
  button.innerHTML=ico(on?'reduce':'expand');
  button.title=on?'返回图谱':'展开阅读';
  button.setAttribute('aria-label',button.title);
  button.setAttribute('aria-pressed',on);
  divider.hidden=on;
}
$('#expand').onclick=()=>setExpanded(!desk.classList.contains('expanded'));
function constrainSplit(ratio,save=false){
  const h=desk.clientHeight;
  const min=Math.min(.36,186/Math.max(h,1)),max=Math.max(.58,1-161/Math.max(h,1));
  splitRatio=ratio?Math.max(min,Math.min(max,ratio)):0;
  if(splitRatio)desk.style.setProperty('--readingHeight',splitRatio*100+'%');
  else desk.style.removeProperty('--readingHeight');
  divider.setAttribute('aria-valuemin',Math.floor(min*100));
  divider.setAttribute('aria-valuemax',Math.ceil(max*100));
  divider.setAttribute('aria-valuenow',Math.round((splitRatio||.41)*100));
  if(save)try{localStorage.setItem('shumai-reader-size',String(splitRatio))}catch{}
}
function restoreSplit(){
  let h=0;
  try{h=Number(localStorage.getItem('shumai-reader-size'))}catch{}
  constrainSplit(h);
}
divider.onpointerdown=e=>{
  if(e.button!==0)return;
  hidePeek();closeLookup(false);
  sliding={ptr:e.pointerId,y:e.clientY,height:$('#detail').offsetHeight};
  divider.setPointerCapture(e.pointerId);document.body.classList.add('resizing');
};
divider.onpointermove=e=>{
  if(sliding?.ptr!==e.pointerId||Math.abs(sliding.y-e.clientY)<2)return;
  constrainSplit((sliding.height+sliding.y-e.clientY)/desk.clientHeight);
};
divider.onpointerup=divider.onpointercancel=divider.onlostpointercapture=e=>{
  if(sliding?.ptr!==e.pointerId)return;
  sliding=null;document.body.classList.remove('resizing');constrainSplit(splitRatio,true);
  if(mode==='graph'&&autoFit)drawGraph(false);
};
divider.ondblclick=()=>constrainSplit(0,true);
divider.onkeydown=e=>{
  if(['ArrowDown','ArrowUp','Home','End','Enter'].includes(e.key)){
    e.preventDefault();
    const r=$('#detail').offsetHeight/desk.clientHeight;
    constrainSplit(e.key==='Enter'?0:e.key==='Home'?.01:e.key==='End'?1:r+(e.key==='ArrowUp'?.05:-.05),true);
  }
};
restoreSplit();window.addEventListener('resize',restoreSplit);
