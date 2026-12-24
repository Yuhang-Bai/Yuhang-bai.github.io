'use strict';
const readingDefaults={size:19,font:'serif',space:'normal'};
let typographySettings={...readingDefaults},lightTheme='day';
function setAppearance(mode){
  if(!['day','warm','night'].includes(mode))mode='day';
  if(mode!=='night')lightTheme=mode;
  document.documentElement.dataset.theme=mode;
  document.querySelector('meta[name="theme-color"]').content=mode==='night'?'#192131':mode==='warm'?'#fffaf0':'#ffffff';
  const button=document.querySelector('#appearance');
  if(button){
    button.title=mode==='night'?'切换浅色模式':'切换深色模式';
    button.setAttribute('aria-label',button.title);
    button.innerHTML=ico(mode==='night'?'sun':'moon');
    for(const b of $$('[data-paper]'))b.setAttribute('aria-pressed',b.dataset.paper===(mode==='day'?'light':mode));
  }
}
function applyType(){
  const root=document.documentElement;
  const {size,space,font}=typographySettings;
  root.style.setProperty('--text-size',size+'px');
  root.style.setProperty('--text-leading',({tight:1.58,normal:1.83,loose:2.1})[space]);
  root.style.setProperty('--text-face',font==='sans'?'var(--ui)':'var(--serif)');
  const label=document.querySelector('#textSize');
  if(!label)return;
  label.textContent=size+' px';
  for(const b of $$('[data-size]'))b.disabled=Number(b.dataset.size)>0?size>=26:size<=15;
  for(const b of $$('[data-font]'))b.setAttribute('aria-pressed',b.dataset.font===font);
  for(const b of $$('[data-space]'))b.setAttribute('aria-pressed',b.dataset.space===space);
}
function saveType(){
  try{
    localStorage.setItem('shumai-theme',document.documentElement.dataset.theme);
    localStorage.setItem('shumai-type',JSON.stringify({...typographySettings,lightTheme}));
  }catch{}
}
function closeType(){
  $('#typePanel').hidden=true;
  $('#typeButton').setAttribute('aria-expanded','false');
}
try{
  const saved=JSON.parse(localStorage.getItem('shumai-type')||'{}');
  if(Number.isInteger(saved.size)&&saved.size>=15&&saved.size<=26)typographySettings.size=saved.size;
  if(saved.font==='sans')typographySettings.font='sans';
  if(['tight','loose'].includes(saved.space))typographySettings.space=saved.space;
  if(saved.lightTheme==='warm')lightTheme='warm';
  setAppearance(localStorage.getItem('shumai-theme'));
}catch{setAppearance('day')}
applyType();
document.addEventListener('DOMContentLoaded',()=>{
  setAppearance(document.documentElement.dataset.theme);applyType();
  $('#appearance').onclick=()=>{
    setAppearance(document.documentElement.dataset.theme==='night'?lightTheme:'night');saveType();
  };
  $('#typeButton').onclick=()=>{
    if(!$('#typePanel').hidden){closeType();return}
    closePopups();closeLookup(false);hidePeek();
    const panel=$('#typePanel'),anchor=$('#typeButton').getBoundingClientRect();
    panel.hidden=false;
    const top=anchor.bottom+10+panel.offsetHeight<=innerHeight-10?anchor.bottom+10:anchor.top-panel.offsetHeight-10;
    panel.style.setProperty('--type-top',Math.max(68,top)+'px');
    panel.style.setProperty('--type-right',Math.max(16,innerWidth-anchor.right)+'px');
    $('#typeButton').setAttribute('aria-expanded','true');
  };
  $('#typePanel').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const restore=readingAnchor();
    const {size,font,space,paper}=b.dataset;
    if(size)typographySettings.size=Math.min(26,Math.max(15,typographySettings.size+Number(size)));
    if(font)typographySettings.font=font;
    if(space)typographySettings.space=space;
    if(paper)setAppearance(paper==='light'?'day':paper);
    if(b.id==='resetType'){typographySettings={...readingDefaults};setAppearance('day')}
    applyType();restore();saveType();
  };
  window.addEventListener('resize',closeType);
  for(const type of ['pointerdown','focusin'])document.addEventListener(type,e=>{
    if(!$('#typePanel').hidden&&!e.target.closest('.typeControl'))closeType();
  });
});
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)');
function reveal(el,offset=8,axis='Y'){
  if(!el||lowMotion.matches||!el.animate)return;
  el.animate([{opacity:0.66,transform:'translate'+axis+'('+offset+'px)'},{opacity:1,transform:'none'}],{duration:170,easing:'cubic-bezier(.16,.85,.3,1)'});
}
