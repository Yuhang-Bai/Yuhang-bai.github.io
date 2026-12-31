'use strict';
// Local and account libraries are separate. The private repo supplies the random
// cache key only after sign-in, so even a renewed credential opens pending edits.
async function privateCache(seed){
  const enc=new TextEncoder(),dec=new TextDecoder();
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(seed),c=>c.charCodeAt(0)),
    'AES-GCM',false,['encrypt','decrypt']);
  const algorithm=(id,iv)=>({name:'AES-GCM',iv,additionalData:enc.encode('shumai-cache-v1/'+id)});
  let queue=Promise.resolve(),pending=0;
  function write(records,mode='put'){
    // Snapshot synchronously: the reader mutates its active object in place.
    const rows=records.map(v=>[v.id,enc.encode(JSON.stringify(v))]);
    pending++;
    queue=queue.then(async()=>{
      const encoded=[];
      for(const [id,bytes] of rows){
        const iv=crypto.getRandomValues(new Uint8Array(12));
        const data=await crypto.subtle.encrypt(algorithm(id,iv),key,bytes);
        encoded.push({id,iv,data});
      }
      return writePapers(s=>{for(const item of encoded)s[mode](item)});
    }).catch(()=>{dbWarning();return false}).finally(()=>pending--);
    return queue;
  }
  async function read({id,iv,data}){
    const bytes=await crypto.subtle.decrypt(algorithm(id,iv),key,data);
    const item=JSON.parse(dec.decode(bytes));
    if(item?.id!==id)throw Error('cache mismatch');
    return item;
  }
  return {read,write,busy:()=>pending>0,flush:()=>queue};
}
