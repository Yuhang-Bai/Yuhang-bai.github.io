/* Layout: prerequisites first. Keep back-edges for mutually referring results. */
const AtlasGraph=(()=>{
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function layout(nodes,options={}){
    const {width=1200,height=410,anchor=null,vertical=options===true}=options;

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
    const put=(row,r)=>row.forEach((n,j)=>coords.set(n.id,{x:j-(row.length-1)/2,r}));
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
    const center=nodes.find(n=>n.id===anchor);
    let depth=rows.length,span=Math.max(1,...rows.map(row=>row.length));
    if(center){
      const parents=new Set(center.deps.map(d=>d.id));
      const before=nodes.filter(n=>parents.has(n.id)&&n!==center);
      const after=nodes.filter(n=>!parents.has(n.id)&&n!==center);
      put(before,0);put([center],1);put(after,2);
      depth=3;span=Math.max(1,before.length,after.length);
    }else if(depth===1&&nodes.length>4){
      depth=Math.ceil(Math.sqrt(nodes.length*(vertical?.65:1.2)));
      span=Math.ceil(nodes.length/depth);
      for(let i=0;i<depth;i++)put(nodes.slice(i*span,(i+1)*span),i);
    }
    const W=vertical?clamp((width-46)/2,136,207):clamp((width-3*58-60)/4,182,230);
    const H=vertical?66:height<248?64:height<305?70:76;
    const along=vertical?clamp((height-H-14)/Math.max(1,depth-1),H+27,121):
      clamp((Math.min(width*.86,width-78,1280)-W)/Math.max(1,depth-1),W+50,center?424:374);
    const across=vertical?W+19:clamp((height-H-16)/Math.max(1,Math.max(span,3)-1),H+16,112);
    for(const c of coords.values()){
      const lateral=c.x*across,level=c.r*along;
      c.x=vertical?lateral:level;c.y=vertical?level:lateral;c.w=W;c.h=H;c.vertical=vertical;
    }
    if(options.grid){
      const cols=options.grid,lines=Math.ceil(nodes.length/cols),dx=W+(vertical?18:28),dy=H+20;
      nodes.forEach((n,i)=>{
        const row=Math.floor(i/cols),count=Math.min(cols,nodes.length-row*cols);
        coords.set(n.id,{x:(i%cols-(count-1)/2)*dx,y:(row-(lines-1)/2)*dy,r:row,w:W,h:H,vertical});
      });
    }
    const edges=[];
    for(const n of nodes)for(const d of n.deps){
      // Leave term matches available to the reader and neighbourhood layout,
      // but reserve arrow ports only for the relationships shown on the map.
      if(options.hideTermEdges&&d.type==='term')continue;
      const a=coords.get(d.id),b=coords.get(n.id);
      if(!a||!b||(center&&d.id!==anchor&&n.id!==anchor))continue;
      edges.push({from:d.id,to:n.id,kind:d.type,a,b,where:d.where});
    }
    // Give incoming and outgoing lines separate ports in the same order as their endpoints.
    const sides=new Map();
    for(const edge of edges){
      for(const key of ['a','b']){
        const end=key+edge[key].r+':'+(key==='a'?edge.from:edge.to);
        if(!sides.has(end))sides.set(end,[]);
        sides.get(end).push(edge);
      }
    }
    for(const [side,group] of sides){
      const start=side[0]==='a',target=start?'b':'a',axis=vertical?'x':'y';
      const lane=e=>start&&e.b.r-e.a.r>1?e.a[axis]:e[target][axis];
      group.sort((p,q)=>lane(p)-lane(q)||q[target].r-p[target].r);
      const gap=Math.min(15,((vertical?W:H)-32)/Math.max(1,group.length-1));
      group.forEach((e,i)=>e[start?'out':'in']=(i-(group.length-1)/2)*gap);
    }
    return {coords,edges,W,H,vertical};
  }
  function connect(e,coords){
    const {a,b}=e,v=a.vertical;
    const axis=v?'y':'x',cross=v?'x':'y';
    const d=(v?a.h:a.w)/2,w=(v?a.w:a.h)/2;
    const xy=(x,y)=>v?y+' '+x:x+' '+y;
    const x=a[axis]+d,y=a[cross]+e.out,tx=b[axis]-d-3,ty=b[cross]+e.in;
    const start='M'+xy(x,y),end=xy(tx,ty);
    if(tx<x+8){
      const sign=b[cross]>=a[cross]?1:-1;
      const u=a[cross]+w*sign,t=b[cross]-(w+3)*sign;
      if(Math.abs(t-u)>10&&Math.abs(b[cross]-a[cross])>w*2+5){
        return 'M'+xy(a[axis],u)+' C'+xy(a[axis],(u+t)/2)+' '+xy(b[axis],(u+t)/2)+' '+xy(b[axis],t);
      }
      const out=Math.min(a[cross],b[cross])-w-78;
      return 'M'+xy(a[axis],a[cross]-w)+' C'+xy(a[axis],out)+' '+xy(b[axis],out)+' '+xy(b[axis],b[cross]-w-3);
    }
    if(b.r-a.r>1){
      // Select a corridor that leaves all the intermediate labels clear.
      const blocked=[];
      for(const c of coords.values())if(c!==a&&c!==b&&c[axis]+d>=x&&c[axis]-d<=tx)blocked.push(c[cross]);
      const free=n=>blocked.every(p=>Math.abs(p-n)>w+6);
      let lane=y;
      if(!free(lane)){
        const sign=Math.sign(y-ty)||1;
        for(let i=1;i<blocked.length*18+16;i++){
          if(free(y+sign*i*8)){lane=y+sign*i*8;break}
          if(free(y-sign*i*8)){lane=y-sign*i*8;break}
        }
      }
      const turn=Math.min((tx-x)/3,Math.max(34,(b[axis]-a[axis])/(b.r-a.r)-2*d-7));
      return start+' C'+xy(x+turn*.5,y)+' '+xy(x+turn*.5,lane)+' '+xy(x+turn,lane)+
        ' L'+xy(tx-turn,lane)+' C'+xy(tx-turn*.5,lane)+' '+xy(tx-turn*.5,ty)+' '+end;
    }
    const bend=(tx-x)*.5;
    return start+' C'+xy(x+bend,y)+' '+xy(tx-bend,ty)+' '+end;
  }
  function bounds(coords){
    const vs=[...coords.values()];
    const W=vs[0]?.w||220,H=vs[0]?.h||76;
    if(!vs.length)return {x:0,y:0,w:W,h:H};
    const xs=vs.map(c=>c.x),ys=vs.map(c=>c.y);
    return {x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,w:Math.max(...xs)-Math.min(...xs)+W,h:Math.max(...ys)-Math.min(...ys)+H};
  }
  return {layout,connect,bounds};
})();
if(typeof module!=='undefined')module.exports=AtlasGraph;
