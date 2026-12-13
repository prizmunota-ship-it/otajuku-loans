// Bundled, on-device OCR. No document is sent to an AI/OCR service.
let script;
async function library(){
 if(globalThis.Tesseract)return Promise.resolve(globalThis.Tesseract);
 if(typeof document==='undefined'){await import('/vendor/tesseract/tesseract.min.js');return globalThis.Tesseract;}
 if(!script)script=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/vendor/tesseract/tesseract.min.js';s.onload=()=>resolve(globalThis.Tesseract);s.onerror=()=>{script=null;reject(new Error('ocr_load'));};document.head.append(s);});
 return script;
}
export function needsOCR(text){const s=String(text).replace(/\s/g,'');return s.length<70||(s.match(/[�\u0000-\u0008]/g)||[]).length>Math.max(5,s.length*.08);}
export function isBlankPixels(data){
 let ink=0;const pixels=data.length/4;
 for(let i=0;i<data.length;i+=4)if(Math.min(data[i],data[i+1],data[i+2])<245)ink++;
 return pixels>0&&ink/pixels<0.00001;
}
export async function createReader(progress=()=>{}){
 const T=await library();
 const worker=await T.createWorker('jpn',1,{workerPath:new URL('/vendor/tesseract/worker.min.js',globalThis.location.href).href,corePath:new URL('/vendor/tesseract/core',globalThis.location.href).href,langPath:new URL('/vendor/tesseract/lang',globalThis.location.href).href,logger:x=>{if(x.status==='recognizing text')progress(Math.round(x.progress*100));}});
 await worker.setParameters({tessedit_pageseg_mode:'3',preserve_interword_spaces:'1'});
 return {
  async read(page){
   const base=page.getViewport({scale:1});const scale=Math.min(3.5,3300/Math.max(base.width,base.height));
   const viewport=page.getViewport({scale});const canvas=typeof document==='undefined'?new OffscreenCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height)):document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   try{await page.render({canvasContext:canvas.getContext('2d'),viewport,background:'white'}).promise;if(isBlankPixels(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data))return {text:'',confidence:100,blank:true};const {data}=await worker.recognize(canvas,{}, {text:true,blocks:true});
    const paragraphs=(data.blocks||[]).flatMap(b=>b.paragraphs||[]);
    const clean=paragraphs.map(p=>(p.lines||[]).filter(l=>l.confidence>=70&&!/[A-Za-z]{5,}/.test(l.text)).map(l=>l.text.trim()).join('\n')).filter(Boolean).join('\n●');
    return {text:paragraphs.length?clean:data.text,confidence:data.confidence};}
   finally{canvas.width=canvas.height=1;}
  },
  async close(){await worker.terminate();}
 };
}
