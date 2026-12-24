// The PDF never leaves the browser. Keep page boundaries and prefer the source reading order.
const PDFArticle = (() => {
  // CMaps are application resources. Load the collection only for PDFs that need it.
  let maps;
  class LocalMaps {
    async fetch({name}){
      if(!maps)maps=fetch(new URL('vendor/cmaps.json', document.baseURI))
        .then(response=>{
          if(!response.ok)throw Error('PDF 字符映射表未能加载。');
          return response.json();
        }).catch(error=>{maps=null;throw error});
      const data=await maps;
      if(!Object.hasOwn(data,name))throw Error('未找到匹配的 PDF 字符映射。');
      return {cMapData:Uint8Array.from(atob(data[name]),ch=>ch.charCodeAt(0)),isCompressed:true};
    }
  }
  function readPage(items, pageHeight){
    const lines=[];
    let line=null;
    for(const item of items){
      if(!item.str?.trim())continue;
      const [,,,,x,y]=item.transform, h=Math.max(3,item.height||Math.abs(item.transform[3]));
      const end=x+item.width;
      if(!line || Math.abs(line.y-y)>0.56*Math.max(h,line.h) || x<line.end-2.4*h || x>line.end+7*h){
        line={y,h,end,text:item.str.trim(),margin:y>pageHeight*0.91||y<pageHeight*0.085};
        lines.push(line);
      }else{
        const gap=(x-line.end)/h;
        const blank=gap>0.18 && !/[\u4e00-\u9fff]$/.test(line.text) && !/^[.,;:!?。；，、：]/.test(item.str);
        line.text+=(blank?' ':'')+item.str.trim();line.end=end;
        if(h>line.h){line.y=y;line.h=h}
      }
    }
    for(const l of lines)l.text=l.text.normalize('NFC')
      .replace(/[ﬀﬁﬂﬃﬄﬅﬆ]/g,c=>c.normalize('NFKC'))
      .replace(/^(Theorem|Lemma|Corollary|Definition|Proposition|Claim)(?=\d)/i,'$1 ')
      .replace(/^((?:Theorem|Lemma|Corollary|Definition|Proposition|Claim)\s+[\d.]+[.)])(?=[A-Z])/i,'$1 ')
      .replace(/^(?:\d+|[ivx]+)$/i,s=>l.margin?'':s);
    return lines;
  }
  async function extract(file,progress,signal){
    const pdfjs=await import('./vendor/pdf.min.js');
    pdfjs.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.js',document.baseURI).href;
    const task=pdfjs.getDocument({
      data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,useSystemFonts:true,
      CMapReaderFactory:LocalMaps,useWorkerFetch:false,verbosity:0
    });
    const cancel=()=>{task.destroy().catch(()=>{})};
    signal?.addEventListener('abort',cancel,{once:true});
    try{
      const doc=await task.promise;
      const pages=[],headers=new Map();
      for(let i=1;i<=doc.numPages;i++){
        if(signal?.aborted)throw new Error('已取消');
        progress(i,doc.numPages);
        const page=await doc.getPage(i);
        const {items}=await page.getTextContent({disableNormalization:false});
        const lines=readPage(items,page.view[3]-page.view[1]);
        for(const l of lines)if(l.margin&&l.text){
          l.key=l.text.replace(/\d+/g,'').trim();
          headers.set(l.key,(headers.get(l.key)||0)+1);
        }
        pages.push(lines);page.cleanup();
      }
      const text=pages.map(lines=>'\f'+lines.filter(l=>l.text&&(!l.key||headers.get(l.key)<Math.max(3,pages.length*0.4)))
        .map(l=>l.text).join('\n').replace(/([a-zA-Z]ly)[‐‑-]\n(?=[a-z])/g,'$1 ').replace(/([a-zA-Z])[‐-]\n([a-z])/g,'$1$2')).join('\n');
      if(text.trim().length<15)throw Error('这份 PDF 没有足够的可选文字。请导入 LaTeX，或先做文字识别再粘贴。');
      return text;
    }catch(e){
      if(e.name==='PasswordException')throw Error('PDF 有密码保护。请改用可读取的副本或粘贴正文。');
      if(e.name==='InvalidPDFException')throw Error('无法读取这份 PDF，请检查文件是否完整。');
      throw e;
    }finally{
      signal?.removeEventListener('abort',cancel);
      if(!signal?.aborted)await task.destroy().catch(()=>{});
    }
  }
  return {extract};
})();
