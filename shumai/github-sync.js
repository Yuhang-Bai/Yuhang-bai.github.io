'use strict';
function createSync(api,cache,account,first,localBooks){
  const versions=new Map(),uid=()=>crypto.randomUUID();
  let timer,busy=false,again=false,stopped=false,firstRead=true,writes=0;
  let publishing=null,nextTry=0;
  let status='同步中',notice='',lastSync=0,auth=false,failures=0,paused=false,generation=0;
  const databaseName='shumai-github-library-v1';
  const pending=()=>[...versions.values()].filter(v=>v.dirty).length;
  function show(value=status,message=notice){
    if(stopped)return;
    status=value;notice=message;
    const n=pending(),label=auth?'需登录':paused?'已暂停':value;
    const button=$('#cloudBtn');
    button.querySelector('span').textContent=label;
    button.title='GitHub · '+(message||label);
    button.setAttribute('aria-label','账号与同步 · '+label);
    button.classList.toggle('attention',['离线','需登录','同步失败','已暂停'].includes(label));
    button.classList.toggle('synced',label==='已同步');
    if($('#syncState')){
      $('#syncState').textContent=[label,n?n+' 篇待同步':'',
        message||(lastSync?'上次同步 '+new Date(lastSync).toLocaleTimeString():'')].filter(Boolean).join(' · ');
      $('#syncState').dataset.state=label;
      $('#retrySync').disabled=busy||!!writes;
      $('#retrySync').hidden=auth;
      $('#loginAgain').hidden=!auth;
      $('#paperCount').textContent=(catalog.size-Number(catalog.has('demo')))+' 篇文章';
      $('#readLocal').disabled=firstRead||!localBooks.length||busy;
    }
  }
  function schedule(delay=2400){
    if(stopped||auth||paused)return;
    clearTimeout(timer);
    timer=setTimeout(sync,Math.max(delay,nextTry-Date.now()));
  }
  function restore(paper){
    const m=paper._cloud;delete paper._cloud;
    if(!m||paper.id==='demo')return false;
    versions.set(paper.id,m);
    return !m.deleted;
  }
  const snapshot=(id,m)=>({...(!m.deleted?catalog.get(id):{id}),_cloud:m});
  function stage(id,body,deleted=false){
    const prev=versions.get(id)||{};
    return {...prev,dirty:true,op:uid(),deleted,contentOp:body||!prev.body?uid():prev.contentOp};
  }
  function changed(){
    generation++;
    show(navigator.onLine?'待同步':'离线',auth||paused?notice:'');
    schedule();
  }
  function save(p,body){
    if(p.id==='demo')return Promise.resolve(true);
    const m=stage(p.id,body);
    versions.set(p.id,m);changed();
    return cache.write([snapshot(p.id,m)]);
  }
  async function remove(id){
    writes++;
    try{
      // Wait for any acknowledgment already coming back, so a late ACK
      // cannot overwrite the cached tombstone with an earlier paper.
      if(publishing)await publishing.catch(()=>{});
      if(stopped)return false;
      const m=stage(id,false,true);
      if(!await cache.write([{id,_cloud:m}]))return false;
      versions.set(id,m);changed();return true;
    }finally{writes--}
  }
  async function insert(papers){
    writes++;
    try{
      const records=papers.map(p=>({...p,_cloud:stage(p.id,true)}));
      if(!await cache.write(records,'add'))return false;
      for(const p of records)versions.set(p.id,p._cloud);
      changed();return true;
    }finally{writes--}
  }
  const editing=()=>!!writes||($('#dialog').open&&!$('#dialog').classList.contains('accountPanel'))||
      !$('#lookup').hidden;
  function refresh(p,force){
    if(article?.id!==p.id)return;
    if(force){loadArticle(p,null,!$('#detail').hidden,false);return}
    article=p;updateHead();readButton();highlight();
    if(mode==='list')renderList();
  }
  async function receive(v,tip){
    const m=versions.get(v.id),here=catalog.get(v.id);
    const changedBody=m?.body!==v.body||!here;
    const doc=v.deleted?null:changedBody?await api.documentAt(v.id,tip.sha):LibraryMerge.body(here);
    if(stopped||editing()||m!==versions.get(v.id)){again=true;return}
    const {paper,meta,copy,kept}=LibraryMerge.reconcile(v,doc,here,m);
    const records=[];
    if(copy){
      const staged=stage(copy.id,true);
      catalog.set(copy.id,copy);versions.set(copy.id,staged);
      records.push(snapshot(copy.id,staged));
      notify('两台设备上的改动不同，已保留冲突副本。');
    }else if(kept)notify('另一台设备修改了文章，已保留云端版本。如需移除，请再次确认。');
    if(paper){
      catalog.set(v.id,paper);
      refresh(paper,changedBody||(current!==paper.selected&&!m?.dirty));
    }else{
      catalog.delete(v.id);
      if(article?.id===v.id)loadArticle(catalog.get('demo'),null,true,false);
    }
    versions.set(v.id,meta);
    records.push(snapshot(v.id,meta));
    await cache.write(records);
  }
  async function sync(){
    if(stopped||auth)return;
    if(Date.now()<nextTry){schedule(1000);return}
    if(busy){again=true;return}
    if(!navigator.onLine){show('离线','联网后自动重试');return}
    if(editing()){schedule(1800);return}
    clearTimeout(timer);busy=true;again=false;paused=false;
    const started=generation;
    if(firstRead||pending())show('同步中','');
    try{
      const tip=first||await api.snapshot();
      first=null;
      if(stopped)return;
      const remoteIds=new Set(tip.data.papers.map(v=>v.id));
      for(const [id,m] of versions)if(m.revision&&!remoteIds.has(id))
        throw Object.assign(Error(),{status:451,readerMessage:'云端目录缺少历史版本，已暂停写入。请先导出备份。'});
      for(const row of tip.data.papers){
        if(stopped)return;
        if(editing()){again=true;return}
        if(row.revision!==versions.get(row.id)?.revision)await receive(row,tip);
        if(again)return;
      }
      if(stopped)return;
      if(editing()){again=true;return}
      if(firstRead&&generation===started&&started===0){
        const p=[...catalog.values()].filter(x=>x.id!=='demo').sort((a,b)=>b.time-a.time)[0];
        if(p&&(article?.id!==p.id||p.selected!==current))loadArticle(p,null,true,false);
      }
      firstRead=false;
      if(pending()){
        const {data,docs,sent}=LibraryMerge.prepare(tip,versions,catalog);
        publishing=(async()=>{
          await api.commit(tip,data,docs);
          if(stopped)return;
          const records=[];
          for(const [id,{m,row}] of sent){
            const next=LibraryMerge.ack(m,row,versions.get(id));
            versions.set(id,next);records.push(snapshot(id,next));
          }
          await cache.write(records);
        })();
        try{await publishing}finally{publishing=null}
      }
      if(stopped)return;
      failures=0;again=again||!!pending();
      if(!again)lastSync=Date.now();
      show(again?'待同步':'已同步','');
      if(!$('#shelf').hidden){$('#shelf').hidden=true;toggleShelf()}
    }catch(e){
      if(stopped)return;
      auth=[401,403,404].includes(e.status);
      paused=e.status===451||e.status===413;
      if(e.status===429)nextTry=Date.now()+90000;
      failures++;
      show(e.status===409?'待同步':navigator.onLine?'同步失败':'离线',
        e.readerMessage||'更改保留在本机，稍后自动重试。');
      again=false;
      if(navigator.onLine)schedule(e.status===429?90000:e.status===409?1600:Math.min(60000,3000*2**failures));
    }finally{
      busy=false;show();
      if(again)schedule(1900);
    }
  }
  function start(){
    addEventListener('online',()=>schedule(80));
    addEventListener('offline',()=>show('离线','联网后自动重试'));
    addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
    document.addEventListener('visibilitychange',()=>{
      if(stopped||paused||auth)return;
      if(!document.hidden)schedule(180);else if(pending()&&!busy)sync();
    });
    addEventListener('beforeunload',e=>{
      if(!stopped&&(cache.busy()||pending())){e.preventDefault();e.returnValue=''}
    });
    setInterval(()=>{if(!document.hidden&&!busy&&!failures&&!paused&&!auth)sync()},60000);
    return sync();
  }
  async function stop(){
    stopped=true;clearTimeout(timer);api.close();
    await cache.flush();database?.close();
  }
  return {account,databaseName,cache,restore,start,sync,pending,save,remove,insert,show,stop,localBooks};
}
