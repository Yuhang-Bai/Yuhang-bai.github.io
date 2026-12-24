'use strict';
// These are short reference definitions. Article definitions remain separate graph nodes.
const Glossary=(()=>{
  const entries=[
    ['开覆盖|open cover|open covering','一个集合 $K$ 的开覆盖是一族开集，它们的并集包含 $K$。换句话说，$K$ 的每个点都落在这族开集中的至少一个里。'],
    ['子覆盖|subcover|subcovering','从一个覆盖中选出一些集合，若它们的并集仍包含原来要覆盖的集合，这个子族就叫作子覆盖。'],
    ['有限子覆盖|finite subcover','由有限多个集合组成的子覆盖。若原开覆盖为 $\\{U_i\\}_{i\\in I}$，则存在有限的 $F\\subseteq I$ 使 $K\\subseteq\\bigcup_{i\\in F}U_i$。'],
    ['开集|open set','在度量空间中，如果集合的每个点都有一个完全落在集合内的开球，就称它为开集。一般拓扑中，开集由给定的拓扑指定。'],
    ['闭集|closed set','在给定的拓扑空间中，补集为开集的集合。度量空间中的闭集包含其所有收敛序列的极限。'],
    ['度量空间|metric space','由集合 $X$ 和距离函数 $d$ 构成的空间。距离非负、对称，满足三角不等式，且 $d(x,y)=0$ 当且仅当 $x=y$。'],
    ['开球|open ball','度量空间中，到中心 $x$ 距离严格小于 $r$ 的点构成的集合，即 $B(x,r)=\\{y:d(x,y)<r\\}$，其中 $r>0$。'],
    ['拓扑空间|topological space','集合 $X$ 配上一族开集。它包含空集和 $X$，对任意并和有限交封闭。'],
    ['紧致集|紧集|compact set|compact subset','一个集合是紧致的，指它的每个开覆盖都含有有限子覆盖。在欧氏空间里，这等价于它既有界又是闭集。'],
    ['紧致性|紧性|compactness','拓扑空间的每个开覆盖都可以抽出有限子覆盖，这一性质称为紧致性。'],
    ['连续函数|连续映射|continuous function|continuous map|continuous mapping','若对目标空间中的每个开集，它的原像在定义域中都是开集，则称该映射连续。'],
    ['一致连续|uniformly continuous|uniform continuity','对任意 $\\varepsilon>0$，存在同一个 $\\delta>0$，使对定义域中任意两点，只要距离小于 $\\delta$，它们的像之间的距离就小于 $\\varepsilon$。'],
    ['上确界|supremum','一个有上界的非空实数集的最小上界，记为 $\\sup A$。它未必属于 $A$。'],
    ['下确界|infimum','一个有下界的非空实数集的最大下界，记为 $\\inf A$。它未必属于 $A$。'],
    ['上界|upper bound','若对每个 $x\\in A$ 都有 $x\\leq M$，则 $M$ 是 $A$ 的一个上界。'],
    ['下界|lower bound','若对每个 $x\\in A$ 都有 $m\\leq x$，则 $m$ 是 $A$ 的一个下界。'],
    ['最大值|maximum value|maximum','若存在 $b\\in K$，使得对所有 $x\\in K$ 都有 $f(x)\\le f(b)$，则 $f(b)$ 是最大值。它是函数实际取到的上确界。'],
    ['最小值|minimum value|minimum','若存在 $a\\in K$，使得对所有 $x\\in K$ 都有 $f(a)\\le f(x)$，则 $f(a)$ 是最小值。它是函数实际取到的下确界。'],
    ['最大元|最大元素|greatest element','集合中大于等于其中每一个元素的元素。最大元必须属于这个集合。'],
    ['最小元|最小元素|least element','集合中小于等于其中每一个元素的元素。最小元必须属于这个集合。'],
    ['有界集|bounded set','在度量空间中，若集合能被一个半径有限的开球包含，就称它为有界集。'],
    ['有界函数|bounded function','对实值函数，存在常数 $M\\ge 0$ 使得定义域中的每个 $x$ 都满足 $|f(x)|\\le M$，就称它有界。'],
    ['闭区间|closed interval','实数轴上的 $[a,b]=\\{x\\in\\mathbb R:a\\le x\\le b\\}$，其中 $a\\le b$。'],
    ['开区间|open interval','实数轴上的 $(a,b)=\\{x\\in\\mathbb R:a<x<b\\}$，其中 $a<b$。'],
    ['定义域|domain of a function','函数允许作为输入的所有元素构成的集合。对 $f:X\\to Y$，定义域为 $X$。'],
    ['像集|值域|image set|range of a function','映射 $f$ 在集合 $A$ 上实际取到的全部值构成的集合，即 $f(A)=\\{f(x):x\\in A\\}$。'],
    ['原像|逆像|preimage|inverse image','集合 $B$ 在 $f$ 下的原像是所有满足 $f(x)\\in B$ 的点 $x$ 组成的集合，不要求 $f$ 可逆。'],
    ['柯西序列|柯西列|基本列|Cauchy sequence','对每个 $\\varepsilon>0$，存在 $N$，当 $m,n\\ge N$ 时都有 $d(x_m,x_n)<\\varepsilon$。'],
    ['完备度量空间|complete metric space','其中的每个柯西序列都收敛到该空间中某个点的度量空间。'],
    ['可微函数|可导函数|differentiable function','在实变量情形，函数在所考虑区间的每个内点都有有限导数。若包含端点，需依照文中关于单侧导数的约定。'],
    ['导数|derivative','若极限 $\\lim_{h\\to0}\\frac{f(x+h)-f(x)}{h}$ 存在且有限，则称这个极限为 $f$ 在 $x$ 处的导数。'],
    ['凸函数|convex function','定义在凸集上的实值函数 $f$，若对任意两点 $x,y$ 和所有 $t\\in[0,1]$ 有 $f(tx+(1-t)y)\\le tf(x)+(1-t)f(y)$，则称它是凸函数。'],
    ['凸集|convex set','任取集合内的两点，连接它们的整条线段仍在集合内。'],
    ['子集|subset','若 $A$ 的每个元素都属于 $B$，就称 $A$ 为 $B$ 的子集，记作 $A\\subseteq B$。'],
    ['空集|empty set','不含任何元素的集合，记作 $\\varnothing$。'],
    ['单射|单映射|injection|injective map','不同输入有不同输出，即 $f(x)=f(y)$ 蕴含 $x=y$。'],
    ['满射|满映射|surjection|surjective map','目标集合中的每个元素至少有一个原像。'],
    ['双射|一一对应|bijection','既是单射又是满射的映射。每个目标元素恰好对应一个原像。'],
    ['等价关系|equivalence relation','同时满足自反性、对称性和传递性的二元关系。它把集合划分为互不相交的等价类。'],
    ['向量空间|线性空间|vector space','定义在域上的集合，向量加法使它成为交换群，数乘满足单位律、结合律以及对向量和标量加法的分配律。'],
    ['线性无关|linearly independent','向量组的线性组合等于零向量时，所有系数必为零。'],
    ['线性映射|线性变换|linear map|linear transformation','保持向量加法和数乘的映射，即 $T(au+bv)=aT(u)+bT(v)$。'],
    ['特征值|eigenvalue','若存在非零向量 $v$ 使 $Av=\\lambda v$，则 $\\lambda$ 是线性算子或方阵 $A$ 的特征值。'],
    ['特征向量|eigenvector','满足 $Av=\\lambda v$ 的非零向量 $v$，其中 $\\lambda$ 是相应的特征值。'],
    ['子群|subgroup','群的非空子集，在原有运算及取逆下封闭，因而自身也构成群。'],
    ['正规子群|normal subgroup','群 $G$ 的子群 $H$ 若对每个 $g\\in G$ 都满足 $gHg^{-1}=H$，则称它为正规子群。'],
    ['交换群|阿贝尔群|Abelian group|commutative group','群运算满足交换律的群，即对所有 $a,b$ 都有 $ab=ba$。'],
    ['期望值|数学期望|expected value','可积随机变量按其分布取的平均值。对离散随机变量，$\\mathbb E[X]=\\sum_x x\\Pr(X=x)$。'],
    ['随机变量|random variable','从概率空间到取值空间的可测映射。实值随机变量取值于实数集。'],
    ['简单图|simple graph','没有自环，也没有重边的无向图。每条边都是由两个不同顶点组成的无序对。'],
    ['顶点|vertex|vertices','图 $G=(V,E)$ 中集合 $V$ 的元素，也称为结点。'],
    ['邻接矩阵|adjacency matrix','对简单图，矩阵的第 $i,j$ 项在顶点 $i$ 和 $j$ 相邻时为 1，否则为 0。'],
    ['子图|subgraph','若 $H$ 的顶点和边分别取自 $G$，且各条边的端点保持不变，则称 $H$ 是 $G$ 的子图。'],
    ['诱导子图|导出子图|induced subgraph','选定顶点子集 $S$，保留 $S$ 中的顶点和原图中两个端点都属于 $S$ 的所有边，得到 $G[S]$。'],
    ['二分图|二部图|bipartite graph','顶点集可以分成两个互不相交的独立集的图。每条边的两个端点分别属于这两部分。'],
    ['连通图|connected graph','任意两个不同顶点之间都有路径相连的非空无向图。'],
    ['完全图|complete graph','任意两个不同顶点之间恰有一条边的简单图。含 $n$ 个顶点的完全图记为 $K_n$。'],
    ['平面图|plane graph','已经给定平面嵌入的图，边仅在公共端点处相交。部分中文文献也将“平面图”用作可平面图的同义词。'],
    ['可平面图|平面可嵌图|planar graph','存在一种平面画法，使不同的边只在公共端点处相交的图。'],
    ['生成树|支撑树|spanning tree','包含原图全部顶点，且连通、无圈的子图。'],
    ['独立集|稳定集|independent set|stable set','在无向图中，任意两个不同顶点之间都没有边的顶点子集。在拟阵中，该词依照拟阵给定的独立性公理解释。'],
    ['团数|clique number','图中所含完全子图的最大顶点数，通常记作 $\\omega(G)$。'],
    ['色数|chromatic number','给图的顶点着色并使相邻顶点颜色不同所需的最少颜色数，记作 $\\chi(G)$。'],
    ['匹配|matching','图中任意两条边都没有公共端点的边集。'],
    // Two uses of "robustly matchable" are distinguished in the reader.
    // Gould & Kelly, Def. 4.2 (10.1002/rsa.21102), Lang & Sanhueza-Matamala, Def. 1.6 (10.1112/jlms.12561).
    ['robustly matchable|robustlymatchable|robust matchability|稳健可匹配|鲁棒可匹配','删点型定义的一个例子是，在二分图两侧分别指定灵活集。无论从两侧各删去哪一些同样多的指定顶点，只要没有超过限定数量，剩余图都存在完美匹配。不同文章允许删除的集合与数量会有区别。\n\n分数匹配型定义则允许顶点的权重变化。例如，给定 $\\gamma>0$，对任意 $b:V\\to[1-\\gamma,1]$，要求能给每条边赋权 $w(e)\\in[0,1]$，使每个顶点 $v$ 都满足 $\\sum_{e\\ni v}w(e)=b(v)$。'],
    ['RMBG|稳健可匹配二分图|鲁棒可匹配二分图','robustly matchable bipartite graph 的缩写。一类二分图，在指定的一侧或两侧按规则删除顶点后，无论具体删去哪些允许的顶点，剩下的图都能找到完美匹配。具体分区和大小以文中的参数为准。'],
    ['灵活集|flexible set|flexible vertex set','在稳健匹配问题中，作者指定的一组可供选择、保留或删除的顶点。图需要对规则允许的每种选择都能完成匹配。'],
    ['分数匹配|fractional matching','给每条边指派非负权重，使每个顶点所关联的边的权重之和至多为 1。若每个顶点处的和都为 1，称为完美分数匹配。'],
    ['完美匹配|perfect matching','使每个顶点都恰好属于一条匹配边的匹配。'],
    ['最大匹配|maximum matching','边数在该图的所有匹配中达到最大的匹配。极大匹配未必是最大匹配。'],
    ['顶点覆盖|点覆盖|vertex cover','一个顶点子集，每条边都至少有一个端点属于该子集。'],
    ['最小度|minimum degree','图中所有顶点的度数的最小值，常记为 $\\delta(G)$。'],
    ['最大度|maximum degree','图中所有顶点的度数的最大值，常记为 $\\Delta(G)$。'],
    ['正则图|regular graph','所有顶点度数相同的图。若该度数为 $k$，则称为 $k$-正则图。'],
    ['奇圈|奇环|odd cycle','边数为奇数的圈。简单图中的圈除首尾相同外不重复经过顶点。'],
    ['哈密顿圈|哈密尔顿圈|Hamiltonian cycle|Hamilton cycle','经过图中每个顶点恰好一次并回到起点的圈。'],
    ['拟阵|matroid','在有限情形，拟阵由基集 $E$ 和独立集族组成。空集独立，独立集的子集独立，且两个独立集 $I,J$ 满足 $|I|<|J|$ 时，存在 $e\\in J\\setminus I$ 使 $I\\cup\\{e\\}$ 独立。'],
    ['极值数|extremal number|Turán number','固定图 $H$，$\\mathrm{ex}(n,H)$ 表示不含 $H$ 作为子图的 $n$ 阶简单图所能具有的最大边数。']
  ];
  // Informal reading aids are distinct from the author's own statement.
  const explanations={
    'robustly matchable':'可以理解为“在规定的扰动下仍能完成匹配”。例如在一类二分图中，允许先从指定范围删去一些顶点。无论怎么合法地删，都能给剩下的顶点找到完美匹配。每次可以重新配对。另一些论文讨论的是顶点权重变化下的分数匹配，须以本文的条件为准。',
    '紧致集':'想象用许多开集把这个集合盖住。无论给出怎样的开覆盖，总能从中挑出有限个，仍然盖住整个集合。这就是“存在有限子覆盖”。在实数轴上，闭区间 $[0,1]$ 是紧致集，开区间 $(0,1)$ 则不是。',
    '开覆盖':'把一族开集想成一张张可以重叠的薄纸。只要集合里的每个点都被至少一张纸盖住，这族开集就构成一个开覆盖。纸可以伸到集合外面。',
    '有限子覆盖':'从原来给定的覆盖里只挑有限多个集合，它们仍能把目标集合全部盖住。这些挑出的集合就构成有限子覆盖。',
    '开集':'在度量空间中，站在开集的任意一点，都能向周围走一小段而不离开这个集合。也就是说，每一点周围都容得下一个半径为正的开球。',
    '连续函数':'在某一点，无论你希望输出的误差多小，都能把输入限制在那一点附近，使输出误差不超过要求。函数在定义域的每一点都满足这个条件，就称它连续。',
    '上确界':'先找出集合的所有上界，其中最小的一个就是上确界。它不一定在集合中，例如开区间 $(0,1)$ 的上确界是 $1$，但没有最大元。',
    '下确界':'所有下界中最大的一个。例如开区间 $(0,1)$ 的下确界是 $0$，而 $0$ 本身不在这个区间里。',
    '最大值':'函数在某个输入处确实能取到的最大输出。只有一个上界还不够。例如 $f(x)=x$ 在 $(0,1)$ 上可以无限接近 $1$，却没有最大值。',
    '最小值':'函数在某个输入处实际取到的最小输出。例如 $f(x)=x^2$ 在实数轴上的最小值是 $0$，在 $x=0$ 时取到。',
    '闭区间':'实数轴上两点之间的全部数，连同两个端点。例如 $[0,1]$ 同时包含 $0$ 和 $1$。',
    '开区间':'实数轴上严格位于两个端点之间的所有数。例如 $(0,1)$ 不含 $0$ 和 $1$。',
    '度量空间':'一个配有距离函数的集合。距离对称且非负，只有同一点到自身的距离是零，经由第三点绕行也不会比直接距离更短。',
    '特征值':'有些非零向量经过线性变换，结果仍是它自己的倍数，这个倍数就是相应的特征值。',
    '凸集':'在集合里任选两点，用直线段连起来。只要整条线段始终留在集合里，这个集合就是凸集。实心圆盘是凸集，圆周不是。',
    '二分图':'可以把顶点分成两组，让每条边都连接不同组的顶点。例如把学生放在一组、课程放在另一组，用边表示选课关系。',
    '独立集':'在图论里，选出一些顶点，使其中任意两个都没有边直接相连，这些顶点就组成了一个独立集。',
    '匹配':'在图中挑选一些边，每个顶点最多被用到一次。比如每个人只能与一位搭档配对，选出的配对就是一个匹配。'
  };
  const paper=typeof module==='undefined'?Paper:require('./parser.js');
  const norm=paper.key;
  const index=new Map(),lookup=new Map();
  let pattern,contexts=[],source='';
  const strip=s=>s.trim().replace(/^[\s“”‘’"'「『《(（\[{*]+|[\s,.!?;:，。？！；：、“”‘’"'」』》)）\]}*]+$/g,'');
  const queryKey=s=>norm(strip(s)).replace(/^(?:an?|the)\s+/,'').replace(/^(?:[α-ω]|[a-z])\s*[-‐‑–]\s*(?=[a-z])/,'');
  // Preserve locations and short passages, including prose outside theorem environments.
  function readContexts(text){
    const lines=text.split('\n'),out=[];
    let parts=[],line=0,page=0,place=0,length=0;
    const flush=()=>{
      if(!parts.length)return;
      const raw=parts.join('\n');
      const body=paper.display(raw
        .replace(/\\(?:begin|end)\s*\{[^{}]+\}(?:\[[^\]]*\])?/g,' ')
        .replace(/\\(?:section|subsection|chapter|paragraph)\*?\{([^{}]*)\}/g,'$1 ')
        .replace(/\\(?:[cC]ref|ref|eqref|autoref)\{([^{}]+)\}/g,'[$1]')
        .replace(/\\(?:dfn|defn|term|define)\{([^{}]+)\}/g,'$1')
        .replace(/(?:\*\*|\*)([a-zA-Z][\w -]{1,80})\*{1,2}/g,'$1'));
      if(body.length>2)out.push({body,line,page:place,at:norm(body),names:paper.definitionTerms(raw)});
      parts=[];length=0;
    };
    const start=Math.max(0,lines.findIndex(l=>/\\begin\s*\{document\}/.test(l)));
    for(let i=start;i<lines.length;i++){
      if(lines[i].startsWith('\f')){flush();page++}
      const s=lines[i].trim();
      if(/^\\end\s*\{document\}/.test(s))break;
      if(!s||/^(?:%|\\(?:documentclass|newtheorem|usepackage|newcommand|renewcommand|Declare|label|bibliography)\b)/.test(s)){flush();continue}
      if(length>1450||/^(?:\\(?:begin|end|section|subsection|chapter|paragraph)\b|#|(?:theorem|definition|lemma|corollary|remark|claim|proof|proposition)\b|(?:定义|定理|引理|推论|证明)\s*[0-9.:：。（])/i.test(s))flush();
      if(!parts.length){line=i+1;place=page}
      parts.push(s);length+=s.length;
    }
    flush();return out;
  }
  function rebuild(nodes,custom=[],text=''){
    index.clear();lookup.clear();
    if(source!==text){contexts=readContexts(text);source=text}
    function add(id,origin,names,body,location={}){
      const clean=[...new Set(names.flatMap(n=>[n,...paper.nameForms(n)]).map(t=>paper.typography(t).trim())
        .filter(x=>x&&x.length<=120&&!x.includes('$')&&!x.includes('\\')))];
      if(!clean.length)return;
      index.set(id,{id,origin,title:clean[0],names:clean,body,...location});
      for(const name of clean){
        const k=norm(name);
        const prev=lookup.get(k);
        if(prev&&index.get(prev[0]).origin===origin){
          if(!prev.includes(id))prev.push(id);
        }else lookup.set(k,[id]);
      }
    }
    entries.forEach(([title,body],i)=>add('g'+i,'basic',title.split('|'),body));
    custom.forEach((t,i)=>add('u'+i,'mine',[t.term],t.body));
    const formal=nodes.filter(n=>n.kind==='def');
    const ranges=formal.map(n=>[n.line,n.end]);
    contexts.forEach((p,i)=>{
      if(!p.names.length||ranges.some(([a,b])=>p.line>=a&&p.line<=b))return;
      // A piece of prose is searchable without inserting spurious numbered graph nodes.
      const names=p.names.filter(name=>name.length>=2&&name.length<81);
      if(names.length)add('s'+i,'inline',names,p.body,{line:p.line,page:p.page});
    });
    formal.forEach(n=>add(n.id,'paper',[n.name,...(n.names||[]),...n.aliases],n.statement,{line:n.line,page:n.page}));
    // Apply plurals only after all explicit forms have been indexed.
    for(const [name,ids] of [...lookup]){
      const form=paper.plural(name);
      if(form&&!lookup.has(form))lookup.set(form,ids);
    }
    const names=[...lookup.keys()].sort((a,b)=>b.length-a.length);
    pattern=new RegExp(names.map(paper.phrasePattern).join('|'),'giu');
  }
  function scan(text,own){
    const parts=[];
    let at=0;
    for(const m of text.matchAll(pattern)){
      const ids=lookup.get(norm(m[0]));
      if(!ids||ids.includes(own))continue;
      if(m.index>at)parts.push({value:text.slice(at,m.index)});
      parts.push({value:m[0],ids});
      at=m.index+m[0].length;
    }
    if(at<text.length)parts.push({value:text.slice(at)});
    return parts;
  }
  function explain(id){
    const item=index.get(id);if(!item)return null;
    if(item.origin==='mine')return null;
    const names=new Set(item.names.map(norm));
    let general=null;
    for(const other of index.values()){
      if(other.id===id||!other.names.some(v=>names.has(norm(v))))continue;
      if(other.origin==='mine')return other;
      if(other.origin==='basic')general=other;
    }
    const base=item.origin==='basic'?item:general;
    if(!base)return null;
    if(base.title==='robustly matchable'&&item.origin!=='basic'){
      let body='“稳健可匹配”指允许条件发生一定变化后，所要求的匹配仍然存在。这里的变化范围和匹配类型请看下面的本文表述。';
      if(/(?:vertex weight|edge weight|fractional matching|顶点权|分数匹配)/i.test(item.body))
        body='这里涉及带权的匹配问题。常见要求是，顶点权重在规定范围内变化时，仍能调整边的权重，满足每个顶点处的权重要求。';
      else if(/perfect matching|完美匹配/i.test(item.body)&&/delet|remov|flexible|subset|删|子集|去掉/i.test(item.body))
        body='这里考察的是允许的删点或选点操作之后，剩下的图是否总有完美匹配。每种选择都可以重新配对。允许动哪些点、动多少个，取决于下方的具体条件。';
      return {origin:'basic',body,showArticle:true};
    }
    const body=Object.hasOwn(explanations,base.title)?explanations[base.title]:null;
    if(!body&&item.origin==='basic')return null;
    return {origin:'basic',body:body||base.body};
  }
  function byName(text){
    const key=norm(strip(text));
    const exact=lookup.get(key)||lookup.get(queryKey(text));
    if(exact)return exact;
    const stripped=key.replace(/\s+(?:with respect to|relative to|w\.r\.t\.).*$/,'');
    if(stripped!==key&&lookup.has(stripped))return lookup.get(stripped);
    const loose=key.replace(/^[$\\α-ω]*[a-zA-Zα-ω]+[$]?\s*[-‐‑–]\s*/,'');
    if(loose!==key&&lookup.has(loose))return lookup.get(loose);
    for(const shorter of paper.nameForms(strip(text))){
      const hits=lookup.get(norm(shorter));
      if(hits)return hits;
    }
    return [];
  }
  function search(text){
    const k=queryKey(text),ids=byName(text);
    const result=[],seen=new Set();
    for(const id of ids){result.push(index.get(id));seen.add(id)}
    for(const item of list()){
      if(seen.has(item.id))continue;
      if(!k||item.names.some(n=>norm(n).includes(k))){result.push(item);seen.add(item.id)}
    }
    return result;
  }
  function passages(text){
    const k=queryKey(text);
    if(k.length<2||k.length>120)return [];
    const re=new RegExp(paper.phrasePattern(k),'iu');
    const selected=[];
    for(const p of contexts){
      if(!p.at.includes(k))continue;
      const m=re.exec(p.body);
      if(!m)continue;
      const start=m.index;
      const nearby=p.body.slice(Math.max(0,start-130),start+150);
      const cue=/\b(?:we say|defined|we call|called|means|denotes|said to be|if and only if)\b|称为|定义为|是指|叫做/i.test(nearby);
      const def=/^(?:definition|defn?\.|定义)/i.test(p.body);
      const score=Number(cue)*3+Number(def)*2+Number(p.names.length>0);
      const body=p.body.length<=680?p.body:(start>210?'…':'')+p.body.slice(Math.max(0,start-210),start+390)+(p.body.length>start+390?'…':'');
      selected.push({line:p.line,page:p.page,body,score});
    }
    return selected.sort((a,b)=>b.score-a.score||a.line-b.line).slice(0,5);
  }
  function list(){return [...index.values()].reverse()}
  return {rebuild,scan,byName,list,explain,search,passages,get:id=>index.get(id)};
})();
if(typeof module!=='undefined')module.exports=Glossary;
