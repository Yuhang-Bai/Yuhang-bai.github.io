/* Pure, local article parsing. Source locations are retained for inspection and editing. */
const Paper = (() => {
  'use strict';
  const kinds = {
    def:['定义','definition','def','defn','dfn','defi','defin'],
    lem:['引理','lemma','lem','lemm','lema'],
    thm:['定理','theorem','thm','th','thrm','theo'],
    cor:['推论','corollary','cor','corol','coro'],
    prop:['命题','proposition','prop','propo'],
    claim:['断言','claim','clm'],
    obs:['观察','observation','obs'],
    ax:['公理','axiom','ax'],
    conj:['猜想','conjecture','conj']
  };
  const aliases = new Map(Object.entries(kinds).flatMap(([kind,all])=>all.map(x=>[x,kind])));
  for(const [plural,kind] of Object.entries({definitions:'def',lemmas:'lem',theorems:'thm',corollaries:'cor',propositions:'prop',claims:'claim'}))aliases.set(plural,kind);
  const kindOf = s => aliases.get(s.toLowerCase().replace(/[.*]$/,''));
  const escapes = s => s.replace(/[.*+?^${ }()|[\]\\]/g,'\\$&');
  const titleOf = node => kinds[node.kind][0] + (node.num ? ' '+node.num : '');
  const originLabel = node=>node.origin==='cited'?'引用':node.origin==='original'?'本文':'待定';
  const NAME = [...aliases.keys()].filter(s=>s.length>2 || /[\u4E00-\u9FFF]/.test(s)).sort((a,b)=>b.length-a.length).join('|');
  const NUM = '(?:[A-Z][.\\-])?\\d+(?:[.\\-]\\d+)*(?:[a-z](?![a-z]))?|[A-Z](?![a-z])|[一二三四五六七八九十百]+';
  const numbered = new RegExp('(?:^|(?<=[^a-zA-Z]))('+NAME+')\\.?[\\s~\\u00a0]*(?:第\\s*)?('+NUM+')(?![a-zA-Z0-9])','giu');
  const plainHeading = new RegExp('^('+NAME+')(?![a-z])\\.?[\\s~]*(?:('+NUM+')(?![a-z0-9]))?','iu');
  const refCmd = /(?:\\(?:[cC]ref|[aA]utoref|eqref|pageref|nameref|vref|ref)\*?\s*\{([^{}]+)\})/g;
  // Only a delimiter at the outer brace depth ends a formula. In particular,
  // \text{... $T$ ...} can contain math of its own, even in inline math.
  function mathParts(source){
    const parts=[],tokens=/\\[\s\S]|\$|[{}]|\n[ \t]*\n/g;
    let from=0,open=0,close='',depth=0;
    for(let m;(m=tokens.exec(source));){
      const token=m[0],i=m.index;
      if(!close){
        if(token==='$')close=source[i+1]==='$'?'$$':'$';
        else if(token==='\\[')close='\\]';
        else if(token==='\\(')close='\\)';
        else continue;
        open=i;depth=0;tokens.lastIndex=i+close.length;
        continue;
      }
      if(close==='$'&&(token[0]==='\n'||i-open>10001)){close='';continue}
      if(token==='{')depth++;
      if(token==='}'&&depth)depth--;
      if(depth||!source.startsWith(close,i))continue;
      if(open>from)parts.push({value:source.slice(from,open)});
      from=tokens.lastIndex=i+close.length;
      parts.push({math:true,block:close==='$$'||close==='\\]',raw:source.slice(open,from),
        value:source.slice(open+close.length,i)});
      close='';
    }
    if(from<source.length)parts.push({value:source.slice(from)});
    return parts;
  }
  const trimSpace = x=>x.replace(/\s+/g,' ').trim();
  const typography=s=>s.replace(/[ﬀﬁﬂﬃﬄﬅﬆ]/g,c=>c.normalize('NFKC')).replace(/[\u200b\u2060\ufeff]/g,'')
    .replace(/([A-Za-z])\u00ad[ \t]*\n[ \t]*(?=[a-z])/g,'$1').replace(/\u00ad/g,'')
    .replace(/([A-Za-z]ly)[-‐‑]\s*\n\s*(?=[a-z])/g,'$1 ')
    .replace(/([A-Za-z])[-‐][ \t]*\n[ \t]*(?=[a-z])/g,'$1');
  const key=x=>trimSpace(typography(x).replace(/([a-z0-9])[\u2010-\u2015\u2212-](?=[a-z])/gi,'$1 ')).toLowerCase();
  function phrasePattern(k){
    const pieces=k.split(' ');
    const joiner='[\\s\\u2010-\\u2015\\u2212-]+';
    const term=pieces.map(escapes).join(joiner);
    return (/^[a-z0-9]/i.test(k)?'(?<![A-Za-z0-9])':'')+term+(/[a-z0-9]$/i.test(k)?'(?![A-Za-z0-9])':'');
  }
  function nameForms(name){
    const term=trimSpace(name).replace(/^(?:(?:\$[^$]+\$|\\\(.+?\\\)|[α-ω])\s*[-‐‑–]\s*)/,'');
    const names=[term];
    const wider=term.match(/^([A-Za-z][A-Za-z ‐‑–-]{2,65}?)\s+(?:(?:balanced|bipartite|uniform|directed|simple)\s+)?(?:graph|hypergraph|digraph|set|pair|function|space|map|family|system)s?$/i);
    if(wider&&/[ ‐‑–-]/.test(wider[1])&&!/^(?:simple|complete|balanced|directed|finite|undirected)\b/i.test(wider[1]))names.push(wider[1]);
    if(/(?:graphs|sets|pairs|functions|spaces|maps|systems|matchings|cycles|paths|trees|vertices)$/i.test(term))
      names.push(/vertices$/i.test(term)?term.replace(/vertices$/i,'vertex'):term.slice(0,-1));
    const abbr=term.match(/\(([A-Z0-9][A-Z0-9-]{1,10})\)$/);
    if(abbr)names.push(abbr[1],term.slice(0,abbr.index).trim());
    return [...new Set(names.filter(s=>s&&s!==name))];
  }
  function plural(term){
    if(!/^[a-z][a-z \-]+[a-z]$/.test(term)||/(?:ness|ity|ous|ingness|ics|[a-rt-z]s|um)$/.test(term))return '';
    if(/vertex$/.test(term))return term.replace(/vertex$/,'vertices');
    if(/matrix$/.test(term))return term.replace(/matrix$/,'matrices');
    if(/[^aeiou]y$/.test(term))return term.slice(0,-1)+'ies';
    if(/(?:ch|sh|ss|x)$/.test(term))return term+'es';
    return term+'s';
  }
  const commandName = s=>s.replace(/\\(?:textbf|textit|emph|textsf|textsc|mathrm|operatorname|text|textrm|textnormal|mbox|underline|bf|texttt)\s*\{([^{}]*)\}/g,'$1');
  function display(raw){
    const prepared=raw.replace(/\\(?:label|index|hypertarget)\s*\{[^{}]*\}/g,'')
      .replace(/\\begin\s*\{(equation|align|gather|multline|displaymath|eqnarray)(\*?)\}([\s\S]*?)\\end\s*\{\1\2\}/g,
        (_,env,star,inside)=>'\\['+(/^(align|eqnarray)/.test(env)?'\\begin{aligned}'+inside+'\\end{aligned}':env==='gather'?'\\begin{gathered}'+inside+'\\end{gathered}':inside)+'\\]')
      .replace(/\\(?:qedhere|qed|endproof|notag|nonumber)\b/g,' ');
    // Protect complete formulas while removing prose formatting, including
    // formatting around a formula such as \emph{a copy of $T$}.
    const formulas=[];
    let mark='\uE000';
    while(prepared.includes(mark))mark+='\uE001';
    const prose=mathParts(prepared).map(p=>p.math?mark+(formulas.push(p.raw)-1)+mark:p.value).join('');
    let s=typography(prose)
      .replace(/\\(?:begin|end)\s*\{(?:enumerate|itemize|description|center|flushleft|quote|small|list)\}(?:\[[^\]]*\])?/g,'\n')
      .replace(/\\item(?:\s*\[([^\]]*)\])?/g,(_,tag)=>'\n• '+(tag??'')+' ')
      .replace(/\\(?:medskip|smallskip|bigskip|noindent|par|hfill|vskip|newline)\b/g,' ')
      .replace(/[∎□◻]\s*$/u,'').replace(/\\(?:cite|citep|citet)\*?(?:\[[^\]]*\])?\{([^}]*)\}/g,'[$1]')
      .replace(/\{\\(?:it|em|bf|sc)\s+([^{}]+)\}/g,'$1').replace(/(?<!\\)\*\*([^*\n]+?)\*\*/g,'$1')
      .replace(/\\%/g,'%').replace(/([A-Za-z\u4E00-\u9FFF])~/g,'$1 ')
      .replace(/^\s*>\s?/gm,'');
    for (let i=0;i<3;i++)s=commandName(s);
    s=s.trim().replace(/[ \t]*\n[ \t]*/g,'\n').replace(/\n{3,}/g,'\n\n');
    return formulas.length?s.replace(new RegExp(mark+'(\\d+)'+mark,'g'),(_,i)=>formulas[i]):s;
  }
  function argAt(s,pos){
    while(/\s/.test(s[pos]||''))pos++;
    if(s[pos]!=='{')return;
    let depth=1;
    for(let i=pos+1;i<s.length;i++){
      if(s[i]==='\\')i++;
      else if(s[i]==='{')depth++;
      else if(s[i]==='}' && !--depth)return {value:s.slice(pos+1,i),end:i+1};
    }
  }
  function metadata(s){
    const match=s.match(/\\title\s*(?:\[[^\]]*\])?\s*(?=\{)/);
    const paperTitle=match&&argAt(s,match.index+match[0].length)?.value;
    const macros={};
    for(const m of s.matchAll(/\\(?:re)?newcommand\*?\s*(?:\{\\([a-zA-Z]+)\}|\\([a-zA-Z]+))\s*(?:\[(\d)\])?\s*(?=\{)/g)){
      const v=argAt(s,m.index+m[0].length)?.value;
      if(v && v.length<220 && Object.keys(macros).length<120 && !/\\(?:require|href|html|url|include|input|style|css|class|def|new|renew|unicode|bbox)|[#][^1-9]/i.test(v)){
        const name=m[1]||m[2];
        if(!['constructor','prototype','toString','valueOf','href','style','class','require'].includes(name))
          macros[name]=m[3]?[v,+m[3]]:v;
      }
    }
    return {title:paperTitle&&trimSpace(display(paperTitle.replace(/\\\\/g,' ').replace(/\\thanks\{[^{}]*\}/g,''))),macros};
  }
  // A paper may introduce a predicate in the middle of an ordinary paragraph.
  // Keep the name distinct from parameters such as "with respect to X".
  function definitionTerms(raw,formal=false,hasTitle=false){
    const s=trimSpace(typography(display(raw)).replace(/\\(?:defn|dfn|term|define|emph|textit|textbf|textsc)\{([^{}]+)\}/g,'$1')
      .replace(/[*_]{1,2}([^_*]{1,85})[*_]{1,2}/g,'$1').replace(/[\u2018\u2019“”"‘’«»]/g,''));
    const terms=[];
    function take(t){
      t=trimSpace(t||'').replace(/^(?:an?|the)\s+/i,'').replace(/[,:;.\s]+$/,'');
      if(t.length<2||t.length>80||!/[a-z\u3400-\u9fff]/i.test(t))return;
      if(/^(?:a|an|also|and|any|as|assumed|called|clear|defined|either|enough|every|exactly|false|given|if|in|it|known|not|only|possible|required|said|shown|some|such|sufficient|that|the|there|this|to|true|unique|used|we|well known|when|which|with)\b/i.test(t))return;
      if(/\b(?:and|as|are|by|for|from|has|have|in|is|of|on|or|than|the|to|where|whose|with|such)\s*$/i.test(t))return;
      if(!terms.some(u=>key(u)===key(t)))terms.push(t);
    }
    // Mask formulas so that a quantifier or an index inside one cannot become a name.
    const en=mathParts(s).map(p=>p.math?' § ':p.value).join('').replace(/\s+/g,' ');
    const pred=/(?:\b(?:is|are|be)\s+(?:(?:said\s+to\s+be|called|termed|defined\s+to\s+be|known\s+as)\s+)?|\b(?:we\s+)?call\s+(?:(?:an?|the)\s+)?(?:(?:[a-z-]+ ){0,3}(?:§|[A-Z]\b|it|this))\s+)(?:an?\s+)?(?:(?:§|[α-ω]|\([a-zA-Zα-ω0-9, ]{1,20}\))\s*[-‐‑–]\s*)?([a-zA-Z][a-zA-Z0-9‐‑–-]*(?:\s+[a-zA-Z][a-zA-Z0-9‐‑–-]*){0,6}?)(?=\s*[,;:]?\s+(?:if\b|whenever\b|when\b|provided\b|precisely\s+if\b|with\s+respect\s+to\b|w\.r\.t\.|relative\s+to\b|with\s+flexible\b|such\s+that\b)|[.,;:]|$)/gi;
    for(const m of en.matchAll(pred)){
      const before=en.slice(Math.max(0,m.index-135),m.index).split(/[.;!?]/).pop();
      const after=en.slice(m.index+m[0].length,m.index+m[0].length+130);
      const cue=/\b(?:called|termed|said to be|known as|call|defined to be)\b/i.test(m[0])||/\b(?:we\s+)?say(?:\s+that)?\s/i.test(before);
      const condition=/^\s*[,;:]?\s*(?:(?:with respect to|relative to|w\.r\.t\.)[^.!?;]{0,105}?\s+)?(?:if|whenever|when|provided|precisely if)\b/i.test(after);
      if(!cue&&!condition&&!(formal&&/^\s+(?:with respect to|relative to|w\.r\.t\.)/i.test(after)))continue;
      if(!formal&&!cue&&(!condition||/\b(?:thus|then|hence|so|suppose|assume|show|prove|if|since|whenever|implies|that)\b/i.test(before)))continue;
      take(m[1]);
    }
    for(const m of s.matchAll(/(?:称(?:之)?为|叫做|称作|称[^，。；]{1,55}?为|(?:我们)?称[^，。；]{1,40}?是(?:一个)?|(?:我们)?把[^，。；]{1,40}?称为)\s*(?:一个|一种)?[「『]?([\u3400-\u9fffA-Za-z0-9‐‑-]{2,30}?)(?=[，。；、：」』(（\s]|当且仅当|如果|$)/g))take(m[1]);
    for(const m of s.matchAll(/(?:^|[，。；]\s*)([\u3400-\u9fffA-Za-z‐‑-]{2,18}?)(?:是指|指的是|定义为|是满足|是具有)/g))take(m[1]);
    if(!terms.length&&((formal&&!hasTitle)||/\b(?:we define|we call|we say|is called|is said to be|are called|is termed)\b|称为|称作|叫做/i.test(s))){
      for(const m of raw.matchAll(/\\(?:emph|textbf|textit|defn|dfn|term|underline)\s*\{([^{}]{2,72})\}|(?<!\*)\*{1,2}([A-Za-z][A-Za-z0-9 \-]{1,70})\*{1,2}/g)){
        const value=trimSpace(m[1]||m[2]);
        if(!/^(?:definition|proof|theorem|lemma|remark|定义|证明|定理|引理)\b/i.test(value)&&!value.includes('$')&&
           (!hasTitle||/\b(?:called|to be|call|is|define|termed)\s+(?:an?\s+)?$/i.test(raw.slice(Math.max(0,m.index-26),m.index)))){
          take(value);if(terms.length)break;
        }
      }
    }
    return terms;
  }
  function definitionName(raw){
    const s=trimSpace(raw.replace(/\\label\s*\{[^{}]*\}/g,''));
    const candidate=s.match(/(?:称为|称作|叫做|称.{1,40}?为|called|termed)\s*(?:an?\s+)?[「“"]([^”」"\n]{1,45})[”」"]/i)?.[1]
      ||s.match(/\\(?:emph|textbf|textit|underline|dfn|term)\s*\{([^{}]{1,65})\}/)?.[1]
      ||s.match(/(?:\*\*|__)([^*_\n]{1,55})(?:\*\*|__)/)?.[1]
      ||s.match(/^([\u3400-\u9fffA-Za-z-]{2,16})\s*(?:是指|指的?是|是满足|是一个|是一种|是所有|是由|是具有|是使得|就是指|指满足|指具有|指由|指一个|定义为)/)?.[1]
      ||s.match(/(?:称为|叫作|叫做|称作|称[^，。；]{1,45}?为|称\s*\$[^$]+\$\s*是)(?:一个)?\s*([\u3400-\u9fffA-Za-z-]{1,30})(?=，|。|；|、|当且仅当|[:：\s]|$)/)?.[1]
      ||s.match(/(?:称之?为|叫做?|称作|记作|称[^，。；]{1,45}?为)\s*[「“]?([\u3400-\u9fffA-Za-z\-]{1,20})(?=[。，、；”」：\s]|$)/)?.[1]
      ||s.match(/^(?:所谓)?[“「]?([\u3400-\u9fffA-Za-z\-]{2,20}?)[”」]?(?:是指|指的是|指满足|是满足|是一个|是一种|是所有|是由|是具有|是使得)/)?.[1]
      ||s.match(/(?:is (?:called|termed|said to be)|we call [\w$\\]+\s+)(?:\s+(?:an?|the))?\s+([a-z][a-z -]{1,50}?)(?=\s+(?:if|when|provided|whenever|such that)\b|[,.]|$)/i)?.[1]
      ||s.match(/^(?:An?|The)\s+([A-Za-z][A-Za-z\- ]{1,40}?)\s+is\s+(?:an?|the|said to be)\s+/i)?.[1];
    return candidate && display(candidate).trim();
  }
  function extraNames(raw,name){
    const names=[];
    const bilingual=name.match(/^([^（(]+)[（(]([^）)]+)[）)]$/);
    if(bilingual)names.push(bilingual[1],bilingual[2]);
    if(/^[\u3400-\u9fff]+[／/][a-z]/i.test(name))names.push(...name.split(/[／/]/));
    for(const m of raw.matchAll(/(?:称为|叫做|称作|also called|also known as|又称|简称|亦称|called|termed|we call)\s*(?:an?\s+)?(?:\\(?:emph|textbf|textit|underline)\{|[“「"]|\*\*)([^{}”"」*\n]{2,55})(?:\}|[”」"]|\*\*)/gi))names.push(m[1]);
    return Array.from(new Set(names.map(v=>v.trim()).filter(v=>v&&v!==name)));
  }
  // Attribution belongs to the result's heading or introduction. Neither a proof
  // nor a citation used somewhere in the argument establishes authorship.
  const sourceRef=/\\(?:[a-z]*cite[a-z]*)\*?(?:\s*\[[^\]]*\]){0,2}\s*\{[^{}]+\}|\[\s*(?:\d+[a-z]?|[A-Za-z]{1,12}\d{2,4}[a-z]?)(?:\s*[-–,;，、:\s][^\]\n]{0,80})?\]/i;
  function resultOrigin(name,raw,before){
    const unknown={origin:'unknown',originEvidence:''};
    const cited=originEvidence=>({origin:'cited',originEvidence});
    const original=originEvidence=>({origin:'original',originEvidence});
    const title=trimSpace(name||'').replace(/~/g,' ');
    const lead=raw.slice(0,320).replace(/^(?:\s|\\label\s*\{[^{}]*\}|\\noindent\b)+/g,'');
    const prefix=lead.match(/^[（(]([^()（）\n]{1,160})[）)]/)?.[1]||'';
    const heading=mathParts(title+' '+prefix).map(p=>p.math?' ':p.value).join('');
    if(/^\[\d+\s*,\s*\d+\]$/.test(title)&&/^(?:is\b|contains\b|为|是)/i.test(lead))return unknown;
    if(/\b(?:variant|adaptation|extension|strengthening|generali[sz]ation|improvement|consequence)\s+of\b|推广|改进|变形/i.test(heading))return unknown;
    if(sourceRef.test(heading)||lead.search(sourceRef)===0||
       /\b(?:due to|originally proved by|taken from|quoted from|cited from|from the work of)\b|引自|摘自|转引|文献\s*\d|已有结果|已知结论/i.test(heading)||
       /\p{L}{2}[^\d]{0,24}\b(?:1[89]|20)\d{2}\b/u.test(heading))
      return cited('标题或陈述开头注明了文献出处');
    if(/\b(?:(?:our|the)\s+)?main\s+(?:result|theorem)|\bour (?:first|second|new|principal) (?:result|theorem)\b|本文(?:的)?(?:新|主要|核心)?(?:结果|结论|定理)|主定理/i.test(heading))
      return original('标题注明这是本文的结果');
    const previous=before.trimEnd().split('\n').pop();
    if(/^\s*(?:\*{0,2}proof\b|证明[。．.:：])|[∎□◻]$/i.test(previous))return unknown;
    const intro=trimSpace(before.replace(/\\label\s*\{[^{}]*\}/g,'').replace(/~/g,' '))
      .replace(/[。.!?:：]+$/,'').split(/[。!?！？]|[.]\s+|\\end\s*\{[^{}]+\}/).pop().trim();
    if(/\b(?:following|next) (?:\w+ ){0,3}(?:result|theorem|proposition|lemma|corollary) (?:is |was )?(?:due to|from|proved by|taken from|established by|shown by)\b|(?:如下|下面|以下|下列).{0,15}(?:引自|来自|由.{1,30}(?:提出|证明|得到))/i.test(intro)||
       /\bwe (?:recall|quote|restate|cite) the following\b|(?:回顾|重述|引用)(?:以下|下面|如下|下列)/i.test(intro))
      return cited('引入句说明这是已有结果');
    const usesPrior=/\b(?:using|via|based on|by applying|consequence of|follows? from|variant of|extending|extends|improves)\b|(?:利用|根据|借助|基于|由此|作为|推广|改进)/i.test(intro);
    if(/\b(?:our (?:\w+ ){0,3}(?:result|theorem|lemma|contribution)|(?:we|this paper) (?:now |first |also |shall |will )?(?:establish|prove|obtain|present|derive)s? the following)\b|(?:本文|我们)(?:的|将|主要|首先|下面|现在)*(?:新结果|主要结果|主要定理|主定理|证明如下|证明下列|证明以下|得到如下|得到以下)/i.test(intro)&&(!sourceRef.test(intro)||usesPrior))
      return original('引入句将该结果列为本文的结论');
    if(!usesPrior&&sourceRef.test(intro)&&/(?:\bfollowing\b|\bwe (?:recall|quote|restate|cite)\b|(?:下面|以下|如下|下列|引用|回顾))/i.test(intro))
      return cited('引入句注明了已有结果的来源');
    return unknown;
  }
  function textHeader(line){
    const original=line.trim().replace(/^>\s*/,''), s=original.replace(/^#{1,6}\s*/,'').replace(/\*\*|__/g,'').trim();
    const m=s.match(plainHeading);
    if(!m)return;
    const kind=kindOf(m[1]), num=m[2]||'';
    let rest=s.slice(m[0].length);
    const styled=/^(#{1,6}|\*\*|__)/.test(original);
    if(!num && !styled && !m[0].trim().endsWith('.') && !/^\s*[（(\[【:：.。]/.test(rest) && rest.trim()) return;
    if(num && !styled && /^[ \t]*(?:implies|applies|gives|is |states|shows|and |of |in |also |yields|follows|says|的|表明|可知|说明|可得|和|与|中|成立|给出|可推|得证|推出)/i.test(rest))return;
    const sep=/^[ \t]*[.:：。．、\-–—]\s*/;
    rest=rest.replace(sep,'').trim();
    let name='';
    const tag=rest.match(/^[（(【\[]((?:[^（(）)【\[\]】\n]|[（(][^（(）)\n]{1,70}[）)]|\[[^\]\n]{1,90}\]){1,110})[）)】\]]\s*/);
    const lead=kind==='def'&&rest.match(/^([A-Z][A-Za-z-]+(?: [a-zA-Z-]+){0,4})\.\s+(?=[A-Z])/);
    if(tag){ name=tag[0][0]==='['&&sourceRef.test(tag[0])?tag[0].trim():tag[1];rest=rest.slice(tag[0].length).replace(sep,''); }
    else if(lead&&!/^(?:If|Let|We|The|An|For|Every|Consider|Suppose|Assume)\b/.test(lead[1])){
      name=lead[1];rest=rest.slice(lead[0].length);
    }
    else if(rest && (styled || num || /^[:：]/.test(s.slice(m[0].length).trim())) && rest.length<=52 && !/[。；，,.;:：!?！？=]/.test(rest) && (styled || !/^(?:若|设|如果|对|令|假设|任意|存在|每个|一个|let |if |for |suppose |the |every |a |an |we |there |it is |[a-z] is )/i.test(rest))){
      name=rest;rest='';
    }else if(/^([^.:：。；，,]{2,28})[:：]/.test(rest) && !/^(若|设|如果|对|令|let |if |for )/i.test(rest)){
      name=rest.match(/^([^:：]+)/)[1];rest=rest.slice(name.length+1);
    }
    return {kind,num,name,body:rest.trim()};
  }
  function parse(source, suggested=''){
    const text=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    const latex=/\\(?:documentclass|begin\s*\{|newtheorem|title\s*\{)/.test(text);
    const lines=text.split('\n'),positions=[], pages=[];
    let page=0;
    const clean=lines.map((s,i)=>{
      s=typography(s);
      if(s.startsWith('\f')) page++;
      pages[i]=page;
      return latex?s.replace(/(^|[^\\])(?:\\\\)*%.*/,'$1'):s;
    });
    let offset=0;
    clean.forEach(s=>{positions.push(offset);offset+=s.length+1});
    const body=clean.join('\n');
    const {title,macros}=metadata(body);
    const envs=new Map(),numbers=new Map(),aliasesByRef=new Map(), nodes=[], proofs=[];
    for(const m of body.matchAll(/\\newtheorem(\*?)\s*\{([^{}]+)\}\s*(?:\[([^\]]+)\]\s*)?\{([^{}]+)\}(?:\s*\[([^\]]+)\])?/g)){
      const kind=kindOf(m[4].trim())||kindOf(m[2]);
      envs.set(m[2],{kind,counter:m[3]||m[2],section:m[5],star:!!m[1]});
    }
    for(const m of body.matchAll(/\\numberwithin\{([^{}]+)\}\{(section|subsection|chapter)\}/g))if(envs.has(m[1]))envs.get(m[1]).section=m[2];
    const section={chapter:0,section:0,subsection:0};
    let heading='', last, iLine=0;
    const lineAt=idx=>{while(iLine+1<positions.length&&positions[iLine+1]<=idx)iLine++;return iLine};
    const getNum=(counter,part,explicit)=>{
      const prefix=part==='section'?section.section+'.':part==='subsection'?section.section+'.'+section.subsection+'.':part==='chapter'?section.chapter+'.':'';
      const name=prefix+counter, n=(numbers.get(name)||0)+1;
      numbers.set(name,explicit&&/^\d+$/.test(explicit)?+explicit:n);
      return explicit||prefix+n;
    };
    const add=(kind,num,name,raw,line,end,labels=[],start=positions[line])=>{
      let proof='';
      const proofTag=/(?:^|\n|(?<=[.。])\s*)[ \t]*(?:\*\*)?(?:证明|Proof)(?:\*\*)?[.。:：．]\s*(?:\*\*)?/i.exec(raw);
      if(proofTag){proof=raw.slice(proofTag.index+proofTag[0].length); raw=raw.slice(0,proofTag.index)}
      const inferred=kind==='def'?definitionTerms(raw,true,!!name):[];
      if(!name && kind==='def')name=inferred[0]||definitionName(raw);
      if(kind==='def'&&!name)name=trimSpace(raw).match(/^([^\s:，。]{1,22})\s*[:：]/)?.[1];
      const statement=display(raw);
      if(!statement&&!name&&!labels.length)return;
      const fallback=trimSpace(statement).replace(/\\[a-z]+\{([^{}]*)\}/ig,'$1').split(/[。！？；\n]/)[0];
      const node={id:'n'+nodes.length,kind,num,name:display(name||''),statement,proof:display(proof),labels,section:heading,line:line+1,end:end+1,page:pages[line],hint:fallback.slice(0,42)+(fallback.length>42?'…':'')};
      if(kind!=='def')Object.assign(node,resultOrigin(name,raw,body.slice(Math.max(0,start-300),start)));
      if(kind==='def'){
        const other=extraNames(raw,node.name).concat(inferred);
        node.names=[...new Set([...other,...[node.name,...other].flatMap(nameForms)])].filter(t=>t&&key(t)!==key(node.name));
      }
      for(const label of labels)aliasesByRef.set(label,node);
      nodes.push(node);last=node;
    };
    // Tokenize TeX environments by offsets so adjacent blocks on one line stay separate.
    const events=/\\(begin|end)\s*\{([^{}]+)\}|\\(subsection|section|chapter)(\*?)\s*(?:\[[^\]]*\]\s*)?(?=\{)|\\(setcounter|addtocounter)\s*\{([^{}]+)\}\s*\{(-?\d+)\}|\\(?:bibliography|appendix|printbibliography)\b/g;
    const start=body.match(/\\begin\s*\{document\}/);
    const texNodes=[...body.matchAll(/\\begin\s*\{([^{}]+)\}/g)].some(m=>envs.get(m[1])?.kind||kindOf(m[1]));
    if(texNodes){
      events.lastIndex=start?start.index+start[0].length:0;
      let open=null;
      const parents=[];
      for(let m;(m=events.exec(body));){
        const line=lineAt(m.index);
        if(open&&m[1]==='end'&&m[2]===open.env){
          const raw=(open.pieces+body.slice(open.pos,m.index)).trim();
          let replacement='';
          if(open.proof)proofs.push({body:display(raw),target:open.name,near:open.near,line:open.line+1,end:line+1});
          else{
            const labels=Array.from(raw.matchAll(/\\label\s*\{([^}]+)\}/g),m=>m[1].trim()).filter(x=>!/^eq[:_-]/.test(x));
            const before=body.slice(Math.max(0,open.start-200),open.start).match(/\\label\s*\{([^}]+)\}\s*$/);
            if(before)labels.push(before[1]);
            const after=body.slice(events.lastIndex,events.lastIndex+200).match(/^\s*\\label\s*\{([^}]+)\}/);
            if(after)labels.push(after[1]);
            add(open.kind,open.num,open.name,raw,open.line,line,labels,open.start);
            // Keep the local lemma as a link; its own proof belongs to its own node.
            replacement='\n'+(labels.length?'\\ref{'+labels[0]+'}':titleOf(open))+'\n';
          }
          open=parents.pop();
          if(open){open.pieces+=replacement;open.pos=events.lastIndex}
          continue;
        }
        if(open&&(!open.proof||m[1]!=='begin'))continue;
        if(m[3]){
          const h=argAt(body,events.lastIndex);
          if(h){heading=display(h.value);events.lastIndex=h.end}
          if(!m[4]){
            section[m[3]]++;
            if(m[3]==='chapter')section.section=0;
            if(m[3]!=='subsection')section.subsection=0;
          }
          last=null;continue;
        }
        if(m[5]){
          const key=m[6], n=+m[7],inc=m[5]==='addtocounter';
          if(Object.hasOwn(section,key))section[key]=(inc?section[key]:0)+n;
          else numbers.set(key,(inc?numbers.get(key)||0:0)+n);
          continue;
        }
        if(m[1]==='end'&&m[2]==='document')break;
        if(m[1]!=='begin')continue;
        const env=m[2].trim(), spec=envs.get(env)||{kind:kindOf(env),counter:env};
        const proof=/^(proof|证明|pf|proof\*)$/i.test(env);
        if(!spec.kind&&!proof){
          if(envs.has(env)&&!spec.star)getNum(spec.counter,spec.section||envs.get(spec.counter)?.section);
          continue;
        }
        const opt=body.slice(events.lastIndex,events.lastIndex+500).match(/^\s*\[((?:[^\[\]]|\[[^\]]*\])*)\]/);
        if(opt)events.lastIndex+=opt[0].length;
        const part=spec.section||envs.get(spec.counter)?.section;
        const num=proof||spec.star||env.endsWith('*')?'':getNum(spec.counter,part);
        if(open){open.pieces+=body.slice(open.pos,m.index);parents.push(open)}
        open={env,kind:spec.kind,num,name:opt?.[1]||'',pos:events.lastIndex,line,proof,start:m.index,pieces:'',near:last};
      }
      if(open)throw Error('第 '+(open.line+1)+' 行的 '+open.env+' 环境没有结束，请补上对应的 \\end。');
    }else{
      let current=null;
      const namedProof=new RegExp('^(?:proof\\s+of\\s+|证明\\s*)('+NAME+')\\.?\\s*('+NUM+')[。．.:：]?\\s*','iu');
      const proofAfter=new RegExp('^('+NAME+')\\s*('+NUM+')\\s*的证明[。．.:：]?\\s*','iu');
      function flush(i){
        if(!current)return;
        const {kind,num,name,body:raw,line}=current;
        if(current.target)proofs.push({body:display(raw.join('\n')),target:current.target,line:line+1,end:i});
        else add(kind,getNum(kind,null,num),name,raw.join('\n'),line,Math.max(line,i-1));
        current=null;
      }
      for(let i=0;i<clean.length;i++){
        const l=clean[i].replace(/^\f/,'').trim();
        const normal=l.replace(/^#{1,6}\s*/,'').replace(/\*\*/g,'');
        const proofTitle=normal.match(namedProof)||normal.match(proofAfter);
        if(proofTitle){
          flush(i);
          current={target:proofTitle[1]+' '+proofTitle[2],body:[normal.slice(proofTitle[0].length)],line:i};
          if(/[∎□◻]\s*$/.test(l))flush(i+1);
          continue;
        }
        const h=textHeader(l);
        if(h){flush(i);current={...h,body:[h.body],line:i};continue}
        if(/^(?:#{1,5}\s*[^#]|第[一二三四五六七八九十\d]+[节章]|(?:references|参考文献|致谢)\s*$|\\(?:sub)*section\b)/i.test(l)){
          flush(i);heading=l.replace(/^#+\s*/,'');continue;
        }
        if(current){
          if(/^(?:\*\*)?(?:proof\s+of\s+(?:theorem|lemma|corollary|proposition)\s+[\d.]+|(?:证明|Proof)\s*(?:\*\*)?[\s.:：。．]|(?:证明|Proof)(?:\*\*)?$)/i.test(l))
            current.body.push(l.replace(/^(?:\*\*)?(?:proof\s+of\s+(?:theorem|lemma|corollary|proposition)\s+[\d.]+|证明|Proof)(?:\*\*)?\s*[.:：。．]?\s*(?:\*\*)?/i,'证明：'));
          else if(!/^\s*[-_*]{3,}\s*$/.test(l))current.body.push(l);
          if(/[∎□◻]\s*$/.test(l))flush(i+1);
        }
      }
      flush(clean.length);
    }
    for(const p of proofs){
      const label=[...p.target.matchAll(refCmd)][0]?.[1];
      const named=[...p.target.matchAll(numbered)][0];
      const target=label?aliasesByRef.get(label):named?nodes.find(n=>n.kind===kindOf(named[1])&&n.num===named[2]):p.near;
      if(target){
        target.proof=[target.proof,p.body].filter(Boolean).join('\n\n');
        target.proofLine=p.line;
        if(p.line-target.end<=3)target.end=p.end;
      }
    }
    // A pasted definition can stand alone with no numbered environment.
    if(!nodes.length){
      let start=0;
      for(let i=0;i<=clean.length;i++){
        if(i<clean.length&&clean[i].trim())continue;
        const block=clean.slice(start,i).join('\n').trim();
        if(block&&block.length<4500&&/(?:\b(?:we (?:say|call|define)|is (?:called|termed|said to be))\b|称为|称作|称.{1,30}为|是指|定义为)/i.test(block)){
          const terms=definitionTerms(block);
          if(terms.length)add('def','',terms[0],block,start,i-1);
        }
        start=i+1;
      }
    }
    let name=title||text.match(/^\s*#\s+(.+)$/m)?.[1]||suggested.replace(/\.(md|txt|tex|pdf|latex|markdown)$/i,'');
    if(!name){
      const first=lines.find(l=>l.trim())?.trim();
      if(first&&first.length<100&&!textHeader(typography(first))&&!first.startsWith('\\'))name=first;
    }
    return {title:name||'未命名文章',text,nodes,macros};
  }

  function link(source,edits={}){
    const nodes=source.map(n=>{
      const patch=edits[n.id]||{};
      const override=n.kind!=='def'&&['original','cited','unknown'].includes(patch.origin)
        ?{origin:patch.origin,originEvidence:'已手动标注'}:{};
      return {...n,...override,name:typeof patch.name==='string'?patch.name:n.name, aliases:Array.isArray(patch.aliases)?patch.aliases.filter(a=>typeof a==='string'&&a.trim()):[],deps:[],used:[],missing:[]};
    });
    const byId=new Map(nodes.map(n=>[n.id,n])), byLabel=new Map(), byNum=new Map(), byName=new Map(),symbols=new Map();
    function record(map,k,v){
      if(!k)return;
      if(!map.has(k))map.set(k,v);
      else if(map.get(k)!==v)map.set(k,null);
    }
    for(const n of nodes){
      for(const label of n.labels)record(byLabel,label,n);
      if(n.num)record(byNum,n.kind+'/'+n.num,n);
      const names=[n.name,...(n.names||[]),...n.aliases];
      for(const term of names){
        if(!term||term.length>98)continue;
        const clean=term.trim();
        if(/^\$.*\$$/.test(clean)){record(symbols,clean.slice(1,-1).trim(),n);continue}
        if(/^(?:\\[a-zA-Z]+|[a-zA-Z](?:_\w)?)$/.test(clean)){record(symbols,clean,n);if(clean.startsWith('\\'))continue}
        if(clean.length===1&&!/[\u3400-\u9fff]/.test(clean))continue;
        if(/^(?:definition|lemma|theorem|proof|定义|定理|引理|证明|推论|命题)$/i.test(clean))continue;
        record(byName,key(clean),n);
      }
    }
    for(const [term,n] of [...byName]){
      if(n?.kind!=='def')continue;
      const form=plural(term);
      if(form&&!byName.has(form))byName.set(form,n);
    }
    const sorted=[...byName].filter(([,n])=>n).map(([s])=>s).sort((a,b)=>b.length-a.length);
    const words=sorted.length?new RegExp(sorted.map(phrasePattern).join('|'),'giu'):null;
    const mathSymbols=[...symbols].filter(([s,n])=>s&&n).sort(([a],[b])=>b.length-a.length);
    const symbolPat=mathSymbols.length?new RegExp(mathSymbols.map(([t])=>(/^[a-zA-Z]/.test(t)?'(?<![a-zA-Z\\\\])':'')+escapes(t)+(/[a-zA-Z]$/.test(t)?'(?![a-zA-Z])':'')).join('|'),'g'):null;
    const prefixFix=new RegExp('('+NAME+'|theorems|lemmas|definitions|propositions|corollaries)\\.?[\\s~]*$','iu');
    for(const node of nodes){
      const deps=new Map(),patch=edits[node.id]||{};
      function add(n,type,where,surface){
        if(!n||n===node)return;
        const e=deps.get(n.id);
        if(e && (type==='term'||e.type==='ref'))return;
        deps.set(n.id,{id:n.id,type,where,surface});
      }
      function tokens(raw,where){
        const result=[];
        function push(value,n,type='term',extra={}){
          if(!value)return;
          const target=n&&n!==node?n:null;
          if(target)add(n,type,where,value);
          result.push({value,...extra,...(target?{id:n.id,type}:{})});
        }
        function terms(s){
          if(!words){push(s);return}
          let at=0;
          for(const m of s.matchAll(words)){
            push(s.slice(at,m.index));push(m[0],byName.get(key(m[0])));at=m.index+m[0].length;
          }
          push(s.slice(at));
        }
        function nums(s){
          let at=0;
          for(const m of s.matchAll(numbered)){
            if(m.index<at)continue;
            terms(s.slice(at,m.index));
            const kind=kindOf(m[1]);
            const n=byNum.get(kind+'/'+m[2]);
            push(m[0],n,'ref');
            at=m.index+m[0].length;
            const continuation=/^\s*(?:、|，|,|\band\b|和|与|及)\s*(\d+(?:\.\d+)*)(?!\d)/i;
            for(let t; (t=s.slice(at).match(continuation));){
              const other=byNum.get(kind+'/'+t[1]);if(!other)break;
              push(t[0].slice(0,-t[1].length));push(t[1],other,'ref');at+=t[0].length;
            }
          }
          terms(s.slice(at));
        }
        function prose(s){
          let pos=0;
          for(const m of s.matchAll(refCmd)){
            const labels=m[1].split(',').map(t=>t.trim());
            const prev=s.slice(pos,m.index);
            const prefix=byLabel.get(labels[0])?prev.match(prefixFix):null;
            nums(prefix?prev.slice(0,prefix.index):prev);
            labels.forEach((label,i)=>{
              const target=byLabel.get(label);
              if(i)push('、');
              if(!target){if(!node.missing.includes(label))node.missing.push(label);push('['+label+']');}
              else push(titleOf(target),target,'ref');
            });
            pos=m.index+m[0].length;
          }
          nums(s.slice(pos));
        }
        for(const part of mathParts(raw)){
          if(!part.math){prose(part.value);continue}
          let linked=null;
          const tex=part.value.trim().replace(refCmd,(_,label)=>{
            const target=byLabel.get(label);
            if(target){add(target,'ref',where,titleOf(target));linked=target}
            return target?.num||'?';
          });
          const hits=[];
          if(symbolPat)for(const hit of tex.matchAll(symbolPat)){
            const n=symbols.get(hit[0]);
            if(n&&n!==node){
              add(n,'term',where,hit[0]);
              if(!hits.some(h=>h.id===n.id))hits.push({id:n.id,symbol:hit[0]});
            }
          }
          push(tex,linked||byName.get(key(part.raw))||(hits.length===1?byId.get(hits[0].id):null),linked?'ref':'term',{math:true,block:part.block,hits});
        }
        return result;
      }
      node.bodyParts=tokens(node.statement,'statement');
      node.proofParts=tokens(node.proof,'proof');
      if(Array.isArray(patch.plus))for(const id of patch.plus)if(byId.has(id)&&id!==node.id&&!deps.has(id))add(byId.get(id),'manual','manual','');
      if(Array.isArray(patch.minus))for(const id of patch.minus)deps.delete(id);
      for(const part of [...node.bodyParts,...node.proofParts]){
        if(part.id&&!deps.has(part.id))delete part.id;
        if(part.hits)part.hits=part.hits.filter(h=>deps.has(h.id));
      }
      node.deps=[...deps.values()];
      for(const edge of node.deps)byId.get(edge.id).used.push({...edge,id:node.id});
    }
    return nodes;
  }
  return {parse,link,kinds,titleOf,originLabel,display,mathParts,plural,definitionTerms,nameForms,key,phrasePattern,typography};
})();
if(typeof module!=='undefined') module.exports=Paper;
