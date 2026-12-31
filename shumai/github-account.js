'use strict';
const AccountUI=(()=>{
  const service=''; // Pin the HTTPS deployment origin before enabling login.
  const origin='https://yuhang-bai.github.io';
  const GithubHome='https://github.com/'+GitHubLibrary.repo;
  const pendingKey='shumai-github-redirect',activeKey='shumai-github-connected';
  const b64=v=>btoa(String.fromCharCode(...new Uint8Array(v))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
  const msg={
    setup:'站主尚未完成 GitHub 应用注册。',
    owner:'此论文库仅限站主的 GitHub 账号使用。',
    installation:'请在 GitHub 的应用设置中只授权 shumai-library，并允许读写仓库内容。',
    invalid:'授权验证已过期或与此标签页不匹配，请重新登录。',
    authorization:'授权码已过期，请重新登录。',
    cancelled:'已取消授权或登录已超时，仍可在本机阅读。',
    service:'登录服务暂不可用，请稍后重试。'
  };
  const callback=new URLSearchParams(location.hash.slice(1));
  if(callback.has('github'))history.replaceState(null,'',location.pathname);
  let release=null,dropSession=null;
  async function lockDevice(){
    if(!navigator.locks)return;
    // One writer per browser. Other devices synchronize via fast-forward commits.
    await new Promise((resolve,reject)=>{
      navigator.locks.request('shumai-github-reader-v1',{ifAvailable:true},lock=>{
        if(!lock){reject({readerMessage:'本浏览器已有一个云端书架打开，请先关闭那个标签页。'});return}
        return new Promise(done=>{release=done;resolve()});
      }).catch(reject);
    });
  }

  function trusted(){
    return location.origin===origin&&window.top===window.self&&window.isSecureContext;
  }
  function request(path,body){
    return fetch(service+path,{method:body?'POST':'GET',mode:'cors',credentials:'omit',
      cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,
      signal:AbortSignal.timeout(20000)});
  }
  function login(error='',busy=false){
    if(cloud)return account();
    openDialog('GitHub 私人论文库',`<div class="dlgBody cloudBody">
      <div class="identity"><span>${ico('cloud')}</span><div><strong>数脉 · 云同步</strong>
      <p>Yuhang-Bai · 私有仓库</p></div></div>
      <p class="syncIntro">使用 GitHub 账号在不同设备上继续阅读，自动同步论文文字、阅读位置、节点校对和个人释义。</p>
      <p class="hint">本机书架独立保留。登录后可以选择要导入的文章。</p>
      ${error?'<p class="error" role="alert">'+esc(error)+'</p>':''}
      </div><div class="dlgBottom"><button data-cancel class="plainLink" ${busy?'disabled':''}>仅在本机阅读</button>
      <button id="startGitHub" class="mainBtn" ${busy?'disabled':''}>${busy?'正在连接…':'使用 GitHub 登录'}</button></div>`,'accountPanel');
    $('#startGitHub').onclick=begin;
    $('[data-close]',modal).disabled=busy;
  }
  async function begin(){
    if(!trusted()){notify('请在数脉的 GitHub Pages 页面中登录。');return}
    login('',true);
    try{
      const r=await request('/ready');
      if(!r.ok)throw Error();
      if(!(await r.json()).ready){login(msg.setup);return}
      const verifier=random(),state=random();
      const challenge=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
      if(!modal.open||!$('#startGitHub'))return;
      sessionStorage.setItem(pendingKey,JSON.stringify({state,verifier,expires:Date.now()+600000}));
      sessionStorage.removeItem(activeKey);
      location.assign(service+'/login?'+new URLSearchParams({challenge,state}));
    }catch{login('无法启动 GitHub 登录。请检查网络连接和浏览器存储权限。')}
  }
  async function finish(){
    if(!trusted())return;
    login('',true);
    const onCancel=e=>e.preventDefault();
    modal.addEventListener('cancel',onCancel);
    let api,revoke;
    try{
      const flow=JSON.parse(sessionStorage.getItem(pendingKey));
      sessionStorage.removeItem(pendingKey);sessionStorage.removeItem(activeKey);
      if(callback.get('github')!=='ok')throw {readerMessage:msg[callback.get('github')]||msg.cancelled};
      if(!flow||flow.expires<Date.now()||flow.state!==callback.get('state'))throw {readerMessage:msg.invalid};
      await lockDevice();
      const response=await request('/exchange',{state:flow.state,verifier:flow.verifier,
        code:callback.get('code'),proof:callback.get('proof'),until:callback.get('until')});
      for(const k of [...callback.keys()])callback.delete(k);
      const data=await response.json();
      if(!response.ok||!data.token)throw {readerMessage:msg[data.error]||msg.service};
      // Only a PKCE verifier and a non-secret reload flag use sessionStorage.
      // No user access token or refresh token is persisted in browser storage.
      revoke=async()=>{try{await request('/logout',{token:data.token})}catch{}finally{data.token=''}};
      api=GitHubLibrary.session(data.token,Date.now()+Math.min(data.ttl,28800)*1000);
      const {login:who,tip}=await api.connect(),cache=await privateCache(tip.data.cacheSeed);
      const local=[...catalog.values()].filter(p=>p.id!=='demo');
      cloud=createSync(api,cache,who,tip,local);
      dropSession=revoke;
      database?.close();database=null;dbWarned=false;catalog.clear();
      try{sessionStorage.setItem(activeKey,'yes')}catch{}
      await recover();
      if(modal.open)modal.close();
      if($('#cloudBtn').classList.contains('attention'))account();
    }catch(e){
      if(!cloud){api?.close();release?.();release=null;revoke?.()}
      login(e.readerMessage||'无法完成 GitHub 登录，请检查网络后重试。');
    }finally{modal.removeEventListener('cancel',onCancel)}
  }
  function account(){
    if(!cloud)return login();
    openDialog('账号与同步',`<div class="dlgBody cloudBody">
      <div class="identity"><span>${ico('lock')}</span><div><strong>${esc(cloud.account)}</strong>
        <a target="_blank" rel="noopener noreferrer" href="${GithubHome}">shumai-library ↗</a></div>
        <span id="paperCount"></span></div>
      <div class="cloudBar"><p id="syncState" role="status"></p>
        <button id="retrySync" class="mainBtn">立即同步</button>
        <button id="loginAgain" class="mainBtn" hidden>重新连接</button>
      </div>
      <p>论文文字、阅读位置、已读标记、节点校对和个人释义会自动同步到 GitHub 私有仓库。</p>
      <p class="hint">示例、原始 PDF 和外观设置留在本机。Git 提交历史会保留旧版本。</p>
      <div class="cloudActions">
        <button id="readLocal" class="outline">从本机导入${cloud.localBooks.length?'（'+cloud.localBooks.length+'）':''}</button>
        <button id="accountBackup" class="outline">${ico('archive')}备份与恢复</button>
      </div>
      <p class="hint">本机书架与云端书架独立保存，导入时可选择文章。</p>
      <p id="accountError" class="error" hidden></p></div>
      <div class="dlgBottom"><button id="leave" class="plainLink">退出登录</button>
        <button class="outline" data-cancel>关闭</button></div>`,'accountPanel');
    cloud.show();
    $('#readLocal').onclick=()=>{
      try{Backups.preview(JSON.stringify({format:'shumai-library-1',papers:cloud.localBooks}))}
      catch(e){$('#accountError').hidden=false;$('#accountError').textContent=e.message}
    };
    $('#accountBackup').onclick=Backups.open;
    $('#retrySync').onclick=()=>cloud.sync();
    $('#leave').onclick=()=>leave(false);
    $('#loginAgain').onclick=()=>leave(true);
  }
  function leave(renew){
    const n=cloud.pending();
    openDialog(renew?'重新连接 GitHub':'退出私人论文库',`<div class="dlgBody cloudBody">
      <div>${renew?'将重新使用 GitHub 账号授权。':'退出后返回本机书架。其他设备和 GitHub 账号本身不受影响。'}</div>
      <p class="hint">${n?'还有 '+n+' 篇未同步，重新登录后会从本机加密缓存继续同步。':'私人论文库会保留在 GitHub 私有仓库。'}</p>
      ${dbWarned?'<p class="warning">本机缓存异常，请先备份未同步的更改。</p>':''}
      </div><div class="dlgBottom"><button data-cancel class="outline">取消</button>
      <button id="signOut" class="mainBtn">${renew?'继续':'退出登录'}</button></div>`,'accountPanel');
    $('#signOut').onclick=async e=>{
      e.currentTarget.disabled=true;
      try{sessionStorage.removeItem(activeKey)}catch{}
      await cloud.stop();release?.();
      await dropSession?.();dropSession=null;
      document.title='数脉';document.body.replaceChildren();location.replace(renew?'./?sync=1':'./');
    };
  }

  function init(){
    const button=$('#cloudBtn');
    if(!service){button.hidden=true;return}
    button.disabled=false;
    button.onclick=()=>cloud?account():begin();
    if(callback.has('github')){finish();return}
    const url=new URL(location.href),open=url.searchParams.get('sync')==='1';
    if(open){url.searchParams.delete('sync');history.replaceState(null,'',url.href)}
    if(modal.open)return;
    if(open){login();return}
    try{
      if(sessionStorage.getItem(activeKey)==='yes'&&performance.getEntriesByType('navigation')[0]?.type==='reload')begin();
    }catch{}
  }
  return {init};
})();
