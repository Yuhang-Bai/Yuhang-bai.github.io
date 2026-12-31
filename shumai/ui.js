'use strict';
const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
  cloud:'<path d="M7.2 18.5h10a4.7 4.7 0 0 0 .55-9.37 6.1 6.1 0 0 0-11.78-.8A5.16 5.16 0 0 0 7.2 18.5Z"/><path d="m9 13 3-3 3 3m-3-3v5"/>',
  archive:'<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M4.5 9v9.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/>',
  expand:'<path d="M8.5 4H4v4.5M15.5 4H20v4.5M4 15.5V20h4.5M15.5 20H20v-4.5"/>',
  reduce:'<path d="M4 8.5h4.5V4m7 0v4.5H20M4 15.5h4.5V20m7 0v-4.5H20"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  moon:'<path d="M20.9 13.4A9 9 0 0 1 10.6 3.1 9 9 0 1 0 20.9 13.4Z"/>',
  dictionary:'<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v16H7.5a2.5 2.5 0 0 0 0 5H20M5 4.5v16m13-2v4M9 14l3-8 3 8m-5-2h4"/>',
  pin:'<circle cx="12" cy="12" r="3.5"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="8"/>',
  bookmark:'<path d="M6 4.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17l-6-4-6 4z"/>',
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
  trash:'<path d="M3 6h18M9 6V3h6v3M5.5 6 7 21h10l1.5-15M10 10v7m4-7v7"/>',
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
  hidePeek();closePopups();closeLookup(false);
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
  closeType();
  $('#results').hidden=true;$('#shelf').hidden=true;$('#choose').setAttribute('aria-expanded','false');
}
const signs={
  forall:'∀',exists:'∃',in:'∈',notin:'∉',ni:'∋',to:'→',mapsto:'↦',rightarrow:'→',Rightarrow:'⇒',implies:'⇒',
  iff:'⇔',Leftarrow:'⇐',Longrightarrow:'⟹',Leftrightarrow:'⇔',infty:'∞',cdot:'·',ldots:'…',dots:'…',cdots:'⋯',
  le:'≤',leq:'≤',leqslant:'≤',ge:'≥',geq:'≥',geqslant:'≥',ne:'≠',neq:'≠',approx:'≈',equiv:'≡',
  subset:'⊂',subseteq:'⊆',supset:'⊃',supseteq:'⊇',emptyset:'∅',varnothing:'∅',cup:'∪',cap:'∩',bigcup:'⋃',bigcap:'⋂',
  setminus:'∖',times:'×',pm:'±',sum:'∑',int:'∫',prod:'∏',partial:'∂',nabla:'∇',perp:'⊥',oplus:'⊕',otimes:'⊗',
  alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ϵ',varepsilon:'ε',lambda:'λ',theta:'θ',mu:'μ',sigma:'σ',phi:'ϕ',varphi:'φ',
  eta:'η',pi:'π',omega:'ω',tau:'τ',rho:'ρ',nu:'ν',xi:'ξ',chi:'χ',psi:'ψ',zeta:'ζ',Delta:'Δ',Sigma:'Σ',Omega:'Ω',
  left:'',right:'',quad:' ',qquad:' ',displaystyle:'',limits:'',mid:'∣',langle:'⟨',rangle:'⟩',ldotp:'.'
};
function simpleMath(value){
  const letters={R:'ℝ',C:'ℂ',Z:'ℤ',N:'ℕ',Q:'ℚ',F:'𝔽'};
  return String(value||'').replace(/\\mathbb\s*\{?([RCZNQF])\}?/g,(_,l)=>letters[l])
    .replace(/\\(?:d|t)?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,'($1)/($2)')
    .replace(/\\sqrt\{([^{}]+)\}/g,'√($1)').replace(/\\(?:begin|end)\s*\{[^{}]*\}/g,' ')
    .replace(/\\(?:mathbb|mathbf|mathcal|mathsf|mathfrak|mathrm|operatorname|text|textrm|mbox|emph|textbf|textit|underline|textsc|texttt|textsf|dfn|defn|term)\b/g,'')
    .replace(/\\([a-zA-Z]+)/g,(_,k)=>Object.hasOwn(signs,k)?signs[k]:k)
    .replace(/\\[\,;:! ]/g,' ').replace(/[\\{}$]/g,'').replace(/~+/g,' ');
}
function cleanProse(value){
  return value.replace(/\\(?:label|index|cite|vspace|hspace|footnotemark|hypertarget)\*?(?:\[[^\]]*\])?\s*\{[^{}]*\}/g,'')
    .replace(/\\(?:href|hyperref)(?:\[[^\]]*\]|\{[^{}]*\})\{([^{}]*)\}/g,'$1')
    .replace(/\\(?:begin|end)\s*\{[^{}]+\}/g,' ').replace(/\\(?:par|noindent|smallskip|medskip|bigskip|newline|item)\b/g,' ')
    .replace(/\\(?:[a-zA-Z@]+\*?)\s*\{([^{}]*)\}/g,'$1')
    .replace(/\\([a-zA-Z]+)/g,(_,k)=>Object.hasOwn(signs,k)?signs[k]:'')
    .replace(/\\([%&#_])/g,'$1').replace(/\\[ ,;:!]/g,' ').replace(/\\\\/g,'\n').replace(/\\[()[\]]/g,'');
}
function inText(s){
  return Paper.mathParts(s).map(p=>p.math?mathMarkup(p.value,p.block):esc(cleanProse(p.value))).join('');
}
function mathMarkup(tex,display=false){
  const simple=simpleMath(tex);
  const unsure=/\\(?!sin\b|cos\b|lim\b|min\b|max\b|sup\b|inf\b|log\b|exp\b)[a-zA-Z]+/.test(tex.replace(/\\([a-zA-Z]+)/g,(t,k)=>Object.hasOwn(signs,k)||/^math/.test(k)?'':t));
  const fallback=unsure?'〔公式待排版〕':simple;
  return `<span class="math ${display?'block':''}" data-tex="${esc(tex)}">${esc(fallback)}</span>`;
}
let macroTable={};
const formulaCache=new Map();
function setMacros(macros){
  formulaCache.clear();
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
function unreadable(el){
  el.classList.add('unresolved');el.textContent='〔公式含未识别的记号〕';
}
function typeset(root){
  if(!window.MathJax?.tex2svg)return;
  for(const el of $$('.math[data-tex]',root)){
    const tex=el.dataset.tex;delete el.dataset.tex;
    if(tex.length>10500||badTex(tex)){unreadable(el);continue}
    try{
      const block=el.classList.contains('block');
      const key=(block?'B':'I')+tex;
      const known=formulaCache.get(key);
      if(known){el.replaceChildren(known.cloneNode(true));continue}
      let prelude='';
      for(const [name,command] of Object.entries(macroTable))if(tex.includes('\\'+name))prelude+=command;
      const mjx=MathJax.tex2svg(prelude+tex,{display:block});
      if(mjx.querySelector('[data-mml-node="merror"],[data-mjx-error],a,script,foreignObject,image')||/\\[A-Za-z]+/.test(mjx.textContent)){unreadable(el);continue}
      mjx.removeAttribute('tabindex');
      // Allow a small fit to the reading column. Longer equations stay
      // legible and scroll within the formula, including in definition cards.
      if(block){
        const width=mjx.querySelector('svg')?.getAttribute('width');
        if(/^\d+(?:\.\d+)?ex$/.test(width))mjx.style.minWidth=(parseFloat(width)*.84)+'ex';
      }
      if(tex.length<480){
        if(formulaCache.size>=230)formulaCache.delete(formulaCache.keys().next().value);
        formulaCache.set(key,mjx.cloneNode(true));
      }
      el.replaceChildren(mjx);
    }catch{unreadable(el)}
  }
}
function wordLength(text){
  return Array.from(simpleMath(text)).reduce((n,c)=>n+(/[^\x00-\xff]/.test(c)?1:/[il1 .,'|]/.test(c)?.31:.58),0);
}
function keyTitle(n){return n.name||n.hint||Paper.titleOf(n)}
function textRun(value){
  return esc(cleanProse(value).replace(/(\S)\n(?=\S)/g,(m,c)=>/[\u3400-\u9fff。！？；，]/.test(c)?c:c+' ')).replace(/\n{2,}/g,'<span class="paragraph"></span>');
}
function termButton(ids,body,extra=''){
  if(!extra&&!body.includes('<')&&wordLength(body)<=9)extra='shortTerm';
  const from=ids.length===1?(Glossary.get(ids[0])?.origin||'paper'):'multiple';
  return `<span role="button" tabindex="0" class="inline word ${from} ${extra}" aria-haspopup="dialog" aria-expanded="false" data-lookup="${ids.join(',')}">${body}</span>`;
}
function termsHTML(value,owner,allowSelf=false){
  const removed=article.edits?.[owner]?.minus;
  return Glossary.scan(value,allowSelf?null:owner).map(p=>{
    const ids=removed?.length?p.ids?.filter(id=>!removed.includes(id)):p.ids;
    return ids?.length?termButton(ids,esc(p.value)):textRun(p.value);
  }).join('');
}
function partsHTML(parts,owner=current,inCard=false){
  const selfHelp=!inCard&&byId.get(owner)?.kind==='def'&&!!Glossary.explain(owner);
  return parts.map((p,i)=>{
    if(!p.math&&!p.id){
      // A display equation already starts a new line for the next sentence.
      const prose=parts[i-1]?.block?p.value.trimStart():p.value;
      return termsHTML(prose,owner,selfHelp);
    }
    const value=p.math?mathMarkup(p.value,p.block):textRun(p.value);
    if(p.hits?.length>1)return termButton(p.hits.map(h=>h.id),value,p.block?'blockLink':'');
    if(!p.id)return value;
    if(inCard||p.type==='term'||byId.get(p.id)?.kind==='def')return termButton([p.id],value,p.block?'blockLink':'');
    return `<button data-go="${p.id}" class="inline ref ${p.block?'blockLink':''}">${value}</button>`;
  }).join('');
}
