'use strict';
// One private Git commit per batch. The public Pages tree is never a write target.
const GitHubLibrary=(()=>{
  const owner=191920382,repoId=1509991242,repo='Yuhang-Bai/shumai-library';
  const base='/repos/'+repo,root='shumai/v1/',index=root+'library.json';
  const format='shumai-github-1',file=id=>root+'papers/'+id+'.json';
  const valid=v=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
  const oid=v=>typeof v==='string'&&/^[0-9a-f]{40}$/.test(v);
  const fail=(message,status=0)=>Object.assign(new Error(message),{status,readerMessage:message});
  const corrupt=()=>fail('云端文件格式异常，已停止写入。请保留备份并检查私有仓库。');
  function validate(raw){
    if(raw?.format!==format||!Array.isArray(raw.papers)||typeof raw.cacheSeed!=='string'||
       !/^[a-zA-Z0-9+/]{43}=$/.test(raw.cacheSeed))throw corrupt();
    const ids=new Set();
    for(const v of raw.papers){
      if(!valid(v?.id)||ids.has(v.id)||!valid(v.revision)||!Number.isSafeInteger(v.modified))throw corrupt();
      ids.add(v.id);
      if(v.deleted===true)continue;
      const s=v.state;
      if(v.deleted||!valid(v.body)||!Array.isArray(s?.read)||s.read.some(n=>typeof n!=='string')||
        typeof s.done!=='boolean'||!Number.isSafeInteger(s.total)||s.total<1||
        (s.selected!=null&&typeof s.selected!=='string'))throw corrupt();
    }
    return raw;
  }
  function session(credential,until=Infinity){
    let closed=false,last=null;
    const stop=new AbortController();
    async function api(path,{method='GET',payload,raw=false}={}){
      if(closed)throw fail('已退出登录。');
      if(Date.now()>=until)throw fail('GitHub 登录已过期，请重新登录。',401);
      const headers={Authorization:'Bearer '+credential,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json'};
      if(payload)headers['Content-Type']='application/json';
      const controller=new AbortController(),cancel=()=>controller.abort();
      stop.signal.addEventListener('abort',cancel);
      const timer=setTimeout(cancel,30000);
      try{
        const r=await fetch('https://api.github.com'+path,{method,headers,
          body:payload?JSON.stringify(payload):undefined,mode:'cors',credentials:'omit',
          cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
        if(!r.ok){
          const code=r.status;
          if(code===401)throw fail('GitHub 授权无效或已过期，请重新连接。',401);
          if(code===429||r.headers.get('X-RateLimit-Remaining')==='0'||r.headers.get('Retry-After'))
            throw fail('GitHub 请求过于频繁，稍后会自动重试。',429);
          if(code===403||code===404)throw fail('无法访问私人论文库，请检查仓库选择和 Contents 读写权限。',code);
          if(code===413)throw fail('提交内容过大，请先导出备份。',code);
          throw fail('GitHub 同步未完成（'+code+'），请稍后重试。',code);
        }
        return await r.json();
      }finally{
        clearTimeout(timer);stop.signal.removeEventListener('abort',cancel);
      }
    }
    async function guard(){
      const r=await api(base);
      if(r.id!==repoId||r.owner?.id!==owner||r.full_name!==repo||r.private!==true||
         r.visibility!=='private'||r.fork||r.has_pages||r.archived||r.default_branch!=='main')
        throw fail('目标仓库身份或可见性已改变。已停止同步，避免泄露论文。',451);
    }
    async function head(){
      const row=await api(base+'/branches/main');
      const sha=row.commit?.sha,tree=row.commit?.commit?.tree?.sha;
      if(!oid(sha)||!oid(tree))throw corrupt();
      return {sha,tree};
    }
    function get(path,sha){
      if(!oid(sha))throw corrupt();
      return api(base+'/contents/'+path+'?ref='+sha,{raw:true});
    }
    async function snapshot(){
      const point=await head();
      if(last?.sha===point.sha)return last;
      const data=validate(await get(index,point.sha));
      if(last&&last.data.cacheSeed!==data.cacheSeed)throw corrupt();
      return last={...point,data};
    }
    async function documentAt(id,sha){
      if(!valid(id))throw corrupt();
      const d=await get(file(id),sha);
      if(typeof d?.title!=='string'||typeof d.text!=='string'||!d.text.trim()||
        !Array.isArray(d.glossary)||!d.edits||typeof d.edits!=='object')throw corrupt();
      return {title:d.title,text:d.text,edits:d.edits,glossary:d.glossary};
    }
    async function connect(){
      const who=await api('/user');
      if(who.id!==owner)throw fail('此论文库仅限站主的 GitHub 账号。请切换账号后重试。',401);
      await guard();
      const tip=await snapshot();
      return {login:who.login,tip};
    }
    async function commit(tip,data,docs){
      if(!tip||tip!==last||data.cacheSeed!==tip.data.cacheSeed)throw corrupt();
      validate(data);
      const blob=(path,obj)=>({path,mode:'100644',type:'blob',content:JSON.stringify(obj)+'\n'});
      const tree=[blob(index,data)];
      for(const [id,doc] of docs){
        if(!valid(id))throw corrupt();
        tree.push(doc?blob(file(id),doc):{path:file(id),mode:'100644',type:'blob',sha:null});
      }
      // Verify the destination immediately before transferring any private data.
      await guard();
      const made=await api(base+'/git/trees',{method:'POST',payload:{base_tree:tip.tree,tree}});
      if(!oid(made.sha))throw corrupt();
      const next=await api(base+'/git/commits',{method:'POST',payload:{
        message:'Sync Shumai reading library',parents:[tip.sha],tree:made.sha}});
      if(!oid(next.sha)||next.tree?.sha!==made.sha||next.parents?.[0]?.sha!==tip.sha)throw corrupt();
      try{
        const ref=await api(base+'/git/refs/heads/main',{method:'PATCH',payload:{sha:next.sha,force:false}});
        if(ref.object?.sha!==next.sha)throw corrupt();
      }catch(e){
        // Only rebase on a real concurrent update, not a branch protection error.
        if([409,422].includes(e.status)&&(await head()).sha!==tip.sha)
          throw fail('另一台设备刚刚更新了论文库，正在重新合并。',409);
        throw e;
      }
      last={data,sha:next.sha,tree:made.sha};
    }
    return {connect,snapshot,documentAt,commit,close(){closed=true;credential='';stop.abort();last=null}};
  }
  return {session,repo};
})();
