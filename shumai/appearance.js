'use strict';
function setAppearance(mode){
  document.documentElement.dataset.theme=mode;
  document.querySelector('meta[name="theme-color"]').content=mode==='night'?'#16201f':'#ffffff';
  const button=document.querySelector('#appearance');
  if(button){
    button.title=mode==='night'?'切换浅色模式':'切换深色模式';
    button.setAttribute('aria-label',button.title);
    button.innerHTML=ico(mode==='night'?'sun':'moon');
  }
}
try{setAppearance(localStorage.getItem('shumai-theme')==='night'?'night':'day')}
catch{setAppearance('day')}
document.addEventListener('DOMContentLoaded',()=>{
  setAppearance(document.documentElement.dataset.theme);
  document.querySelector('#appearance').onclick=()=>{
    const mode=document.documentElement.dataset.theme==='day'?'night':'day';
    setAppearance(mode);
    try{localStorage.setItem('shumai-theme',mode)}catch{}
  };
});
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)');
function reveal(el,offset=8,axis='Y'){
  if(!el||lowMotion.matches||!el.animate)return;
  el.animate([{opacity:0.24,transform:'translate'+axis+'('+offset+'px)'},{opacity:1,transform:'none'}],{duration:208,easing:'cubic-bezier(.16,.85,.3,1)'});
}
