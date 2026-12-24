'use strict';
// The private host supplies a user only after platform sign-in. The public
// reader has no session, makes no API calls and retains its original database.
const Cloud=(()=>{
  const meta=document.querySelector('meta[name="shumai-session"]');
  const account=meta?JSON.parse(decodeURIComponent(meta.content)):null;
  const databaseName=account?'shumai-user-v1:'+account.id:'shumai-reader-v1';
  const versions=new Map();
  const uid=()=>crypto.randomUUID();
  const pending=()=>[...versions.values()].filter(m=>m.dirty).length;
  const state=p=>({read:[...p.read],done:!!p.done,selected:p.selected,total:p.total||0});
  const content=p=>({title:p.title,text:p.text,edits:p.edits||{},glossary:p.glossary||[]});
  const endpoint=id=>'/api/papers/'+encodeURIComponent(id);
  let timer,running=false,retry=false,lastSync=0,note='',status='',initial=true,stopped=false;
  let generation=0;
  function show(value,message=''){
    status=value;note=message;
    const label=pending()&&value==='已同步'?'待同步':value;
    $('#cloudBtn span').textContent=label;
    $('#cloudBtn').title=message||'私人论文库 · '+label;
    $('#cloudBtn').classList.toggle('attention',['离线','需登录','同步失败'].includes(label));
    if($('#syncState'))$('#syncState').textContent=[label,pending()?pending()+' 篇待同步':'',message|| (lastSync?'上次同步 '+new Date(lastSync).toLocaleTimeString():'')].filter(Boolean).join(' · ');
    if($('#retrySync'))$('#retrySync').disabled=running;
  }
  function schedule(delay=1100){
    if(!account||stopped)return;
    clearTimeout(timer);
    timer=setTimeout(sync,delay);
  }
  function restore(paper){
    if(!account||!paper._cloud)return true;
    const m=paper._cloud;delete paper._cloud;
    versions.set(paper.id,m);
    return !m.deleted;
  }
  // One IndexedDB transaction persists the paper together with its outbox
  // entry. Neither the session nor revision bookkeeping enters JSON exports.
  function snapshot(id,m){
    return {...(m.deleted?{id}:catalog.get(id)),_cloud:m};
  }
  function stage(id,documentChanged,deleted=false){
    const prev=versions.get(id)||{};
    const m={...prev,op:uid(),dirty:true,deleted,
      contentOp:documentChanged||!prev.body?uid():prev.contentOp};
    versions.set(id,m);generation++;
    show(navigator.onLine?'待同步':'离线');schedule();
    return snapshot(id,m);
  }
  function record(p,changed=false){
    if(!account||p.id==='demo')return p;
    return stage(p.id,changed);
  }
  function remove(id){
    if(account)return storePaper(stage(id,false,true));
    if(database)database.transaction('papers','readwrite').objectStore('papers').delete(id);
  }
  async function request(url,payload){
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),35000);
    try{
      const config={signal:ctrl.signal,cache:'no-store',redirect:'manual',credentials:'same-origin',
        headers:{'X-Shumai-Account':encodeURIComponent(account.id)}};
      if(payload){
        config.method='PUT';config.headers['Content-Type']='application/json';config.body=JSON.stringify(payload);
      }
      const res=await fetch(url,config);
      if(!res.ok||!res.headers.get('content-type')?.includes('application/json')){
        const error=Error('同步请求失败');
        error.status=res.type==='opaqueredirect'||res.ok?401:res.status;throw error;
      }
      return await res.json();
    }finally{clearTimeout(timeout)}
  }
  function saveMeta(id,m){
    versions.set(id,m);
    return storePaper(snapshot(id,m));
  }
  async function send(id,m){
    const p=catalog.get(id);
    const payload={op:m.op,base:m.revision||null,deleted:m.deleted};
    if(!m.deleted){
      payload.state=state(p);
      if(m.contentOp||!m.body)payload.document=content(p);
    }
    const ack=await request(endpoint(id),payload);
    const now=versions.get(id);
    if(!now||stopped)return;
    const next={...now,revision:ack.revision,body:ack.body,base:payload.state,dirty:now.op!==m.op};
    if(now.contentOp===m.contentOp)delete next.contentOp;
    if(!next.dirty&&!next.deleted)catalog.get(id).time=ack.modified;
    await saveMeta(id,next);
  }
  // Merge independent checks and unchecks against the last shared version.
  function combine(base,local,remote){
    const before=new Set(base.read),here=new Set(local.read),read=new Set(remote.read);
    for(const id of before)if(!here.has(id))read.delete(id);
    for(const id of here)if(!before.has(id))read.add(id);
    return {...remote,read:[...read],
      done:base.done===local.done?remote.done:local.done,
      selected:base.selected===local.selected?remote.selected:local.selected};
  }
  function updateReader(p,replace){
    if(p.id!==article?.id)return;
    if(replace){
      loadArticle(p,null,true,false);return;
    }
    article=p;updateHead();readButton();highlight();
    if(mode==='list')renderList();
  }
  const editing=()=>$('#dialog').open&&!$('#dialog').classList.contains('accountPanel');
  async function receive(row,m){
    const id=row.id,remote=row.deleted?row:await request(endpoint(id)+(m?.body?'?known='+encodeURIComponent(m.body):''));
    if(versions.get(id)!==m||editing()||stopped){retry=true;return}
    const local=catalog.get(id),changed=m?.body!==remote.body;
    const base={revision:remote.revision,body:remote.body,base:remote.state,dirty:false,deleted:remote.deleted};
    let merged;
    if(m?.dirty&&m.op!==remote.revision){
      if(m.deleted&&!remote.deleted){
        notify('另一台设备更新了文章，已保留云端版本。如仍需删除，请再次移除。');
      }else if(local&&(remote.deleted||changed||!m.base)){
        // Never overwrite a competing edit, or resurrect an explicitly removed ID.
        const copy={...local,id:uid(),title:local.title+'（本机副本）',time:Date.now()};
        catalog.set(copy.id,copy);
        storePaper(record(copy,true));
        notify('检测到另一台设备修改或删除了同一篇文章，已另存本机副本。');
      }else if(local){
        merged=combine(m.base,state(local),remote.state);
      }
    }
    try{localStorage.removeItem(progressKey(id))}catch{}
    if(remote.deleted){
      catalog.delete(id);
      if(article?.id===id)loadArticle(catalog.get('demo'),null,true,false);
    }else{
      const doc=remote.document||content(local);
      const next={...doc,...(merged||remote.state),time:remote.modified,id};
      if(!doc?.text||!Array.isArray(next.read))throw Error('文章读取失败');
      if(merged)Object.assign(base,{dirty:true,op:uid(),contentOp:m.contentOp});
      catalog.set(id,next);
      updateReader(next,changed);
    }
    await saveMeta(id,base);
  }
  async function sync(){
    if(!account||stopped)return;
    if(running){retry=true;return}
    if(!navigator.onLine){show('离线','联网后自动同步');return}
    if(editing()){schedule(2500);return}
    clearTimeout(timer);
    const started=generation;
    running=true;retry=false;show('同步中');
    try{
      const list=await request('/api/library');
      if(!Array.isArray(list.papers))throw Error('未能读取云端目录');
      let failure;
      for(const row of list.papers){
        const m=versions.get(row.id);
        if(m?.revision===row.revision)continue;
        if(editing()||stopped){retry=true;break}
        await receive(row,m);
      }
      if(initial&&!retry&&!editing()&&(article?.id==='demo'||started===0)&&generation===started){
        const p=[...catalog.values()].filter(x=>x.id!=='demo').sort((a,b)=>b.time-a.time)[0];
        if(p&&!stopped&&(p.id!==article?.id||current!==p.selected))loadArticle(p,null,true,false);
      }
      if(!retry)initial=false;
      for(const [id,m] of versions){
        if(!m.dirty||stopped)continue;
        try{await send(id,m)}
        catch(e){if(e.status===409){retry=true;continue}failure=e;if(e.status!==413)break}
      }
      if(failure)throw failure;
      if(!retry&&!pending())lastSync=Date.now();
      show(retry||pending()?'待同步':'已同步');
      if(!$('#shelf').hidden){$('#shelf').hidden=true;toggleShelf()}
    }catch(e){
      const auth=e.status===401||e.status===403;
      show(auth?'需登录':navigator.onLine?'同步失败':'离线',auth?'会话已过期，请重新登录。':e.status===413?'文章超过 12 MiB 上传限制。':'连接暂时中断，稍后自动重试。');
    }finally{
      running=false;
      if($('#retrySync'))$('#retrySync').disabled=false;
      if(retry)schedule(1250);
    }
  }
  function start(){
    AccountUI.init();
    if(!account)return;
    window.addEventListener('online',()=>schedule(50));
    window.addEventListener('offline',()=>show('离线','联网后自动同步'));
    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(150);else if(pending())sync()});
    setInterval(()=>{if(!document.hidden&&!running)sync()},45000);
    sync();
  }
  return {account,databaseName,record,remove,restore,start,sync,pending,
    importBackup:papers=>AccountUI.offer(papers),
    stop(){stopped=true;clearTimeout(timer);database?.close()},
    info(){show(status,note);return status}};
})();
