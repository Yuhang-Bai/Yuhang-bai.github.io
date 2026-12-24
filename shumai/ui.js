'use strict';
const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
  paper:'<path d="M5 2.8h9l5 5v13.4H5zM14 3v5h5M8.5 12h7m-7 4h5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  left:'<path d="m14.5 5.8-6.2 6.2 6.2 6.2"/>',
  right:'<path d="m9.5 5.8 6.2 6.2-6.2 6.2"/>',
  x:'<path d="M6 6l12 12M6 18 18 6"/>',
  book:'<path d="M12 6c-3-1.7-6.4-2.1-10-1v14c3.6-1.1 7-.7 10 1 3-1.7 6-2.1 10-1V5c-3.6-1.1-7-.7-10 1Zm0 0v14"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.2 2.75c-.8.4-1.2.8-1.2 2M12 17v.1"/>',
  upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 14v5a1.8 1.8 0 0 0 2 2h12a1.8 1.8 0 0 0 2-2v-5"/>',
  download:'<path d="M12 3v13m-5-5 5 5 5-5M4 16v3a1.8 1.8 0 0 0 2 2h12a1.8 1.8 0 0 0 2-2v-3"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.1"/><path d="m16 16 5 5"/>',
  focus:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  network:'<rect x="9" y="2" width="6" height="6" rx="1.2"/><rect x="2" y="16" width="6" height="6" rx="1.2"/><rect x="16" y="16" width="6" height="6" rx="1.2"/><path d="M12 8v4m-7 4v-4h14v4"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5"/>',
  fit:'<path d="M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M8 21H4a1 1 0 0 1-1-1v-4m13 5h4a1 1 0 0 0 1-1v-4"/><rect x="8" y="8" width="8" height="8" rx="1.2"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
  check:'<path d="m4.5 12.5 5 5 10-11"/>',
  checked:'<path d="m7.7 11.6 3 3.3 5.8-6.2"/><circle cx="12" cy="12" r="9.6"/>',
  empty:'<circle cx="12" cy="12" r="9.4"/>',
  pen:'<path d="m15 5 4 4M4.2 15.8 16.4 3.6a2.8 2.8 0 1 1 4 4L8.2 19.8 3 21z"/>',
  def:'<path d="M3.5 4.5c2.9-.9 5.9-.6 8.5 1.1 2.6-1.7 5.6-2 8.5-1.1v14c-2.9-.9-5.9-.6-8.5 1.1-2.6-1.7-5.6-2-8.5-1.1zM12 5.6v14"/>',
  lem:'<path d="m12 2.5 9.5 5.3-9.5 5.4-9.5-5.4zM2.5 12l9.5 5.3 9.5-5.3M2.5 16.2l9.5 5.3 9.5-5.3"/>',
  thm:'<path d="M12 2 22 19.5H2zM7 11h10l-5 8.5Z"/>',
  cor:'<circle cx="6" cy="5" r="2.6"/><circle cx="6" cy="19" r="2.6"/><circle cx="18" cy="12" r="2.6"/><path d="M6 7.6v8.8m0-8c0 3 3 3.6 6 3.6h3.4"/>',
  prop:'<path d="m12 2.5 9.5 9.5-9.5 9.5L2.5 12zM8.5 12h7"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5.5 6 7 21h-10zM10 10v7m4-7v7"/>',
  clock:'<circle cx="12" cy="12" r="9.7"/><path d="M12 6v6l4 2"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  filePlus:'<path d="M5 2.8h9l5 5v13.4H5zM14 3v5h5M12 11v7m-3.5-3.5h7"/>'
};
function ico(name){
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${paths[name]||paths.prop}</svg>`;
}
for(const i of $$('[data-icon]'))i.outerHTML=ico(i.dataset.icon);
function badge(n,style=''){
  return `<span class="badge ${n.kind} ${style}">${ico(n.kind)}${esc(Paper.titleOf(n))}</span>`;
}
const mobile=()=>matchMedia('(max-width: 760px)').matches;
let toastTimer;
function notify(s){
  const el=$('#toast');
  clearTimeout(toastTimer);el.textContent=s;el.hidden=false;
  toastTimer=setTimeout(()=>el.hidden=true,3300);
}
function openDialog(title,content,cls=''){
  hidePeek();closePopups();
  const el=$('#dialog');
  el.className=cls;
  el.innerHTML=`<div class="dlgTop"><h2 id="dialogTitle">${esc(title)}</h2><button class="ico" data-close aria-label="关闭对话框">${ico('x')}</button></div>${content}`;
  if(!el.open)el.showModal();
  el.scrollTop=0;
  $('[data-close]',el).onclick=()=>el.close();
  for(const b of $$('[data-cancel]',el))b.onclick=()=>el.close();
  return el;
}
function closePopups(){
  $('#results').hidden=true;$('#shelf').hidden=true;$('#choose').setAttribute('aria-expanded','false');
}
function simpleMath(value){
  return value.replace(/\\(?:mathbb|mathbf|mathcal|mathrm|operatorname|text)\{([^{}]*)\}/g,'$1')
    .replace(/\\(?:leq|le)\b/g,'≤').replace(/\\(?:geq|ge)\b/g,'≥').replace(/\\in\b/g,'∈')
    .replace(/\\to\b/g,'→').replace(/\\subseteq\b/g,'⊆').replace(/[{}$]/g,'');
}
function inText(s){
  return s.split(/(\$[^$\n]+\$|\\\(.+?\\\))/g).map((v,i)=>i%2?mathMarkup(v.startsWith('$')?v.slice(1,-1):v.slice(2,-2)):esc(v)).join('');
}
function mathMarkup(tex,display=false){
  return `<span class="math ${display?'block':''}" data-tex="${esc(tex)}">${esc(simpleMath(tex))}</span>`;
}
let macroTable={};
function setMacros(macros){
  macroTable={};
  for(const [name,spec] of Object.entries(macros||{})){
    const [body,args]=Array.isArray(spec)?spec:[spec,0];
    if(/^[a-zA-Z]+$/.test(name) && !badTex(body)){
      macroTable[name]=`\\newcommand{\\${name}}${args?'['+args+']':''}{${body}}`;
    }
  }
}
function badTex(tex){
  return /\\(?:require|href|url|cssId|html|unicode|style|class|include|input|bbox|enclose|code|def|gdef|let|catcode|verb|special|newcommand|renewcommand|newenvironment|csname|Declare|expandafter|loop|write|read|usepackage|color|textcolor|require|begin\{(?:html|style))\b/i.test(tex);
}
function typeset(root){
  if(!window.MathJax?.tex2svg)return;
  for(const el of $$('.math[data-tex]',root)){
    const tex=el.dataset.tex;delete el.dataset.tex;
    if(tex.length>10500||badTex(tex))continue;
    try{
      let prelude='';
      for(const [name,command] of Object.entries(macroTable))if(tex.includes('\\'+name))prelude+=command;
      const mjx=MathJax.tex2svg(prelude+tex,{display:el.classList.contains('block')});
      if(mjx.querySelector('[data-mml-node="merror"],[data-mjx-error],a,script,foreignObject,image'))continue;
      mjx.removeAttribute('tabindex');
      el.replaceChildren(mjx);
    }catch{}
  }
}
function keyTitle(n){return n.name||n.hint||Paper.titleOf(n)}
function partsHTML(parts){
  return parts.map(p=>{
    const value=p.math?mathMarkup(p.value,p.block):esc(p.value.replace(/(\S)\n(?=\S)/g,(m,c)=>/[\u3400-\u9fff。！？；，]/.test(c)?c:c+' '));
    if(p.hits?.length>1) return `<button class="inline sym ${p.block?'blockLink':''}" data-symbols="${esc(JSON.stringify(p.hits))}" title="查看公式中关联的定义">${value}</button>`;
    if(!p.id)return value;
    return `<button data-go="${p.id}" class="inline ${p.block?'blockLink':''}">${value}</button>`;
  }).join('');
}
