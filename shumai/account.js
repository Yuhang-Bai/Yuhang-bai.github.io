'use strict';
const AccountUI=(()=>{
  const CLOUD='https://shumai-library-yhb-5186.swoonydell65536.chatgpt.site';
  const LOCAL='https://yuhang-bai.github.io';
  const user=Cloud.account;
  const papers=()=>[...catalog.values()].filter(p=>p.id!=='demo');
  let bridge=null;
  const prompt=()=>$('#dialog').classList.contains('accountPanel')&&$('#dialog').open;
  function backup(){
    const a=document.createElement('a');
    const blob=new Blob([JSON.stringify({format:'shumai-library-1',papers:papers()})],{type:'application/json'});
    a.href=URL.createObjectURL(blob);a.download='数脉论文库-'+new Date().toISOString().slice(0,10)+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  function account(){
    closePopups();
    const count=papers().length;
    const identity=user?esc(user.email):'当前仅保存在本机';
    openDialog(user?'私人论文库':'账号与云端同步',`<div class="dlgBody cloudBody">
      <div class="identity"><span>${ico(user?'cloud':'book')}</span><div><strong>${identity}</strong><p>${user?'仅本人可用 · ChatGPT 账号':'本地阅读'} · ${count} 篇文章</p></div></div>
      ${user?`<p id="syncState" role="status"></p>
        <p>论文文字、阅读进度、结果出处、手动校对和个人释义会自动同步。原始 PDF、示例和外观设置留在本机。</p>
        <div class="cloudActions"><button id="retrySync" class="mainBtn">立即同步</button>
        <a id="loginAgain" class="mainBtn" href="/signin-with-chatgpt?return_to=%2F" target="_top" hidden>重新登录</a>
        <button id="pullLocal" class="outline">从原网站导入</button></div>
        <p id="transferInfo" class="hint">在存有文章的浏览器里导入。若浏览器拦截弹窗，可以在原网站导出整库备份，再用「导入文章」打开。</p>`:
        `<p>私人云端版仅向站点所有者开放。使用同一个 ChatGPT 账号登录，即可在不同电脑上继续阅读。</p>
        <p>首次登录后，点云朵图标，选择「从原网站导入」。只有你选中的文章会被复制，本机原件保留。</p>
        <div class="cloudActions"><a href="${CLOUD}/" class="mainBtn" target="_blank" rel="noopener noreferrer">使用 ChatGPT 登录云端</a></div>`}
      </div><div class="dlgBottom"><button class="plainLink" id="allBackup" ${count?'':'disabled'}>导出整库备份</button>
      ${user?'<button class="plainLink" id="leave">退出登录</button>':''}
      <button class="outline" data-cancel>关闭</button></div>`,'accountPanel');
    $('#allBackup').onclick=backup;
    if(!user)return;
    const auth=Cloud.info()==='需登录';
    $('#loginAgain').hidden=!auth;$('#retrySync').hidden=auth;
    $('#retrySync').onclick=Cloud.sync;
    $('#pullLocal').onclick=()=>{
      bridge=window.open(LOCAL+'/shumai/?transfer=1','_blank');
      if(!bridge)$('#transferInfo').textContent='未能打开原网站，请允许弹出窗口或使用整库备份。';
    };
    $('#leave').onclick=()=>{
      const warning=Cloud.pending()?'还有本机更改尚未同步。退出后会保留在本机，下次登录同一账号时继续同步。':'已同步的论文会保留在私人库，下次登录可以继续阅读。';
      openDialog('退出登录',`<div class="dlgBody">${warning}</div><div class="dlgBottom"><button class="outline" data-cancel>取消</button><a href="/signout-with-chatgpt?return_to=%2F" target="_top" id="signOut" class="mainBtn">退出登录</a></div>`,'accountPanel');
      $('#signOut').onclick=()=>{Cloud.stop();document.body.replaceChildren(document.createTextNode('正在退出…'))};
    };
  }
  function choose(items,isTransfer,action){
    const title=isTransfer?'复制到私人论文库':'导入论文库';
    openDialog(title,`<div class="dlgBody cloudBody"><p>${isTransfer?'确认后，所选文章的文字、进度、校对和个人释义将发送至数脉私人云端页面。本机原件保留。':'只导入选中的新文章，相同正文会跳过。'} </p>
      <div class="copyList">${items.map((p,i)=>`<label><input type="checkbox" value="${i}" checked><span>${esc(p.title)}</span></label>`).join('')||'<p class="hint">此浏览器还没有可导入的文章。</p>'}</div></div>
      <div class="dlgBottom"><button data-cancel class="outline">取消</button><button id="confirmCopy" class="mainBtn" ${items.length?'':'disabled'}>${isTransfer?'发送所选文章':'导入所选文章'}</button></div>`,'accountPanel');
    $('#confirmCopy').onclick=async()=>{
      const selected=$$('.copyList input:checked').map(b=>items[+b.value]);
      if(!selected.length){notify('请先选择要导入的文章');return}
      $('#confirmCopy').disabled=true;
      await action(selected);
    };
  }
  function offer(items){
    const list=items.filter(p=>p&&typeof p.text==='string'&&typeof p.title==='string'&&Array.isArray(p.read));
    choose(list,false,async selected=>{
      const existing=new Set(papers().map(p=>p.text));
      let first,added=0,failed=0;
      for(const input of selected){
        if(existing.has(input.text))continue;
        try{
          const parsed=Paper.parse(input.text,input.title);
          if(!parsed.nodes.length)throw Error();
          const p=restorePaper(input,parsed,crypto.randomUUID(),input.title.trim()||parsed.title);
          p.time=Date.now();p.total=parsed.nodes.length;
          catalog.set(p.id,p);
          await storePaper(Cloud.record(p,true));
          existing.add(p.text);first??=p;added++;
        }catch{failed++}
      }
      if(first)loadArticle(first,null,true,false);
      $('#dialog').close();
      notify(`已导入 ${added} 篇，跳过 ${selected.length-added-failed} 篇重复文章${failed?'，无法解析 '+failed+' 篇':''}`);
      if(user)Cloud.sync();
    });
  }
  function init(){
    $('#cloudBtn').onclick=account;
    if(user){
      window.addEventListener('message',e=>{
        if(!bridge||e.source!==bridge||e.origin!==LOCAL||!prompt())return;
        if(e.data?.type==='shumai-ready')bridge.postMessage({type:'shumai-request'},LOCAL);
        if(e.data?.type==='shumai-papers'&&Array.isArray(e.data.papers)){
          bridge.postMessage({type:'shumai-received'},LOCAL);bridge=null;
          offer(e.data.papers);
        }
      });
    }else if(location.origin===LOCAL&&new URLSearchParams(location.search).get('transfer')==='1'){
      if(!window.opener){account();return}
      window.addEventListener('message',e=>{
        if(e.source!==window.opener||e.origin!==CLOUD)return;
        if(e.data?.type==='shumai-request')choose(papers(),true,async items=>{
          e.source.postMessage({type:'shumai-papers',papers:items},CLOUD);
          notify('请回私人云端页面确认导入。');
        });
        if(e.data?.type==='shumai-received')window.close();
      });
      window.opener.postMessage({type:'shumai-ready'},CLOUD);
      setTimeout(()=>{if(!$('#dialog').open)account()},1800);
    }
  }
  return {init,offer};
})();
