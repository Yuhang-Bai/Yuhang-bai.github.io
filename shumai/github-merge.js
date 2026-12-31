'use strict';
const LibraryMerge=(()=>{
  const state=p=>({done:!!p.done,read:[...p.read],selected:p.selected,total:p.total});
  const body=p=>({title:p.title,text:p.text,edits:p.edits||{},glossary:p.glossary||[]});
  function progress(base,local,remote){
    const from=new Set(base.read),here=new Set(local.read),read=new Set(remote.read);
    for(const id of from)if(!here.has(id))read.delete(id);
    for(const id of here)if(!from.has(id))read.add(id);
    return {...remote,read:[...read],done:base.done===local.done?remote.done:local.done,
      selected:base.selected===local.selected?remote.selected:local.selected};
  }
  function accepted(v){
    return {revision:v.revision,body:v.body,base:v.state,deleted:!!v.deleted,dirty:false};
  }
  function reconcile(v,doc,local,m){
    const meta=accepted(v);
    let paper=v.deleted?null:{...doc,...v.state,read:[...v.state.read],id:v.id,time:v.modified};
    if(!m?.dirty||m.op===v.revision)return {meta,paper};
    if(m.deleted)return {meta,paper,kept:!!paper};
    if(!local)throw Error('Missing unsynced paper');
    const sameText=paper?.text===local.text;
    const sameEdits=paper&&JSON.stringify(body(local))===JSON.stringify(body(paper));
    // A conflicting edit is never silently overwritten, including an edit
    // that raced a deletion. A second copy gets its own identity.
    if(v.deleted||!m.base||!sameText||(!sameEdits&&m.body!==v.body&&m.contentOp)){
      if(sameEdits&&JSON.stringify(state(local))===JSON.stringify(state(paper)))return {meta,paper};
      const copy={...local,id:crypto.randomUUID(),title:local.title+'（冲突副本）',time:Date.now()};
      return {meta,paper,copy};
    }
    const combined=progress(m.base,state(local),v.state);
    if(m.contentOp){
      Object.assign(paper,body(local));combined.total=local.total;
      meta.contentOp=m.contentOp;
    }
    Object.assign(paper,combined,{time:Math.max(local.time,paper.time)});
    if(meta.contentOp||JSON.stringify(combined)!==JSON.stringify(v.state))
      Object.assign(meta,{dirty:true,op:crypto.randomUUID()});
    return {meta,paper};
  }
  function prepare(tip,versions,catalog){
    const docs=new Map(),sent=new Map(),rows=new Map(tip.data.papers.map(r=>[r.id,r]));
    for(const [id,m] of versions){
      if(!m.dirty)continue;
      const prev=rows.get(id);
      if(prev?.revision!==m.revision)throw Error('Stale local base');
      let row={id,revision:m.op,modified:Date.now()};
      if(m.deleted){
        row.deleted=true;
        if(prev&&!prev.deleted)docs.set(id,null);
      }else{
        const p=catalog.get(id);
        Object.assign(row,{state:state(p),body:m.contentOp||m.body,modified:p.time});
        if(!prev||m.contentOp)docs.set(id,body(p));
      }
      rows.set(id,row);sent.set(id,{m,row});
    }
    return {data:{...tip.data,papers:[...rows.values()]},docs,sent};
  }
  function ack(m,row,now){
    if(now.op===m.op)return accepted(row);
    // New edits made during a network write stay in the outbox.
    const next={...now,revision:row.revision,body:row.body,base:row.state};
    if(now.contentOp===m.contentOp)delete next.contentOp;
    return next;
  }
  return {body,reconcile,prepare,ack};
})();
