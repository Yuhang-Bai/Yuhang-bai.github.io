/* Layout: prerequisites first. Keep back-edges for mutually referring results. */
const AtlasGraph=(()=>{
  let W=184,H=78;
  function layout(nodes,compact=false,short=false){
    W=compact?148:184;H=compact?98:78;
    const X=compact?169:264,Y=compact?176:short?133:156;
    const ids=new Set(nodes.map(n=>n.id)),rows=[],rank=new Map(), queue=[],left=new Set(ids);
    const indeg=new Map(),byId=new Map(nodes.map(n=>[n.id,n]));
    const order=new Map(nodes.map((n,i)=>[n.id,i]));
    for(const n of nodes){
      const cnt=n.deps.filter(d=>ids.has(d.id)).length;
      indeg.set(n.id,cnt);if(!cnt)queue.push(n);
    }
    let k=0;
    while(left.size){
      if(k===queue.length){
        let best;for(const id of left)if(!best||indeg.get(id)<indeg.get(best))best=id;
        queue.push(byId.get(best));
      }
      const n=queue[k++];
      if(!left.delete(n.id))continue;
      let r=0;
      for(const d of n.deps)if(rank.has(d.id))r=Math.max(r,rank.get(d.id)+1);
      rank.set(n.id,r);(rows[r]??=[]).push(n);
      for(const u of n.used)if(left.has(u.id)){
        const count=indeg.get(u.id)-1;indeg.set(u.id,count);if(!count)queue.push(byId.get(u.id));
      }
    }
    const coords=new Map();
    const put=(row,r)=>row.forEach((n,j)=>coords.set(n.id,{x:X*(j-(row.length-1)/2),y:Y*r,r}));
    for(const [i,row] of rows.entries()){row.sort((a,b)=>order.get(a.id)-order.get(b.id));put(row,i)}
    for(let pass=0;pass<4;pass++){
      const reverse=pass%2;
      for(let iter=1;iter<rows.length;iter++){
        const i=reverse?rows.length-1-iter:iter,row=rows[i];
        const targets=new Map();
        for(const n of row){
          const near=(reverse?n.used:n.deps).map(d=>coords.get(d.id)).filter(c=>c&&Math.abs(c.r-i)===1);
          targets.set(n.id,near.length?near.reduce((s,c)=>s+c.x,0)/near.length:coords.get(n.id).x);
        }
        row.sort((a,b)=>targets.get(a.id)-targets.get(b.id));put(row,i);
      }
    }
    // A wide, unconnected collection is more useful as a grid than a single distant row.
    if(rows.length===1&&nodes.length>4){
      const cols=Math.ceil(Math.sqrt(nodes.length*0.88));
      nodes.forEach((n,i)=>coords.set(n.id,{x:(i%cols)*X,y:Math.floor(i/cols)*Y,r:0}));
    }
    const edges=[];
    for(const n of nodes)for(const d of n.deps){
      const a=coords.get(d.id),b=coords.get(n.id);
      if(!a||!b)continue;
      edges.push({from:d.id,to:n.id,kind:d.type,a,b,where:d.where});
    }
    return {coords,edges};
  }
  function connect(edge,coords){
    const a=coords.get(edge.from),b=coords.get(edge.to),dx=b.x-a.x,dy=b.y-a.y;
    const sign=Math.sign(dx)||1;
    let x=a.x,y=a.y+H/2,tx=b.x,ty=b.y-H/2-3;
    if(dy<H+15){
      const dir=dy<0? (a.x<0?-1:1):sign;
      if(Math.abs(dx)>W+10&&Math.abs(dy)<H+10){
        x=a.x+W/2*sign;tx=b.x-(W/2+3)*sign;
        const y1=a.y,y2=b.y,mid=(x+tx)/2;
        return `M${x} ${y1} C${mid} ${y1} ${mid} ${y2} ${tx} ${y2}`;
      }
      const outer=(dir>0?Math.max(a.x,b.x):Math.min(a.x,b.x))+dir*(W/2+80);
      return `M${a.x+dir*W/2} ${a.y} C${outer} ${a.y} ${outer} ${b.y} ${b.x+dir*(W/2+3)} ${b.y}`;
    }
    if(b.r-a.r>1){
      // Route a spanning edge in a free vertical corridor through intervening layers.
      const blocked=[...coords.values()].filter(p=>p.y>a.y+H&&p.y<b.y-H);
      const occupied=t=>blocked.some(p=>Math.abs(p.x-t)<W/2+9);
      let lane=a.x;
      if(occupied(lane)){
        const side=a.x===0?sign:Math.sign(a.x);
        for(let step=1;step<=blocked.length*5+8;step++){
          const dist=32*step;
          if(!occupied(a.x+side*dist)){lane=a.x+side*dist;break}
          if(!occupied(a.x-side*dist)){lane=a.x-side*dist;break}
        }
      }
      const y1=y+37,y2=ty-37,dir=lane<tx?-1:1;
      const start=`M${x} ${y} C${x} ${y+23} ${lane} ${y1-18} ${lane} ${y1}`;
      if(Math.abs(lane-tx)>W/2+40){
        const dest=tx+dir*(W/2+3),r=Math.min(34,Math.abs(lane-dest)/2);
        return start+` L${lane} ${b.y-r} Q${lane} ${b.y} ${lane-dir*r} ${b.y} L${dest} ${b.y}`;
      }
      return start+` L${lane} ${y2} C${lane} ${y2+21} ${tx} ${ty-20} ${tx} ${ty}`;
    }
    x+=sign*Math.min(29,Math.abs(dx)*0.22);
    tx-=sign*Math.min(29,Math.abs(dx)*0.22);
    const bend=(ty-y)*0.55;
    return `M${x} ${y} C${x} ${y+bend} ${tx} ${ty-bend} ${tx} ${ty}`;
  }
  function bounds(coords){
    const vs=[...coords.values()];
    if(!vs.length)return {x:0,y:0,w:W,h:H};
    const xs=vs.map(c=>c.x),ys=vs.map(c=>c.y);
    return {x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,w:Math.max(...xs)-Math.min(...xs)+W,h:Math.max(...ys)-Math.min(...ys)+H};
  }
  return {layout,connect,bounds};
})();
if(typeof module!=='undefined')module.exports=AtlasGraph;
