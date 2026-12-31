'use strict';
const Backups=(()=>{
  const papers=()=>[...catalog.values()].filter(p=>p.id!=='demo').sort((a,b)=>b.time-a.time);
  // Whitelist the portable fields used by both previous editions of the reader.
  function portable({id,title,text,read,done,selected,total,edits={},glossary=[],time}){
    return {id,title,text,read,done:!!done,selected,total,edits,glossary,time};
  }
  function download(data,name){
    const blob=new Blob([JSON.stringify(data)],{type:'application/json;charset=utf-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);link.download=name+'.json';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  function single(p){
    download({format:'shumai-1',paper:portable(p)},p.title.replace(/[\\/:*?"<>|]+/g,'_').slice(0,72)||'数脉文章');
  }
  function exportAll(){
    const rows=papers().map(portable);
    if(!rows.length)return;
    const date=new Date();
    const stamp=[date.getFullYear(),date.getMonth()+1,date.getDate(),date.getHours(),date.getMinutes(),date.getSeconds()]
      .map(n=>String(n).padStart(2,'0')).join('-');
    download({format:'shumai-library-1',exportedAt:date.toISOString(),papers:rows},'数脉论文库-'+stamp);
    $('#backupNote').textContent='已请求下载 '+rows.length+' 篇文章。请确认 JSON 文件已保存，再清除浏览器数据。';
  }
  function open(){
    const list=papers(),count=list.length;
    const description=count?'共 '+count+' 篇文章，已读完 '+list.filter(p=>p.done).length+' 篇':'还没有导入文章。示例不计入备份。';
    openDialog('备份与恢复',`<div class="dlgBody backupBody">
      <div class="localSummary"><span>${ico('archive')}</span><div><strong>${cloud?'GitHub 私人论文库':'本机论文库'}</strong>
        <p>${description}</p></div></div>
      ${dbWarned?'<p class="warning" role="alert">浏览器无法可靠保存更改，请先导出备份。检查剩余空间和网站存储权限后再试。</p>':''}
      <p>${cloud?'备份包含当前书架中的文章及尚未同步的更改。导入的新文章会同步到私有仓库。':'文章和进度保存在当前浏览器。换设备或清除网站数据前，请先导出备份。'}</p>
      <div class="backupActions">
        <button id="allBackup" class="${count?'mainBtn':'outline'}" ${count?'':'disabled'}>${ico('download')}导出整库备份</button>
        <button id="restoreFile" class="${count?'outline':'mainBtn'}">${ico('upload')}导入备份</button>
        <input id="backupFile" type="file" accept=".json,application/json" hidden>
      </div>
      <p id="backupNote" class="hint" role="status">支持旧版数脉的整库和单篇 JSON。备份包含正文、进度、校对和个人释义，原始 PDF 请单独保存。</p>
      <p id="backupError" class="error" role="alert" hidden></p>
    </div><div class="dlgBottom"><span class="privacy">${ico('lock')}${cloud?'GitHub 私有仓库':'仅在本机处理'}</span><button class="outline" data-cancel>关闭</button></div>`,'backupPanel');
    $('#allBackup').onclick=exportAll;
    const picker=$('#backupFile'),button=$('#restoreFile'),error=$('#backupError');
    button.onclick=()=>{picker.value='';picker.click()};
    picker.onchange=async()=>{
      const file=picker.files[0];
      if(!file)return;
      error.hidden=true;button.disabled=true;button.textContent='正在读取…';
      try{
        const source=await file.text();
        if(picker.isConnected&&modal.open)preview(source);
      }catch(e){
        error.hidden=false;error.textContent=e instanceof Error?e.message:'无法读取备份文件。';
      }finally{button.disabled=false;button.innerHTML=ico('upload')+'导入备份'}
    };
  }

  // Ignore the source device's IDs, timestamps and key order when comparing
  // reading records. Keep distinct edits or progress for the same paper.
  function signature(p){
    const edits=Object.entries(p.edits||{}).sort(([a],[b])=>a.localeCompare(b)).map(([id,v])=>
      [id,v.name,v.origin,v.aliases||[],[...(v.plus||[])].sort(),[...(v.minus||[])].sort()]);
    const terms=(p.glossary||[]).map(v=>[v.term,v.body]);
    return JSON.stringify([p.title.replace(/（备份副本(?: \d+)?）$/,''),!!p.done,p.selected,[...p.read].sort(),edits,terms]);
  }
  function prepare(source){
    let data;
    try{data=JSON.parse(source.replace(/^\uFEFF/,''))}catch{throw Error('无法解析 JSON，请选择数脉导出的备份文件。')}
    const rows=data?.format==='shumai-library-1'?data.papers:data?.format==='shumai-1'&&data.paper?[data.paper]:null;
    if(!Array.isArray(rows))throw Error('文件格式不匹配，请选择数脉导出的整库或单篇 JSON。');
    if(!rows.length)throw Error('这份备份中没有文章。');
    const byText=new Map(),items=[],titles=new Set();
    let duplicate=0,invalid=0;
    function index(p){
      titles.add(p.title);
      if(!byText.has(p.text))byText.set(p.text,new Set());
      byText.get(p.text).add(signature(p));
    }
    for(const p of papers())index(p);
    for(const raw of rows){
      try{
        if(!raw||typeof raw.text!=='string'||!raw.text.trim()||typeof raw.title!=='string'||!Array.isArray(raw.read))throw Error();
        const parsed=Paper.parse(raw.text,raw.title);
        if(!parsed.nodes.length)throw Error();
        const title=raw.title.trim()||parsed.title;
        const p=restorePaper(raw,parsed,crypto.randomUUID(),title);
        p.total=parsed.nodes.length;
        p.time=Number.isSafeInteger(raw.time)&&raw.time>0&&raw.time<=Date.now()?raw.time:Date.now();
        const existing=byText.get(p.text);
        if(existing?.has(signature(p))){duplicate++;continue}
        if(existing){
          const name=title.replace(/（备份副本(?: \d+)?）$/,'');
          p.title=name+'（备份副本）';
          for(let n=2;titles.has(p.title);n++)p.title=name+'（备份副本 '+n+'）';
        }
        items.push({paper:p,copy:!!existing});index(p);
      }catch{invalid++}
    }
    return {items,duplicate,invalid};
  }
  function preview(source){
    const {items,duplicate,invalid}=prepare(source);
    const info=[items.length+' 篇可导入',duplicate?'已跳过 '+duplicate+' 篇重复文章':'',invalid?invalid+' 篇无法识别':''].filter(Boolean).join(' · ');
    const hint=items.some(v=>v.copy)?'正文相同但记录不同的文章会另存副本，原文章保留。':cloud?'仅添加所选文章，已有记录保留。导入后会同步到私有仓库。':'仅添加所选文章，保留本机已有内容。';
    openDialog('导入备份',`<div class="dlgBody backupBody">
      <strong>${info}</strong>
      <p class="hint">${items.length?hint:invalid?'请检查备份文件是否完整。':'这些记录都已在当前书架中。'}</p>
      ${items.length?`<div class="restoreList">${items.map(({paper:p,copy},i)=>`
        <label><input type="checkbox" value="${i}" checked><span><b>${esc(p.title)}</b>
        <small>${p.done?'已读完 · ':''}已读 ${p.read.length} / ${p.total} 个节点${copy?' · 另存副本':''}</small></span></label>`).join('')}</div>`:''}
      <p id="restoreError" class="error" role="alert" hidden></p>
    </div><div class="dlgBottom">
      <button class="plainLink" id="reselect">重新选择</button>
      <button data-cancel class="outline">${items.length?'取消':'关闭'}</button>
      ${items.length?'<button id="confirmRestore" class="mainBtn"></button>':''}
    </div>`,'backupPanel');
    $('#reselect').onclick=()=>{open();$('#restoreFile').click()};
    if(!items.length)return;
    const confirm=$('#confirmRestore'),error=$('#restoreError');
    const selection=()=>$$('.restoreList input:checked').map(box=>items[Number(box.value)].paper);
    function update(){
      const n=selection().length;confirm.disabled=!n;confirm.textContent='导入 '+n+' 篇';
    }
    $('.restoreList').onchange=update;update();
    confirm.onclick=async()=>{
      const selected=selection();
      if(!selected.length)return;
      const controls=$$('button,input',modal);
      for(const control of controls)control.disabled=true;
      confirm.textContent='正在保存…';
      const preventClose=e=>e.preventDefault();
      modal.addEventListener('cancel',preventClose);
      // add() never overwrites an existing record. Publish the result to the
      // in-memory shelf only after the complete IndexedDB transaction succeeds.
      const saved=cloud?await cloud.insert(selected):await writePapers(store=>{for(const p of selected)store.add(p)});
      modal.removeEventListener('cancel',preventClose);
      if(!saved){
        for(const control of controls)control.disabled=false;
        error.hidden=false;error.textContent='保存失败，本次未导入文章。请检查浏览器存储空间和权限，并保留原备份。';
        update();return;
      }
      for(const p of selected)catalog.set(p.id,p);
      const latest=selected.reduce((a,b)=>a.time>=b.time?a:b);
      if(confirm.isConnected)modal.close();
      try{loadArticle(latest,null,true,false)}
      catch{notify('文章已保存，请点击文章标题选择其他文章。');return}
      notify('已将 '+selected.length+' 篇文章导入'+(cloud?'私人论文库，等待同步':'本机论文库'));
    };
  }
  function init(){
    const button=$('#backupBtn');
    button.disabled=false;button.onclick=open;
    if(new URLSearchParams(location.search).get('restore')==='1'){
      open();
      const url=new URL(location.href);url.searchParams.delete('restore');
      history.replaceState(null,'',url.href);
    }
  }
  return {init,open,single,preview};
})();
