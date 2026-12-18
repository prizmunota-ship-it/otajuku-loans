import projections from './report-ipss.mjs?v=15.46';
import {cacheGet,cachePut,pageCacheKey,storyCacheKey} from './report-masterplan-cache.mjs';
import {synthesize,planningHorizon} from './report-masterplan-semantic.mjs?v=15.46';
import {fetchVerified,fetchReviewPack,selectVerified,fingerprint} from './report-masterplan-verified.mjs';
import {buildStory} from './report-masterplan-story.mjs?v=15.46';
import {reviewPlan} from './report-masterplan-review.mjs';
import {needsOCR,createReader} from './report-masterplan-ocr.mjs';
// Extractive summaries: every displayed statement retains its official PDF/page.
import {sentences} from './report-masterplan-text.mjs';
export {sentences};
export function summarize(pages){
 const all=sentences(pages);const used=new Set();
 const choose=(pattern,bonus,count,exclude=/$a/)=>all.map(x=>({...x,score:new Set(x.text.match(pattern)||[]).size*3+(bonus.test(x.text)?9:0)-(x.text.length>130?5:0)-(/siryou|sankou/i.test(x.url)?8:0)})).filter(x=>x.score>0&&!used.has(x.text)&&!exclude.test(x.text)).sort((a,b)=>b.score-a.score).filter((x,i,a)=>a.findIndex(y=>y.text===x.text)===i).slice(0,count).map(x=>{used.add(x.text);return x;});
 return {
  current:choose(/人口減少|高齢化|現状|減少|空き家|課題/g,/20[12]\d年.*(?:減少|増加)|人口は/,2,/目指|めざ|推進します|プランでは|これまで.*進めてき|今後の20/),
  future:choose(/目指|めざ|将来|目標|推進|誘導|形成/g,/20[3-9]\d|目標年/,2,/アンケート|回答|策定しました|開催|委員|推計しています|国勢調査|基本計画|上位計画|総合計画|広域都市計画|都市計画区域|SDGs|持続可能な開発目標/),
  areas:choose(/地区|駅周辺|拠点|都心|地域交流|再開発|整備/g,/(?:駅交流拠点|[\p{Script=Han}]{2,}駅周辺|[\p{Script=Han}]{2,}跡地).*?(?:促進|形成|誘導|進め)/u,3,/これまで|寄与してき|策定しました|現状を|一覧|実施してき|本区域|広域都市計画/),
  risks:choose(/災害|浸水|土砂|空き家|衰退|老朽|低下|減少/g,/課題|懸念|リスク|恐れ|おそれ/,1)
 };
}
const escape=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const states=new Map();
const workers=new Map();
const workerMode=typeof window==='undefined'&&typeof self!=='undefined';
class OffscreenFactory{create(width,height){const canvas=new OffscreenCanvas(width,height);return {canvas,context:canvas.getContext('2d')};}reset(target,width,height){target.canvas.width=width;target.canvas.height=height;}destroy(target){target.canvas.width=target.canvas.height=1;target.canvas=null;target.context=null;}}
function attachQR(state){if(state?.status==='ready'&&typeof window!=='undefined'&&window.qrcode&&state.source?.url){const q=window.qrcode(0,'M');q.addData(state.source.url);q.make();state.qr=q.createSvgTag({cellSize:2,margin:4,scalable:true});}}
const key=m=>m.pref+m.city;
export function getState(m){return states.get(key(m));}
const sourceControls=()=>`<details class="mp-tools scronly"><summary>資料の変更・読み込み</summary><label>自治体公式ページのURL <input id="mp-source-url" type="url" placeholder="https://…"></label><button type="button" onclick="window.useMasterPlanURL()">この資料で作成</button><label>公式PDFを選択（複数可）<input type="file" accept="application/pdf" multiple onchange="window.useMasterPlanFiles(this.files)"></label><small>端末内で読取。対象自治体の最新資料を選んでください。</small></details>`;

const ipssURL='https://www.ipss.go.jp/pp-shicyoson/j/shicyoson23/t-page.asp';
// 社人研 令和5年推計 表II-1 2050年指数（2020年=100）
// https://www.ipss.go.jp/pp-shicyoson/j/shicyoson23/1kouhyo/gaiyo.pdf#page=19
const index2050={"全国":83,"北海道":73.1,"青森県":61,"岩手県":64.7,"宮城県":79.5,"秋田県":58.4,"山形県":66.6,"福島県":68,"茨城県":78.3,"栃木県":77.7,"群馬県":78.4,"埼玉県":90.3,"千葉県":90.5,"東京都":102.5,"神奈川県":92.3,"新潟県":69.3,"富山県":73.6,"石川県":79.2,"福井県":74.7,"山梨県":75.5,"長野県":77.2,"岐阜県":74.2,"静岡県":77.9,"愛知県":88.5,"三重県":76.1,"滋賀県":86.5,"京都府":80.5,"大阪府":82.2,"兵庫県":79.7,"奈良県":71.8,"和歌山県":68.5,"鳥取県":73.3,"島根県":74.1,"岡山県":80,"広島県":79.6,"山口県":69,"徳島県":66.8,"香川県":76.2,"愛媛県":70.8,"高知県":65.2,"福岡県":87.2,"佐賀県":76.5,"長崎県":66.2,"熊本県":78,"大分県":74.9,"宮崎県":74.5,"鹿児島県":73.7,"沖縄県":94.8};
// 社人研・令和5年推計 総人口および指数（浜松市の区再編後、22138・22139）
// https://www.ipss.go.jp/pp-shicyoson/j/shicyoson23/6houkoku/houkoku.pdf#page=144
const reorganized={
 '静岡県浜松市中央区':[607923,596935,582320,566573,549303,530685,510751],
 '静岡県浜松市浜名区':[156069,151656,149026,145943,142576,138788,134766]
};
const tenths=x=>Math.round(Math.abs(x)*10)*Math.sign(x);
const changeRate=v=>(v[6]/v[0]-1)*100;
export function comparison(pref,label,change,parent=null){
 if(!Object.hasOwn(index2050,pref))return '';
 const rates=[['全国',index2050.全国],[pref,index2050[pref]]].map(([k,x])=>[k,Math.round(x*10)-1000]);
 const local=tenths(change);
 const rate=n=>(n>0?'+':'')+(n/10).toFixed(1)+'％';
 const cards=[...rates,...(parent?[[parent.city+"全体",parent.rate]]:[]),[label,local]].map(([k,n])=>`<span>${escape(k)} <b>${rate(n)}</b></span>`).join('');
 // Compare 2050 counts from the same local 2020 base, not percentage-point gaps.
 // Skip ties at display precision and any differences rounding to zero.
 const gains=rates.filter(([,n])=>local>n).map(([k,n])=>{
  const pct=((100+change)/(100+n/10)-1)*100;
  return pct.toFixed(1)==='0.0'?'':`<span>${escape(k)}と同じ増減率の場合より <b>＋${pct.toFixed(1)}％</b></span>`;
 }).join('');
 const summary=gains?`<aside class="mp-gains"><strong>2050年の推計人口</strong>${gains}</aside>`:'';
 return `<aside class="mp-rates${parent?' mp-ward':''}">${cards}</aside>${summary}`;
}
export function population(m){
 const region=m.pref==='福島県'&&'いわき市 相馬市 南相馬市 広野町 楢葉町 富岡町 川内村 大熊町 双葉町 浪江町 葛尾村 新地町 飯舘村'.split(' ').includes(m.city);
 const id=m.pref+(region?'浜通り地域':m.city);
 const base=projections[id]||projections[id.replace('七ケ宿','七ヶ宿').replace('梼原','檮原')];
 if(!base)return '<p>社人研の自治体別推計なし</p>';
 const ward=!region&&m.city.endsWith('市')&&m.name?.startsWith(m.city)&&m.name.endsWith('区')
   &&(reorganized[m.pref+m.name]||projections[m.pref+m.name]);
 const values=ward||base;
 const change=changeRate(values);
 const parent=ward?{city:m.city,rate:tenths(changeRate(base))}:null;
 const area=ward?m.name:region?'浜通り地域全体（13市町村）':m.city+'全体';
 const label=ward?m.name.slice(m.city.length):region?'浜通り地域':m.city;
 const periods=values.slice(2).map((v,i)=>({start:2025+i*5,delta:v-values[i+1]}));
 const max=Math.max(...periods.map(x=>Math.abs(x.delta)));
 const peaks=periods.filter(x=>Math.abs(x.delta)===max);
 const trend=peaks.length===1?`最大の変化は${peaks[0].start}〜${peaks[0].start+5}年（${max.toLocaleString('ja-JP')}人${peaks[0].delta<0?'減':'増'}）`:'';
 const diff=values[6]-values[1];
 const outlook=`2025〜2050年の推計は${diff===0?'増減なし':Math.abs(diff).toLocaleString('ja-JP')+'人'+(diff<0?'減':'増')}`;

 let footer=outlook+(trend?'。'+trend:'');
 if(parent){
   const local=tenths(change),city=parent.rate;
   const note=local===city?'市全体と同じ増減率'
     :local<0&&city<0?'市全体より人口減少が'+(local>city?'緩やか':'大きい')
     :local>0&&city>0?'市全体より人口増加率が'+(local>city?'高い':'低い')
     :local===0?'横ばい':local>0?'人口増加':'人口減少';
   footer=escape(label)+'は'+note+'。市全体の2050年推計は'+base[6].toLocaleString('ja-JP')+'人';
 }
 return `<section class="mp-pop"><b>${escape(area)}の人口｜2020年 → 2050年</b><div>${values.filter((_,i)=>i%2===0).map((n,i)=>`<span><small>${2020+i*10}年${i?'推計':'国勢調査'}</small><strong>${n.toLocaleString('ja-JP')}人</strong></span>`).join('')}</div>${comparison(m.pref,label,change,parent)}<footer>${footer}</footer></section>`;
}
function citation(label,url){
 let svg='';
 if(globalThis.window?.qrcode){
  const q=window.qrcode(0,'M');q.addData(url);q.make();svg=q.createSvgTag({cellSize:2,margin:8,scalable:true});
 }
 return `<a class="mp-cite" href="${escape(url)}" target="_blank" rel="noopener">${svg}<span><b>${label} ↗</b><small>${escape(url)}</small></span></a>`;
}
const ipssLink=()=>citation('社人研・令和5年推計（結果表1・表Ⅱ-1を加工）',ipssURL);
export function render(m,state){
 if(!state||state.status==='loading')return `<div class="paper masterplan-paper"><h2>都市計画マスタープラン</h2><div class="lead">${escape(m.city)}</div><p role="status">${escape(state?.progress||'公式資料を取得中…')}</p><p class="note">別タブで作業しても処理を続けます。閉じた場合は検索履歴から再開できます。</p><button type="button" onclick="window.cancelMasterPlan()">中止</button></div>`;
 if(state.status==='error')return `<div class="paper masterplan-paper"><h2>都市計画マスタープラン</h2><div class="lead">${escape(m.city)}</div>${population(m)}${ipssLink()}<p>都市計画は未取得です。${escape(state.message)}</p><button type="button" onclick="window.retryMasterPlan()">再取得</button><p><a href="${escape(window.ReportMasterPlan.searchUrl(m))}" target="_blank" rel="noopener">公式資料を探す ↗</a></p>${sourceControls()}</div>`;
 const {source,story,pages,failures}=state;
 const item=x=>x?`<span>${escape(x.display)}</span>${x.url?` <a class="mp-ref" href="${escape(x.url)}#page=${x.page}" target="_blank" rel="noopener">${x.page?'p.'+x.page:'原文'}↗</a>`:''}`:'<span class="note">現状の数値は未確認</span>';
 const link=`<div class="mp-cites">${source.url?citation('都市計画マスタープラン',source.url):'端末で選択したPDF'}${ipssLink()}</div>`;
 return `<div class="paper masterplan-paper mp-auto"><h2>${escape(m.city)}｜まちづくりと将来人口</h2><div class="lead">${source.planKind==='regional'?'都市計画区域全体｜':''}${escape(source.title)}</div>
 ${population(m)}
 ${story.target?`<div class="mp-target">🗓 ${item(story.target)}</div>`:''}
 ${story.rows.length?`<div class="mp-story-head"><b>${escape(story.comparisonLabels?.[0]||'いまの状況')}</b><b>→ ${escape(story.comparisonLabels?.[1]||'これからの方針')}</b></div>`:''}
 ${story.rows.slice(0,2).map(r=>`<section class="mp-story-row"><h3>${escape(r.topic)}${r.headline?`｜${escape(r.headline)}`:''}</h3><div class="mp-comparison"><div>${item(r.current)}</div><div>${item(r.future)}</div></div></section>`).join('')}
 <section class="mp-areas"><h3>地域別の方針と期待される変化</h3>${story.areas.length?story.areas.slice(0,3).map(x=>`<p>${item(x)}</p>`).join(''):'<p class="note">具体的な地区名を確認できませんでした。</p>'}</section>
 ${story.risks.length?`<section class="mp-cautions"><h3>地域の懸念点とその理由</h3>${story.risks.slice(0,2).map(x=>`<p>${item(x)}</p>`).join('')}</section>`:'<div class="mp-scope">地区別の懸念点は資料から特定できませんでした。</div>'}
 <div class="mp-status">${escape(story.statusText||'上記は構想・方針。個別事業の実施決定は未確認。')}</div>
 ${link}<div class="note">確認 ${escape(source.checkedAt)}｜${state.matchedDocuments?`公式資料${state.matchedDocuments}冊と照合済み`:`${pages}/${state.totalPages||pages}頁読取${state.blankPages?`・白紙${state.blankPages}頁`:``}（画像読取 ${state.ocrPages||0}頁）`}${failures.length||source.omitted?'・一部未読取':''}${state.local?'｜選択資料の自治体・版を要確認':''}</div>${state.semanticError?'<div class="note">'+(state.semanticError==='free_limit'?'本日の無料要約枠に達したため、原文抜粋を表示しています。':'自動要約を完了できなかったため、原文抜粋を表示しています。')+'</div>':''}${failures.length?`<details class="scronly"><summary>読取できなかった箇所（${failures.length}件）</summary>${failures.map(f=>`<p>${escape(f.title)} ${f.page||""}頁：${escape(f.reason)}</p>`).join("")}</details>`:""}${sourceControls()}</div>`;
}
export async function load(m,onChange=()=>{},{force=false,sourceURL=null,localFiles=null}={}){
 const k=key(m);if(states.has(k)&&!force)return states.get(k);
 const state={status:'loading',progress:'',resumedPages:0};states.set(k,state);
 const notify=()=>{onChange(state);};notify();
 if(!workerMode&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
  workers.get(k)?.terminate();
  return new Promise(resolve=>{
   const w=new Worker(new URL('./report-masterplan-worker.mjs?v=15.53',import.meta.url),{type:'module'});workers.set(k,w);
   w.onmessage=({data})=>{if(workers.get(k)!==w)return;if(data.state){Object.assign(state,data.state);attachQR(state);notify();}if(data.type==='complete'||data.type==='failed'){if(data.type==='failed'){Object.assign(state,{status:'error',message:'処理が中断しました。再取得で続きから再開できます。'});notify();}w.terminate();workers.delete(k);resolve(state);}};
   w.onerror=()=>{Object.assign(state,{status:'error',message:'処理が中断しました。再取得で続きから再開できます。'});notify();w.terminate();workers.delete(k);resolve(state);};
   w.postMessage({m,options:{force:true,sourceURL,localFiles}});
  });
 }
 const params=new URLSearchParams({pref:m.pref,city:m.city,v:"8"});if(sourceURL)params.set('source',sourceURL);
 let ocr=null;
 try{
  let source;
  if(localFiles){
   if(!localFiles.length||localFiles.length>30)throw new Error('file_count');
   source={title:m.city+' 都市計画マスタープラン（選択資料）',url:'',checkedAt:new Date().toLocaleDateString('sv-SE'),pdfs:Array.from(localFiles).map(file=>({file,title:file.name,url:''})),omitted:false};
  }else{
   const r=await fetch('/api/masterplan?'+params,{signal:AbortSignal.timeout(180000)});source=await r.json();
   if(!r.ok)throw new Error(source.error||'資料を取得できませんでした');
  }
  if(states.get(k)!==state||state.cancelled)return;
  // A reviewed brief can skip repeat OCR only after every official PDF matches.
  const pack=localFiles?null:await fetchReviewPack(source);
  if(pack){
   const hashes={};
   for(let i=0;i<source.pdfs.length;i++){
    state.progress=`確認済み要約と公式原資料を照合中 ${i+1}/${source.pdfs.length}`;notify();
    const q=new URLSearchParams(params);q.set('document',source.pdfs[i].url);
    const res=await fetch('/api/masterplan?'+q,{signal:AbortSignal.timeout(60000)});
    if(!res.ok)break;
    hashes[source.pdfs[i].url]=await fingerprint(await res.arrayBuffer());
   }
   const story=selectVerified(pack,source,hashes);
   if(story){
    if(states.get(k)!==state||state.cancelled)return;
    let qr='';if(typeof window!=='undefined'&&window.qrcode&&source.url){const q=window.qrcode(0,'M');q.addData(source.url);q.make();qr=q.createSvgTag({cellSize:2,margin:4,scalable:true});}
    Object.assign(state,{status:'ready',source,story,verified:true,matchedDocuments:pack.documents.length,pages:0,failures:[],qr});notify();return state;
   }
  }
  const pdfjs=await import('/vendor/pdfjs/build/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdfjs/build/pdf.worker.mjs';
  const pages=[],failures=[],hashes={};let readablePages=0,ocrPages=0,totalPages=0,blankPages=0;
  for(let i=0;i<source.pdfs.length;i++){
   const d=source.pdfs[i];state.progress=`（資料 ${i+1}/${source.pdfs.length}）`;notify();
   let doc;
   try{
    let bytes;
    if(d.file){if(d.file.size>48*1024*1024)throw new Error('PDFは48MB以内で選んでください');bytes=await d.file.arrayBuffer();}
    else{const q=new URLSearchParams(params);q.set('document',d.url);const res=await fetch('/api/masterplan?'+q,{signal:AbortSignal.timeout(60000)});if(!res.ok)throw new Error('download');bytes=await res.arrayBuffer();}
    const digest=await fingerprint(bytes);if(d.url)hashes[d.url]=digest;
    doc=await pdfjs.getDocument({data:new Uint8Array(bytes),cMapUrl:'/vendor/pdfjs/cmaps/',cMapPacked:true,isEvalSupported:false,verbosity:0,...(workerMode?{CanvasFactory:OffscreenFactory,disableFontFace:true,useSystemFonts:false}: {})}).promise;
    if(doc.numPages>600)throw new Error('page_limit');
    let readable=0;
    for(let n=1;n<=doc.numPages;n++){
     if(states.get(k)!==state||state.cancelled)return;
     totalPages++;
     const saved=await cacheGet(pageCacheKey(digest,n));
     if(saved){if(saved.failure)failures.push(saved.failure);pages.push({...saved,url:d.url,documentTitle:d.title});if(saved.text.trim()){readable++;readablePages++;}if(saved.blank)blankPages++;if(saved.ocr)ocrPages++;state.resumedPages++;state.progress=`保存済みページを再利用 ${state.resumedPages}頁`;notify();continue;}
     const p=await doc.getPage(n);const content=await p.getTextContent();
     let text=content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join(''),isOCR=false,confidence=100,blank=false;const embedded=text;
     if(needsOCR(text)){
      const progress=`資料 ${i+1}/${source.pdfs.length}・${n}/${doc.numPages}頁の画像読取`;
      state.ocrProgressLabel=progress;state.progress=progress;notify();
      try{
       if(!ocr)ocr=await createReader(percent=>{state.progress=state.ocrProgressLabel+' '+percent+'%';notify();});
       let timer;const result=await Promise.race([ocr.read(p),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('ocr_timeout')),90000);})]).finally(()=>clearTimeout(timer));
       blank=!!result.blank;text=result.text;confidence=result.confidence;isOCR=true;ocrPages++;if(blank)blankPages++;
       if(!blank&&(confidence<55||!text.trim())){failures.push({title:d.title,page:n,reason:'画像文字の精度不足'});text=embedded;confidence=embedded.trim()?100:0;}
      }catch(e){failures.push({title:d.title,page:n,reason:'画像読取できず'});if(ocr){await ocr.close();ocr=null;}}
     }
     if(text.trim()){readable++;readablePages++;}
     const pageRecord={url:d.url,documentTitle:d.title,page:n,text,ocr:isOCR,confidence,blank,failure:failures.find(f=>f.title===d.title&&f.page===n)};pages.push(pageRecord);if((text.trim()||blank)&&confidence>=55)await cachePut(pageCacheKey(digest,n),pageRecord);p.cleanup();
     state.progress=`資料 ${i+1}/${source.pdfs.length}・${n}/${doc.numPages}頁 読取済み`;notify();

    }
    if(!readable)failures.push({...d,reason:'画像のみ・文字を読取できません'});
   }catch(e){failures.push({...d,reason:e.message});}finally{if(doc)await doc.destroy();}
  }
  if(states.get(k)!==state||state.cancelled)return;
  if(readablePages===0)pages.push({text:source.text||'',url:source.url,page:0});
  state.progress='原資料全体の現状・方針・地区・数値を整理中';notify();
  const review=reviewPlan(pages),summary=summarize(pages);
  const verified=localFiles?null:await fetchVerified(source,hashes);
  let semantic=null,semanticError=null;
  const cachedStory=localFiles?null:await cacheGet(storyCacheKey(source,hashes,'v12'));
  if(cachedStory)semantic=cachedStory;
  if(!verified&&!localFiles&&!semantic){try{semantic=await synthesize(source,pages,progress=>{state.progress=progress;notify();});}catch(e){semanticError=e.message;}}
  if(semantic&&!cachedStory)await cachePut(storyCacheKey(source,hashes,'v12'),semantic);
  const story=verified||semantic||buildStory(pages,review);
  // An explicit district policy can stand alone when no reliable baseline pair exists.
  if(!story.rows.length&&!story.areas.length){
   story.areas=summary.areas.filter(x=>x.page>0&&x.text.length<=115&&
    /[一-龥ァ-ヶ]{2,}(?:駅周辺|地区|駅前)/.test(x.text)&&
    /を図ります|を進めます|を推進します|を目指します/.test(x.text)&&
    !/意見|回答|要望|審議会|調査結果/.test(x.text)).map(x=>({...x,display:x.text}));
  }
  if(semantic&&!story.risks.length&&review?.evidence){
   const evidence=buildStory(pages,review).risks;
   if(evidence.length)story.risks=evidence.filter(r=>!story.rows.some(row=>row.current?.display===r.display)).slice(0,1);
  }
  if(!story.rows.length&&!story.areas.length)throw new Error('資料の本文を十分に読み取れませんでした。');
  let qr='';if(typeof window!=='undefined'&&window.qrcode&&source.url){const q=window.qrcode(0,'M');q.addData(source.url);q.make();qr=q.createSvgTag({cellSize:2,margin:4,scalable:true});}
  Object.assign(state,{status:'ready',source,summary,story,review,verified:!!verified,semantic:!!semantic,semanticError,pages:readablePages,totalPages,ocrPages,blankPages,failures,qr,local:!!localFiles});
 }catch(e){if(states.get(k)===state)Object.assign(state,{status:'error',message:({plan_not_found:'自治体公式サイトで計画本文を特定できませんでした。',robots_disallowed:'公式サイトの自動取得制限があります。',official_host_required:'対象自治体の公式サイトのURLを指定してください。','資料の本文を十分に読み取れませんでした。':'本文を十分に読み取れませんでした。別の公式PDFを選択してください。'})[e.message]||'資料の取得・読取が中断されました。時間をおいて再取得してください。'});}
 finally{if(ocr)await ocr.close();}
 notify();return state;
}
if(typeof window!=='undefined'){
 window.ReportMasterPlanAuto={getState,load,render};
 window.cancelMasterPlan=()=>{const m=window.ReportMasterPlan.municipality(document.getElementById('report').dataset.masterplanAddress||window._lastTitle);const s=m&&states.get(key(m));if(s){workers.get(key(m))?.terminate();workers.delete(key(m));s.cancelled=true;s.status='error';s.message='読取を中止しました。';window.syncMasterPlanSection();}};
 const active=()=>window.ReportMasterPlan.municipality(document.getElementById('report').dataset.masterplanAddress||window._lastTitle);
 window.useMasterPlanURL=()=>{const m=active(),url=document.getElementById('mp-source-url').value.trim();if(m&&url)load(m,()=>window.syncMasterPlanSection(),{force:true,sourceURL:url});};
 window.useMasterPlanFiles=files=>{const m=active();if(m&&files.length)load(m,()=>window.syncMasterPlanSection(),{force:true,localFiles:Array.from(files)});};
 window.retryMasterPlan=()=>{const report=document.getElementById('report');const m=window.ReportMasterPlan.municipality(report.dataset.masterplanAddress||window._lastTitle);if(m)load(m,()=>window.syncMasterPlanSection(),{force:true});};
 if(window.syncMasterPlanSection)window.syncMasterPlanSection();
}
