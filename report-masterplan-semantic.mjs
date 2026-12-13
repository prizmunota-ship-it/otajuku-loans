// Public official documents only; local uploads never leave the device.
export const MODEL='@cf/google/gemma-4-26b-a4b-it';
export const normalize=s=>String(s||'').normalize('NFKC').replace(/\s+/g,'');
export function chunksOf(pages,limit=32000){
 const chunks=[];let chunk=[],size=0;
 for(let i=0;i<pages.length;i++){
  const p=pages[i];if((p.confidence??100)<55||!p.text?.trim())continue;
  for(let at=0;at<p.text.length;at+=900){const x={id:`p${i}s${at}`,url:p.url,page:p.page,title:p.documentTitle,text:p.text.slice(at,at+900)};
   if(size+x.text.length>limit&&chunk.length){chunks.push(chunk);chunk=[];size=0;}
   chunk.push(x);size+=x.text.length;
  }
 }
 if(chunk.length)chunks.push(chunk);return chunks;
}
export function validateNotes(raw,pages){
 const out=[];
 for(const x of (raw?.notes||[]).slice(0,18)){
  const p=pages.find(p=>p.id===x.sourceId),quote=normalize(x.quote);let display=String(x.display||'');
  if(!p||quote.length<12||quote.length>800||!normalize(p.text).includes(quote)||!display||display.length>110)continue;
  const places=[...new Set((normalize(display).match(/[\p{Script=Han}\p{Script=Katakana}ヶケ]{2,}(?:駅|地区|地域|校区|跡地)/gu)||[]))];
  if(places.some(name=>!quote.includes(name)))continue;
  // Never join a station in one table row to a region in another row.
  if(places.length>1&&['area','future'].includes(x.kind)&&!String(x.quote).split(/[。●■\n]/).some(line=>places.every(name=>normalize(line).includes(name))))continue;
  if(!['current','future','area','risk','target'].includes(x.kind))continue;
  // The heading is a planning horizon, never a conversion of forecasts into goals.
  if(x.kind==='target'){
   const horizon=quote.match(/(?:目標年次|計画期間)[：:はを\s（）()\d令和平成年度から〜～-]{0,45}?(20[2-9]\d)年(度)?/);
   if(!horizon)continue;
   display=`計画の目標年次：${horizon[1]}年${horizon[2]||''}`;
  }
  const datedPast=/(?:当時|の際|発生した|発生しました|超え|となりました|進めてきた)/.test(quote);
  const dates=quote.match(/(?:19|20)\d{2}年|(?:令和|平成|昭和)(?:元|\d+)年/g)||[];
  if(datedPast&&dates.length&&!dates.some(d=>normalize(display).includes(d)))continue;
  if(/推計|予測|見通し|見込/.test(quote)&&/目指|めざ|目標|実現する/.test(display)&&x.kind!=='target'){
   // Only accept an explicit goal in the same sentence as each claimed quantity.
   const quantities=normalize(display).match(/\d+(?:[.,]\d+)*(?:万人|人|百億円|億円|%)/g)||[];
   if(!quantities.length||quantities.some(n=>!quote.split(/[。\n]/).some(line=>line.includes(n)&&/目標|目指|めざ/.test(line))))continue;
  }

  if(['future','risk'].includes(x.kind)&&/推計|予測|見込/.test(display)&&! /対策|推進|誘導|改善|整備|確保|保全/.test(display))x.kind='current';
  if(x.kind==='current'&&/推進|誘導|目指|めざ|検討|整備を進め|確保する|形成を図/.test(display))x.kind='future';
  if(x.kind==='area'&&! /促進|推進|誘導|整備|維持|保全|形成|強化|改善|再編|確保|活用|更新|集約|集積|連携|再生|活性|充実/.test(display))x.kind='current';
  const numbers=normalize(display).match(/\d+(?:[.,]\d+)*/g)||[];
  if(numbers.some(n=>!quote.includes(n)))continue;
  if(x.kind!=='current'&&/てほしい|でほしい|べきではないか/.test(quote))continue;
  if(x.status==='decided'&&!/事業決定|都市計画決定|認可|採択|着工済/.test(quote))x.status='policy';
  if(x.status==='ongoing'&&!/建設中|施工中|整備中|実施中|事業中|着工済|事業を着実に進め/.test(quote))x.status='policy';
  out.push({id:x.id,sourceId:x.sourceId,kind:x.kind,topic:String(x.topic||'まちづくり').slice(0,16),display,url:p.url,page:p.page,quote:x.quote,status:['policy','decided','ongoing'].includes(x.status)?x.status:'policy'});
 }
 return out;
}
export function assemble(choice,notes){
 const get=(i,k)=>Number.isInteger(i)&&notes[i]&&(!k||(Array.isArray(k)?k:[k]).includes(notes[i].kind))?{...notes[i]}:null;
 const rows=(choice.rows||[]).slice(0,2).map(r=>({topic:String(r.topic||'まちづくり').slice(0,12),current:get(r.current,['current','risk']),future:get(r.future,['future','area'])})).filter(r=>r.future);
 const used=new Set(rows.flatMap(r=>[r.current?.display,r.future?.display]).filter(Boolean));
 const unique=(ids,k,n)=>[...new Set(ids||[])].map(i=>get(i,k)).filter(x=>x&&!used.has(x.display)).slice(0,n);
 const s={target:get(choice.target,'target'),rows,areas:unique(choice.areas,'area',3),risks:unique(choice.risks,'risk',1),comparisonLabels:['原資料の状況・見通し','これからの方針'],statusText:'構想・方針と決定済み事業は区別。実施時期は原資料で確認。'};
 for(const a of s.areas)a.display=(a.status==='decided'?'【決定済み】':a.status==='ongoing'?'【推進中】':'【方針】')+a.display;
 const all=[s.target,...rows.flatMap(r=>[r.current,r.future]),...s.areas,...s.risks].filter(Boolean);
 if(!s.areas.length&&!rows.length)throw new Error('evidence_insufficient');
 if(all.reduce((n,x)=>n+x.display.length,0)>650)throw new Error('summary_too_long');
 if(new Set(all.map(x=>x.display)).size!==all.length)throw new Error('duplicate_summary');
 return s;
}
export async function synthesize(source,pages,onProgress=()=>{}){
 const chunks=chunksOf(pages);if(!chunks.length||chunks.length>20)throw new Error('source_size');
 const call=async body=>{const r=await fetch('/api/masterplan-summary',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,sourceURL:source.url}),signal:AbortSignal.timeout(180000)});const j=await r.json();if(!r.ok)throw new Error(j.error||'summary_unavailable');return j;};
 const notes=[];
 for(let i=0;i<chunks.length;i++){onProgress(`原資料を要約中 ${i+1}/${chunks.length}`);const result=await call({action:'read',pages:chunks[i]});notes.push(...validateNotes(result,chunks[i]));}
 if(!notes.length)throw new Error('evidence_insufficient');
 onProgress('全体を照合し、重複のない一枚に整理中');
 const result=await call({action:'compose',notes});const story=assemble(result,notes);
 const items=[story.target,...story.rows.flatMap(r=>[r.current,r.future]),...story.areas,...story.risks].filter(Boolean);
 const refs=chunks.flat().filter(p=>items.some(x=>x.sourceId===p.id));
 onProgress('要約を原文と再照合中');
 const audit=await call({action:'audit',items:items.map((x,id)=>({...x,id,display:x.display.replace(/^【[^】]+】/, '')})),pages:refs});
 const checked=validateNotes(audit,refs);
 const corrected=new Map();
 for(let id=0;id<items.length;id++){
  const n=checked.find(y=>y.id===id);if(n)corrected.set(items[id],n);
 }
 story.target=corrected.get(story.target)||null;
 story.rows=story.rows.map(r=>({...r,current:corrected.get(r.current)||null,future:corrected.get(r.future)||null})).filter(r=>r.future&&['future','area'].includes(r.future.kind));
 for(const r of story.rows)if(r.current&&!['current','risk'].includes(r.current.kind))r.current=null;
 story.areas=story.areas.map(x=>corrected.get(x)).filter(x=>x?.kind==='area').map(x=>({...x,display:(x.status==='decided'?'【決定済み】':x.status==='ongoing'?'【推進中】':'【方針】')+x.display}));
 story.risks=story.risks.map(x=>corrected.get(x)).filter(x=>x?.kind==='risk');
 // Recover independently verifiable named districts instead of generic "city centre" alone.
 const named=x=>/[一-龠ァ-ヶ]{2,}(?:駅|地区|地域)/.test(x.display.replace(/都心地区|中心地区|地域拠点|市街化区域|居住区域|農村地域|市街地地域/g,''));
 if(!story.areas.some(named)){
  const candidates=notes.filter(x=>x.kind==='area'&&named(x)).slice(0,5);
  if(candidates.length){
   const areaRefs=chunks.flat().filter(p=>candidates.some(x=>x.sourceId===p.id));
   onProgress('具体地区の方針を原文と照合中');
   try{
    const response=await call({action:'audit',items:candidates.map((x,id)=>({...x,id})),pages:areaRefs});
    const safe=validateNotes(response,areaRefs).filter(x=>x.kind==='area'&&named(x));
    story.areas=[...safe.slice(0,2).map(x=>({...x,display:(x.status==='decided'?'【決定済み】':x.status==='ongoing'?'【推進中】':'【方針】')+x.display})),...story.areas].slice(0,3);
   }catch{/* Keep only already verified content when no further free call is available. */}
  }
 }
 if(!story.rows.length&&!story.areas.length)throw new Error('evidence_insufficient');

 return story;
}
