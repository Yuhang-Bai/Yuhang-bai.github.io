'use strict';
const modal=$('#dialog');
function toggleShelf(){
  const el=$('#shelf');
  if(!el.hidden){closePopups();return}
  closePopups();el.hidden=false;$('#choose').setAttribute('aria-expanded','true');
  const saved=[...catalog.values()].sort((a,b)=>b.time-a.time);
  el.innerHTML=`<div class="popupCaption">我的文章<span>${Cloud.account?'私人云端 · 示例仅保存在本机':'保存在此浏览器'}</span></div><div class="paperList">${saved.map((p,i)=>`
    <div class="paperEntry ${p.id===article.id?'chosen':''}"><button data-open="${i}">${ico(p.done?'checked':'paper')}<span><b>${esc(p.title)}</b><small>${p.id==='demo'?'示例 · ':''}${p.done?'已读完':'阅读中'} · 已读 ${p.read.length} / ${p.total} 个节点</small></span></button>
    ${p.id!=='demo'?`<button class="ico" data-remove="${i}" aria-label="移除文章" title="移除文章">${ico('trash')}</button>`:''}</div>`).join('')}</div>
    <div class="paperOptions"><button id="export">${ico('download')}导出文章和进度</button><button class="ico" id="menuHelp" aria-label="使用帮助">${ico('help')}</button><button id="addPaper">${ico('plus')}导入文章</button></div>`;
  for(const btn of $$('[data-open]',el))btn.onclick=()=>{closePopups();const target=saved[+btn.dataset.open];if(target!==article)loadArticle(target)};
  for(const btn of $$('[data-remove]',el))btn.onclick=()=>{
    const p=saved[+btn.dataset.remove];
    openDialog('移除文章',`<div class="dlgBody">确定从${Cloud.account?'私人云端及同步设备':'本浏览器'}移除《${esc(p.title)}》和它的阅读进度吗？原始文件将保留。</div><div class="dlgBottom"><button data-cancel class="outline">取消</button><button id="remove" class="danger">移除文章</button></div>`);
    $('#remove').onclick=()=>{
      Cloud.remove(p.id);
      try{localStorage.removeItem(progressKey(p.id))}catch{}
      catalog.delete(p.id);modal.close();if(p===article)loadArticle(catalog.get('demo'));
    };
  };
  $('#export').onclick=()=>{
    closePopups();
    const a=document.createElement('a');
    const blob=new Blob([JSON.stringify({format:'shumai-1',paper:article},null,2)],{type:'application/json'});
    a.href=URL.createObjectURL(blob);a.download=article.title.replace(/[\\/:*?"<>|]+/g,'_').slice(0,72)+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };
  $('#addPaper').onclick=()=>importDialog();
  $('#menuHelp').onclick=showHelp;
}
function showHelp(){
  openDialog('使用帮助',`<div class="dlgBody helpText">
    <h3>导入数学文章</h3>
    <p>优先使用 LaTeX 源文件，或粘贴带标题的中文、英文正文。多文件论文请先合并。PDF 需要有文字层，分栏、页眉和公式可能影响识别。</p>
    <pre>定义 1（紧致集）&#10;每个开覆盖都有有限子覆盖的集合。&#10;&#10;定理 2（有界性）&#10;实数轴上的紧致集有界。&#10;证明：由定义 1，对开覆盖 $(-n,n)$ 取有限子覆盖即可。</pre>
    <h3>读懂连线</h3>
    <p>箭头从前置节点指向使用它的结论，只显示编号、标签引用和手动添加的关系。术语匹配保留在「前置知识」中。这里只整理文章线索，没有验证逻辑依赖是否成立。</p>
    <p>拖动画布或节点，用滚轮缩放。节点多时会自动打开「只看关联」，用翻页按钮查看剩余的前置知识或引用。关闭此开关可浏览全图。全图较大时，可在画布底部的小地图中点击或拖动定位。点左下角的节点序号，回到当前节点。点图例筛选类型，按 <kbd>/</kbd> 搜索，用左右方向键逐个阅读。</p>
    <h3>逐层查阅</h3>
    <p>点正文中带点线的名词，在原位查看定义。卡片内还可以继续查词，用返回键逐层返回，按 Esc 回到定理。通用解释仅作辅助，涉及论文中的特定约定时，请展开「本文定义」核对。点引理或定理编号可跳到对应节点。</p>
    <p>选中文字点「查定义」，或在「查词」里输入中英文术语。会查找编号定义、正文中的定义句和通用词典。若只有相关段落，可以核对上下文或补充自己的释义。点击铅笔可修改节点的名称、别名、符号和依赖项。</p>
    <p>拖动图和正文之间的横线调整阅读区高度，双击复位。点「专注阅读」隐藏图和关联栏，按 Esc 返回。用「Aa」调整字号、字体、行距和纸色。右上角的「原文」用于核对源文件。</p>
    <p>图中结果只显示类型和编号。系统根据标题、引入句和文献标记区分「本文」与「引用」，无法确定时在详情中标为「待定」。点击详情中的出处标记可校正。</p>
    <h3>阅读记录</h3>
    <p>标记单个节点已读，或用页面顶部的开关标记整篇读完。两种记录互相独立。点文章标题可切换文章、移除记录或导出备份。文章在本机解析，${Cloud.account?'生成依赖图后，文章文字、校对、术语和进度会自动同步到你的私人库。示例不参与同步。':'清理浏览器数据会清除本机记录。'}</p>
    <p>从离线版迁移时，请先在原来的浏览器里点文章标题，选择「导出文章和进度」。在这里用「导入文章」打开导出的 JSON 文件。${Cloud.account?'也可以点击上方云朵，从原网站导入本机文章。':'需要跨设备使用时，点击上方「登录云端」。'}</p>
    <p class="credits">公式排版使用 <a href="vendor/MATHJAX-LICENSE.txt" target="_blank" rel="noopener">MathJax</a>，PDF 阅读使用 <a href="vendor/PDFJS-LICENSE.txt" target="_blank" rel="noopener">PDF.js</a> 和 <a href="vendor/CMAPS-LICENSE.txt" target="_blank" rel="noopener">Adobe CMaps</a>。</p></div>`,'wide');
}
function editNode(){
  const n=active(),base=parsed.nodes.find(i=>i.id===n.id);
  const patch={...article.edits[n.id]};
  openDialog('校对节点',`<div class="dlgBody">
    <label for="editName">${badge(n)}　节点名称</label><input id="editName" class="field" value="${esc(n.name)}" maxlength="140" placeholder="为这条结果起一个简短名称">
    ${n.kind==='def'?'':`<label for="editOrigin">结果出处</label>
    <select id="editOrigin" class="field"><option value="">自动识别</option><option value="original">本文结果</option><option value="cited">引用结果</option><option value="unknown">待定</option></select>
    <p class="hint" id="originReason"></p>`}
    <label for="editTerms">别名和符号</label><input id="editTerms" class="field" value="${esc(n.aliases.join('，'))}" placeholder="用逗号分隔，如 compact set，$K$">
    <p class="hint">正文中出现这些名称或公式符号时，可以点击查看此节点。用 $…$ 指定公式符号。</p>
    <label>直接依赖项</label><input type="search" class="field" id="depFilter" placeholder="按编号或名称筛选">
    <div id="checklist"></div>
    <p class="hint">勾选可补上漏掉的连线，取消勾选会移除该连线和对应的正文链接。其他文字可在「原文」中修改。</p>
    <div class="error" hidden></div>
    </div>
    <div class="dlgBottom"><button id="resetNode" class="plainLink">还原自动识别</button><button data-cancel class="outline">取消</button><button id="saveNode" class="mainBtn">保存</button></div>`,'wide');
  const auto=Paper.link(parsed.nodes,{...article.edits,[n.id]:{}}).find(i=>i.id===n.id);
  if($('#editOrigin')){
    $('#editOrigin').value=patch.origin||'';
    $('#originReason').textContent='自动识别为「'+Paper.originLabel(auto)+'」 · '+(auto.originEvidence||'缺少明确的出处线索');
  }
  const inferred=new Set(auto.deps.map(e=>e.id)),selected=new Set(n.deps.map(e=>e.id));
  const choices=nodes.filter(t=>t.id!==n.id).sort((a,b)=>Number(selected.has(b.id))-Number(selected.has(a.id)));
  $('#checklist').innerHTML=choices.map(t=>`<label class="checkRow"><input type="checkbox" value="${t.id}" ${selected.has(t.id)?'checked':''}>${badge(t)}<span>${esc(simpleMath(keyTitle(t)))}</span></label>`).join('')||'<p class="hint">当前文章只有一个节点。</p>';
  $('#depFilter').oninput=e=>{for(const l of $$('.checkRow'))l.hidden=!l.textContent.toLowerCase().includes(e.target.value.toLowerCase())};
  function applyEdits(){
    reindex();hiddenKinds.clear();drawGraph();renderReader();remember(true);modal.close();notify('已更新节点和依赖关系');
  }
  $('#saveNode').onclick=()=>{
    const wanted=new Set($$('#checklist input:checked').map(b=>b.value));
    if($('#editOrigin')?.value)patch.origin=$('#editOrigin').value;
    else delete patch.origin;
    patch.name=$('#editName').value.trim()||base.name;
    patch.aliases=$('#editTerms').value.split(/[，,；;]/).map(v=>v.trim()).filter(Boolean);
    if(patch.aliases.some(v=>v.length>98)){
      const err=$('.error',modal);err.hidden=false;err.textContent='每个别名最多 98 个字符。';return;
    }
    patch.plus=[...wanted].filter(id=>!inferred.has(id));
    patch.minus=[...inferred].filter(id=>!wanted.has(id));
    article.edits[n.id]=patch;applyEdits();
  };
  $('#resetNode').onclick=()=>{delete article.edits[n.id];applyEdits()};
}
function showSource(line=active().line){
  const n=active(),lines=article.text.split('\n');
  openDialog('文章原文',`<div class="sourceNav"><strong>${esc(article.title)}</strong><button class="outline" id="editSource">${ico('pen')}编辑原文</button></div>
    <div class="sourceBody">${lines.map((s,i)=>`<div class="sourceLine ${(i+1>=n.line&&i<n.end)||i+1===n.proofLine?'marked':''}" data-line="${i+1}"><span>${i+1}</span><code>${esc(s)||' '}</code></div>`).join('')}</div>
    <div class="dlgBottom"><button id="jump" class="plainLink">${ico('focus')}定位当前节点</button>${n.proofLine?'<button id="toProof" class="plainLink">定位证明</button>':''}<button class="outline" data-cancel>关闭</button></div>`,'sourceView');
  function locate(line){
    const el=$('[data-line="'+line+'"]',modal);
    if(el)$('.sourceBody').scrollTop=Math.max(0,el.offsetTop-65);
  }
  $('#jump').onclick=()=>locate(n.line);
  if($('#toProof'))$('#toProof').onclick=()=>locate(n.proofLine);
  $('#editSource').onclick=()=>importDialog(null,article);
  locate(line);
}
let inputJob=null;
modal.addEventListener('close',()=>{if(inputJob){inputJob.abort();inputJob=null}});
function restorePaper(prev,next,id,title,base=null){
  const data={id,title,text:next.text,read:[],edits:{},done:false};
  if(prev){
    data.done=!!prev.done;
    if(Array.isArray(prev.glossary))data.glossary=prev.glossary.filter(v=>typeof v?.term==='string'&&v.term.trim()&&v.term.length<=80&&typeof v?.body==='string'&&v.body.length<=6000).map(v=>({term:v.term,body:v.body}));
    const map=new Map();
    if(base){
      for(const n of parsed.nodes){
        const target=next.nodes.find(t=>n.labels.length&&t.labels.some(l=>n.labels.includes(l)))||next.nodes.find(t=>n.kind===t.kind&&n.num===t.num&&n.name===t.name);
        if(target)map.set(n.id,target.id);
      }
    }else for(const n of next.nodes)map.set(n.id,n.id);
    const rekey=a=>Array.isArray(a)?a.map(id=>map.get(id)).filter(Boolean):[];
    data.read=[...new Set(rekey(prev.read))];data.selected=map.get(prev.selected);
    for(const [key,p] of Object.entries(prev.edits||{})){
      if(!map.has(key)||!p)continue;
      data.edits[map.get(key)]={origin:['cited','original','unknown'].includes(p.origin)?p.origin:undefined,name:typeof p.name==='string'?p.name:undefined,aliases:Array.isArray(p.aliases)?p.aliases.filter(v=>typeof v==='string'):[],plus:rekey(p.plus),minus:rekey(p.minus)};
    }
  }
  return data;
}
function importDialog(file,base){
  const editing=!!base;
  const overwrite=editing&&base.id!=='demo';
  openDialog(editing?'编辑原文':'导入文章',`<div class="dlgBody importBody">
    ${editing?'':`<button id="drop" class="dropzone"><span>${ico('filePlus')}</span><b>选择文件或拖放到这里</b><small>LaTeX · PDF（文字版） · Markdown · TXT · 数脉备份</small></button>`}
    <label for="inputText">${editing?'文章内容':'或直接粘贴正文'}<button class="plainLink" id="fillExample" type="button" ${editing?'hidden':''}>填入示例</button></label>
    <textarea id="inputText" class="field" placeholder="定义 1（紧致集）&#10;每个开覆盖都有有限子覆盖的集合。&#10;&#10;定理 2（有界性）&#10;实数轴上的紧致集有界。&#10;证明：由定义 1 …" spellcheck="false"></textarea>
    <label for="inputTitle">文章标题<span class="hint">可选</span></label><input class="field" id="inputTitle" maxlength="300" placeholder="自动从文章或文件名识别">
    <p id="feedback" role="status">${editing?(overwrite?'重新解析将保留能按标签或编号定位的阅读记录和校对。':'对示例的编辑会生成一篇新文章。'):'请将定义、引理和定理的标题各放在新行。支持中英文编号和 LaTeX 引用。'}</p>
    </div>
    <div class="dlgBottom"><span class="privacy">${ico('lock')}${Cloud.account?'同步文字与进度，原文件留在本机':'仅在本机处理'}</span><button class="outline" data-cancel>取消</button><button class="mainBtn" id="generate">${editing?'保存并更新':'生成依赖图'}</button></div>`,'wide');
  const input=$('#inputText'),title=$('#inputTitle'),feedback=$('#feedback'),generate=$('#generate');
  let filename='',backup=null,timer;
  if(base){input.value=base.text;title.value=base.title}
  const show=(message,type='')=>{feedback.textContent=message;feedback.className=type};
  const failure='未找到带标题的定义、引理或定理。请检查分行，或点「填入示例」查看格式。';
  function inspect(){
    if(!input.value.trim()){show('请先选择文件或粘贴正文。');return}
    try{
      const draft=Paper.parse(input.value,filename);
      const counts=new Map();
      for(const n of draft.nodes)counts.set(n.kind,(counts.get(n.kind)||0)+1);
      if(!draft.nodes.length){show(failure,'error');return}
      const stats=[...counts].map(([k,v])=>Paper.kinds[k][0]+' '+v).join(' · ');
      const extra=/\.pdf$/i.test(filename)?'。PDF 提取可能丢失公式或打乱顺序，请校对。':'';
      show('识别到 '+draft.nodes.length+' 个节点　'+stats+extra,'success');
      if(!title.value)title.placeholder=draft.title;
    }catch(e){show(e.message,'error')}
  }
  input.oninput=()=>{backup=null;clearTimeout(timer);timer=setTimeout(inspect,300)};
  $('#fillExample').onclick=()=>{input.value=EXAMPLE;title.value='';backup=null;filename='';inspect()};
  async function readFile(f){
    if(!f)return;
    if(inputJob)inputJob.abort();
    const job=new AbortController();inputJob=job;
    backup=null;clearTimeout(timer);filename=f.name;generate.disabled=true;input.disabled=true;
    title.value='';input.value='';
    show('正在读取 '+f.name+'…');
    try{
      let source;
      if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){
        source=await PDFArticle.extract(f,(i,n)=>show(`正在提取 PDF 文字 · 第 ${i} / ${n} 页`),job.signal);
      }else if(/\.(txt|tex|md|markdown|latex|json)$/i.test(f.name)||f.type.startsWith('text/')){
        const bytes=await f.arrayBuffer();
        try{source=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{source=new TextDecoder('gb18030').decode(bytes)}
        if(/\.json$/i.test(f.name)){
          const data=JSON.parse(source);
          if(data.format==='shumai-library-1'&&Array.isArray(data.papers)){
            Cloud.importBackup(data.papers);return;
          }
          if(data.format!=='shumai-1'||typeof data.paper?.text!=='string')throw Error('请选择由数脉导出的 JSON 备份。');
          source=data.paper.text;backup=data.paper;title.value=String(backup.title||'');
        }
      }else throw Error('不支持这个文件类型。请使用 .tex、.md、.txt、PDF 或数脉备份。');
      if(job.signal.aborted||!modal.open)return;
      input.value=source;inspect();
    }catch(e){
      if(!job.signal.aborted)show(e.message||'文件读取失败，请检查文件或粘贴正文。','error');
    }finally{if(job===inputJob){generate.disabled=false;input.disabled=false;inputJob=null}}
  }
  const picker=$('#file');
  if(!base){
    $('#drop').onclick=()=>{picker.value='';picker.click()};
    picker.onchange=()=>readFile(picker.files[0]);
    $('#drop').ondrop=e=>{e.preventDefault();e.stopPropagation();$('#dropAll').hidden=true;readFile(e.dataTransfer.files[0])};
  }
  if(file)readFile(file);
  generate.onclick=async()=>{
    clearTimeout(timer);
    if(!input.value.trim()){show('请先选择文件或粘贴正文。','error');input.focus();return}
    try{
      const next=Paper.parse(input.value,filename);
      if(!next.nodes.length){show(failure,'error');return}
      const match=!base&&[...catalog.values()].find(p=>p.id!=='demo'&&p.text===next.text);
      const prev=base||backup||match;
      const id=overwrite?base.id:(match?.id||crypto.randomUUID());
      const data=restorePaper(prev,next,id,title.value.trim()||match?.title||next.title,base);
      generate.disabled=true;
      const saved=await loadArticle(data,next);
      if(!generate.isConnected)return;
      modal.close();
      if(!saved){notify('已打开文章，浏览器未能保存。请及时导出备份。');return}
      notify(`${nodes.length} 个节点 · ${nodes.reduce((s,n)=>s+n.deps.length,0)} 条依赖关系`);
    }catch(e){generate.disabled=false;show('解析失败。'+e.message,'error')}
  };
}
document.addEventListener('dragover',e=>{
  if(!e.dataTransfer.types.includes('Files'))return;
  e.preventDefault();if(!modal.open)$('#dropAll').hidden=false;
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#dropAll').hidden=true});
document.addEventListener('drop',e=>{
  if(!e.dataTransfer.files.length)return;
  e.preventDefault();$('#dropAll').hidden=true;
  if(!modal.open)importDialog(e.dataTransfer.files[0]);
});
recover();
