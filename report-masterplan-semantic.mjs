// Public official documents only; local uploads never leave the device.
export const MODEL='@cf/google/gemma-4-26b-a4b-it';
export const normalize=s=>String(s||'').normalize('NFKC').replace(/\s+/g,'');
// Shared across municipalities: supporting opinions are not adopted policy evidence.
export const policyDocument=p=>!/資料編|参考資料|市民意見|アンケート|策定経過|パブリックコメント/i.test(p.documentTitle||'')&&!/(?:siryou|shiryou|sankou|public.?comment)/i.test(p.url||'');
const themes=[['交通',/公共交通|バス|鉄道|交通結節|乗継|乗り継|移動手段|交通体系/],['人口',/人口|高齢|コンパクト|都市構造/],['住宅',/住宅|居住|空き家|空き地/],['産業',/産業|雇用|企業|創業/],['防災',/災害|浸水|防災|耐震/],['環境',/脱炭素|温暖化|再生可能|エネルギー/],['施設',/公共施設|インフラ|老朽/]];
export const related=(a,b)=>!!a&&!!b&&((a.topic&&a.topic===b.topic&&!/まちづくり|都市づくり|方針|地区|その他/.test(a.topic))||themes.some(([,re])=>re.test(a.display)&&re.test(b.display))); 
export function planningHorizon(pages){
 for(const p of pages){
  if(!policyDocument(p)||(p.confidence??100)<55)continue;
  const text=normalize(p.text);
  const match=text.match(/(?:目標年次(?:は|を|:)|目標年次.{0,15}本計画は|計画期間(?:は|を|:))(?:(?!推計|予測|見通し|よりも|その先|。).){0,100}?(20[2-9]\d)年(度)?(?!代)/);
  if(match)return {kind:'target',display:`計画の目標年次：${match[1]}年${match[2]||''}`,url:p.url,page:p.page,quote:match[0]};
 }
 return null;
}
export function chunksOf(pages,limit=32000){
 const chunks=[];let chunk=[],size=0;
 for(let i=0;i<pages.length;i++){
  const p=pages[i];if(!policyDocument(p))continue;if((p.confidence??100)<55||!p.text?.trim())continue;
  for(let at=0;at<p.text.length;at+=900){const x={id:`p${i}s${at}`,url:p.url,page:p.page,title:p.documentTitle,text:p.text.slice(at,at+900)};
   if(size+x.text.length>limit&&chunk.length){chunks.push(chunk);chunk=[];size=0;}
   chunk.push(x);size+=x.text.length;
  }
 }
 if(chunk.length)chunks.push(chunk);return chunks;
}
export function validateNotes(raw,pages){
 const out=[];
 for(const original of (raw?.notes||[]).slice(0,18)){
  const x={...original};
  const p=pages.find(p=>p.id===x.sourceId),quote=normalize(x.quote);let display=String(x.display||'');
  if(!p||quote.length<12||quote.length>800||!normalize(p.text).includes(quote)||!display||display.length>110)continue;
  const places=[...new Set((normalize(display).match(/[\p{Script=Han}\p{Script=Katakana}ヶケ]{2,}(?:駅|地区|地域|校区|跡地)/gu)||[]))];
  if(places.some(name=>!quote.includes(name)))continue;
  // Never join a station in one table row to a region in another row.
  if(places.length>1&&['area','future'].includes(x.kind)&&!String(x.quote).split(/[。●■\n]/).some(line=>places.every(name=>normalize(line).includes(name))))continue;
  if(!['current','future','area','risk','target'].includes(x.kind))continue;
  // The heading is a planning horizon, never a conversion of forecasts into goals.
  if(x.kind==='target'){
   const horizon=quote.match(/(?:目標年次|計画期間)(?:(?!推計|予測|見通し|。).){0,90}?(20[2-9]\d)年(度)?/);
   if(!horizon||/目標年次(?:より|の先|以降)/.test(quote)||new RegExp(horizon[1]+'年代').test(quote))continue;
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
  // A place name or development noun does not turn an observation into a policy.
  const observation=/(?:進んでいる|進んでいます|集積している|整備されている|整備された|開業した|完了した|実施してきた|行ってきた)/;
  const intention=/(?:目指|めざ|図る|図ります|進める|進めます|推進する|推進します|誘導する|誘導します|検討する|検討します|予定|方針)/;
  if(['area','future'].includes(x.kind)&&observation.test(display)&&!intention.test(display))x.kind='current';
  // Reject a rewritten future when the quoted evidence only describes what happened.
  if(['area','future'].includes(x.kind)&&observation.test(quote)&&!intention.test(quote)&&intention.test(display))continue;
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
 const rows=(choice.rows||[]).slice(0,2).map(r=>({topic:String(r.topic||'まちづくり').slice(0,12),current:get(r.current,['current','risk']),future:get(r.future,['future','area'])})).filter(r=>r.future&&(!r.current||related(r.current,r.future)));
 const used=new Set(rows.flatMap(r=>[r.current?.display,r.future?.display]).filter(Boolean));
 const unique=(ids,k,n)=>[...new Set(ids||[])].map(i=>get(i,k)).filter(x=>x&&!used.has(x.display)).slice(0,n);
 const s={target:get(choice.target,'target'),rows,areas:unique(choice.areas,'area',3),risks:unique(choice.risks,'risk',2),comparisonLabels:['原資料の状況・見通し','これからの方針'],statusText:'構想・方針と決定済み事業は区別。実施時期は原資料で確認。'};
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
 // Audit the candidate pool BEFORE selecting a page. Rejected statements no longer
 // leave holes in an already composed page, and classification changes remain usable.
 const unique=[...new Map(notes.map(n=>[normalize(n.display),n])).values()];
 const audited=[];
 for(let at=0;at<unique.length;at+=8){
  const batch=unique.slice(at,at+8);
  const refs=chunks.flat().filter(p=>batch.some(n=>n.sourceId===p.id));
  onProgress(`候補を原文と照合中 ${Math.floor(at/8)+1}/${Math.ceil(unique.length/8)}`);
  const result=await call({action:'audit',items:batch.map((n,id)=>({...n,id})),pages:refs});
  for(const n of validateNotes(result,refs)){
   const original=batch[n.id];
   if(original&&original.sourceId===n.sourceId)audited.push({...n,topic:original.topic});
  }
 }
 if(!audited.length)throw new Error('evidence_insufficient');
 onProgress('現状・方針・具体地区を整理中');
 const result=await call({action:'compose',notes:audited});
 const story=assemble(result,audited);
 // Missing slots can use evidence of the same topic, never an invented relationship.
 const used=()=>new Set([story.target,...story.rows.flatMap(r=>[r.current,r.future]),...story.areas,...story.risks].filter(Boolean).map(n=>normalize(n.display.replace(/^【[^】]+】/,''))));
 for(const f of audited.filter(n=>n.kind==='future')){
  if(story.rows.length>=2)break;
  if(used().has(normalize(f.display)))continue;
  const current=audited.find(n=>['current','risk'].includes(n.kind)&&related(n,f)&&!used().has(normalize(n.display)));
  if(current)story.rows.push({topic:themes.find(([,re])=>re.test(current.display)&&re.test(f.display))?.[0]||f.topic,current,future:f});
 }
 story.target=planningHorizon(pages)||audited.find(n=>n.kind==='target')||null;
 for(const n of audited.filter(n=>n.kind==='area')){
  if(story.areas.length>=3)break;
  if(!used().has(normalize(n.display)))story.areas.push({...n,display:(n.status==='decided'?'【決定済み】':n.status==='ongoing'?'【推進中】':'【方針】')+n.display});
 }
 for(const risk of audited.filter(n=>n.kind==='risk')){
  if(story.risks.length>=2)break;
  if(!used().has(normalize(risk.display))&&story.risks.every(x=>x.topic!==risk.topic))story.risks.push(risk);
 }
 // Preserve legibility; never shrink the text to fit more facts.
 const length=()=>[story.target,...story.rows.flatMap(r=>[r.current,r.future]),...story.areas,...story.risks].filter(Boolean).reduce((n,x)=>n+x.display.length,0);
 while(length()>650&&story.areas.length>2)story.areas.pop();
 if(length()>650&&story.risks.length>1)story.risks.pop();
 if(length()>650)throw new Error('summary_too_long');
 story.coverage={candidateCount:unique.length,auditedCount:audited.length,comparisons:story.rows.length,areas:story.areas.length};
 return story;
}
