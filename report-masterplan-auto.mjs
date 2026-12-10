// Extractive summaries: every displayed statement retains its official PDF/page.
export function sentences(pages){
 const frequency=new Map();
 for(const p of pages)for(const line of new Set(p.text.split('\n').map(x=>x.normalize('NFKC').trim()).filter(Boolean)))frequency.set(line,(frequency.get(line)||0)+1);
 const out=[];
 for(const p of pages){
  const lines=p.text.normalize('NFKC').split('\n').map(x=>x.trim()).filter(x=>x&&!(/^[-–]\s*\d+\s*[-–]$/.test(x))&&!(x.length<45&&frequency.get(x)>Math.max(3,pages.length*.12)));
  let text=lines.join(' ').replace(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])\s+(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,'$1');
  for(let s of text.split(/(?<=[。！？])|[●■◆○]/)){
   s=s.replace(/\s+/g,' ').trim().replace(/^.*[>〉】]\s*/, '').replace(/^図\s*[\d-]+.*?目標年次(?=本計画)/,'');
   if(s.length<30||s.length>220||/\.{4,}|…{2,}|目次|無断転載|お問い合わせ|電話番号|国連|アジェンダ|国際目標|重複回答|国勢調査.*算出|第1章第2章|整理します|以下のとおり/.test(s))continue;
   if(!/[。！？]$/.test(s)||/^[)）、]/.test(s))continue;
   if(/(.{6,})\1/.test(s))continue;
   out.push({text:s,url:p.url,page:p.page});
  }
 }
 return out;
}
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
const key=m=>m.pref+m.city;
export function getState(m){return states.get(key(m));}
export function render(m,state){
 if(!state||state.status==='loading')return `<div class="paper masterplan-paper"><h2>都市計画マスタープラン</h2><div class="lead">${escape(m.city)}</div><p role="status">公式資料を取得・読取中…${escape(state?.progress||'')}</p></div>`;
 if(state.status==='error')return `<div class="paper masterplan-paper"><h2>都市計画マスタープラン</h2><div class="lead">${escape(m.city)}</div><p>公式資料の自動取得が完了しませんでした。</p><p class="note">${escape(state.message)}</p><button type="button" onclick="window.retryMasterPlan()">再取得</button><p><a href="${escape(window.ReportMasterPlan.searchUrl(m))}" target="_blank" rel="noopener">公式資料を探す ↗</a></p></div>`;
 const {source,summary,pages,failures}=state;
 const list=(items)=>items.length?items.map(x=>`<p class="mp-extract">${escape(x.text)} <a href="${escape(x.url)}${x.page?'#page='+x.page:''}" target="_blank" rel="noopener">${x.page?'p.'+x.page:'公式本文'} ↗</a></p>`).join(''):'<p class="note">本文から確認できませんでした。</p>';
 return `<div class="paper masterplan-paper mp-auto"><h2>都市計画マスタープラン</h2><div class="lead">${escape(source.title)}</div><div class="mp-scope">${escape(m.city)}全体の計画｜公式資料の要点抜粋（個別物件の区域該当は未判定）</div>
 <div class="mp-diagram"><b>現在の状況</b><span>→</span><b>目指す将来</b><span>→</span><b>具体的な地域・方針</b></div>
 <div class="mp-comparison"><section><h3>現状</h3>${list(summary.current)}</section><section><h3>将来の目標・方針</h3>${list(summary.future)}</section></div>
 <section><h3>重点エリア・取組の方針</h3>${list(summary.areas)}</section>
 <section class="mp-cautions"><h3>課題・注意点</h3>${list(summary.risks)}</section>
 <section><h3>実施決定済みの事業</h3><p class="note">別途の決定資料は未確認。上記の方針を事業決定とは扱いません。</p></section>
 <a class="gbtn" href="${escape(source.url)}" target="_blank" rel="noopener">実際のマスタープランはこちら ↗</a>
 <div class="mp-source-print">${state.qr||''}<span>${escape(source.url)}</span></div>
 <div class="note">確認 ${escape(source.checkedAt)}｜${pages}頁読取${failures.length||source.omitted?'・一部未取得':''}。原文を短く抜粋しています。${failures.length?'未取得：'+escape(failures.length+'資料（画像のみのPDF等）'):''}</div></div>`;
}
export async function load(m,onChange=()=>{},{force=false}={}){
 const k=key(m);if(states.has(k)&&!force)return states.get(k);
 const state={status:'loading',progress:''};states.set(k,state);onChange();
 const params=new URLSearchParams({pref:m.pref,city:m.city});
 try{
  const r=await fetch('/api/masterplan?'+params,{signal:AbortSignal.timeout(180000)});const source=await r.json();
  if(!r.ok)throw new Error(source.error||'資料を取得できませんでした');
  if(states.get(k)!==state)return;
  const pdfjs=await import('/vendor/pdfjs/build/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdfjs/build/pdf.worker.mjs';
  const pages=[],failures=[];let readablePages=0;
  for(let i=0;i<source.pdfs.length;i++){
   const d=source.pdfs[i];state.progress=`（資料 ${i+1}/${source.pdfs.length}）`;onChange();
   let doc;
   try{
    const q=new URLSearchParams(params);q.set('document',d.url);
    const res=await fetch('/api/masterplan?'+q,{signal:AbortSignal.timeout(60000)});if(!res.ok)throw new Error('download');
    doc=await pdfjs.getDocument({data:new Uint8Array(await res.arrayBuffer()),cMapUrl:'/vendor/pdfjs/cmaps/',cMapPacked:true,isEvalSupported:false,verbosity:0}).promise;
    if(doc.numPages>600)throw new Error('page_limit');
    let readable=0;
    for(let n=1;n<=doc.numPages;n++){
     const p=await doc.getPage(n);const content=await p.getTextContent();
     const text=content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('');
     if(text.replace(/\s/g,'').length>50){readable++;readablePages++;}
     pages.push({url:d.url,page:n,text});p.cleanup();
    }
    if(!readable)failures.push({...d,reason:'画像のみ・文字を読取できません'});
   }catch(e){failures.push({...d,reason:e.message});}finally{if(doc)await doc.destroy();}
  }
  if(states.get(k)!==state)return;
  if(readablePages===0)pages.push({text:source.text,url:source.url,page:0});
  const summary=summarize(pages);if(Object.values(summary).flat().length<3)throw new Error('資料の本文を十分に読み取れませんでした。');
  let qr='';if(window.qrcode){const q=window.qrcode(0,'M');q.addData(source.url);q.make();qr=q.createSvgTag({cellSize:2,margin:4,scalable:true});}
  Object.assign(state,{status:'ready',source,summary,pages:readablePages,failures,qr});
 }catch(e){if(states.get(k)===state)Object.assign(state,{status:'error',message:({plan_not_found:'自治体公式サイトで計画本文を特定できませんでした。',robots_disallowed:'公式サイトの自動取得制限があります。'})[e.message]||'資料の取得・読取が中断されました。時間をおいて再取得してください。'});}
 onChange();return state;
}
if(typeof window!=='undefined'){
 window.ReportMasterPlanAuto={getState,load,render};
 window.retryMasterPlan=()=>{const report=document.getElementById('report');const m=window.ReportMasterPlan.municipality(report.dataset.masterplanAddress||window._lastTitle);if(m)load(m,()=>window.syncMasterPlanSection(),{force:true});};
 if(window.syncMasterPlanSection)window.syncMasterPlanSection();
}
