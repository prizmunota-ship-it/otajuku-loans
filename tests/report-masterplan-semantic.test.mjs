import test from 'node:test';import assert from 'node:assert/strict';
import {chunksOf,validateNotes,assemble} from '../report-masterplan-semantic.mjs';
test('places cannot be invented or joined across table rows',()=>{
 const text='筑前深江駅では駅前広場を整備します。\n志摩地域では生活サービスを充実します。';const p={id:'p',text,page:1};
 const note=display=>({notes:[{kind:'area',sourceId:'p',display,quote:text}]});
 assert.equal(validateNotes(note('糸島高校前駅の駅前広場を整備。'),[p]).length,0);
 assert.equal(validateNotes(note('志摩地域の筑前深江駅を整備。'),[p]).length,0);
 assert.equal(validateNotes(note('筑前深江駅では駅前広場を整備。'),[p]).length,1);
});
test('all readable source text survives chunking without selective snippets',()=>{const text='現状と方針'.repeat(19000);const chunks=chunksOf([{text,url:'https://www.city.sapporo.jp/a.pdf',page:1}]);assert.equal(chunks.flat().map(x=>x.text).join(''),text);assert.ok(chunks.every(c=>c.reduce((n,p)=>n+p.text.length,0)<=32000));});
test('unsupported numbers and non-source quotations are rejected',()=>{const pages=[{id:'p0',text:'2040年には人口が187万人になると推計します。',url:'https://example.jp/a.pdf',page:1}];assert.equal(validateNotes({notes:[{kind:'current',sourceId:'p0',display:'2040年は187万人と推計。',quote:pages[0].text}]},pages).length,1);assert.equal(validateNotes({notes:[{kind:'current',sourceId:'p0',display:'2040年は200万人。',quote:pages[0].text}]},pages).length,0);assert.equal(validateNotes({notes:[{kind:'future',sourceId:'p0',display:'駅を整備。',quote:'存在しない原文を根拠として使います。'}]},pages).length,0);});
test('resident requests cannot be promoted into policies',()=>{const p={id:'p',text:'公共交通の利便性を改善してほしいとの意見がありました。',page:1};assert.equal(validateNotes({notes:[{kind:'future',sourceId:'p',display:'公共交通を改善。',quote:p.text}]},[p]).length,0);});
test('composition retains status and rejects mismatched evidence kinds',()=>{const notes=[{kind:'area',display:'駅周辺を強化。',status:'policy'},{kind:'current',display:'人口が減少。'},{kind:'future',display:'人口減少に対応して居住を誘導。'}];const s=assemble({rows:[{topic:'人口',current:1,future:2}],areas:[0]},notes);assert.equal(s.rows[0].current.display,'人口が減少。');assert.match(s.areas[0].display,/【方針】/);assert.throws(()=>assemble({rows:[{future:1}],areas:[2]},notes));});
test('future forecasts remain forecasts and policy is not a decided project',()=>{const pages=[{id:'p',text:'2040年の人口は187万人と推計しています。駅前広場の整備を推進します。',page:1}];const n=validateNotes({notes:[{kind:'future',display:'2040年は187万人と推計。',sourceId:'p',quote:pages[0].text,status:'decided'}]},pages);assert.equal(n[0].kind,'current');assert.equal(n[0].status,'policy');});
test('forecast is not a goal and target contains only the plan horizon',()=>{
 const p={id:'p',text:'目標年次：2030年度。産業の見通しは年間製造品出荷額概ね89百億円です。',page:25};
 const n=(kind,display)=>validateNotes({notes:[{kind,display,sourceId:'p',quote:p.text}]},[p]);
 assert.equal(n('target','2030年度に89百億円を目指す。')[0].display,'計画の目標年次：2030年度');
 assert.equal(n('future','89百億円を目指す。').length,0);
 assert.equal(n('current','年間製造品出荷額89百億円の見通し。').length,1);
});
test('historical disaster keeps its date, not a timeless future claim',()=>{
 const p={id:'p',text:'令和元年台風第19号の際には、信濃川本川が氾濫危険水位を超え、氾濫が現実味を帯びることとなりました。',page:117};
 const n=display=>validateNotes({notes:[{kind:'risk',display,sourceId:'p',quote:p.text}]},[p]);
 assert.equal(n('豪雨時には信濃川の氾濫が現実味を帯びる恐れ。').length,0);
 assert.equal(n('令和元年台風第19号では、信濃川が氾濫危険水位を超えた。').length,1);
});
test('blank detection does not hide diagrams or faint printed marks',async()=>{
 const {isBlankPixels}=await import('../report-masterplan-ocr.mjs');
 const white=new Uint8ClampedArray(40000).fill(255);
 assert.equal(isBlankPixels(white),true);
 white[120]=white[121]=white[122]=230;
 assert.equal(isBlankPixels(white),false);
});
test('one rejected audit item does not discard independently verified policy',async()=>{
 const {synthesize}=await import('../report-masterplan-semantic.mjs');
 const text='2030年を目標として、駅周辺地区では住宅と公共施設の整備を進めます。';
 const note={kind:'area',sourceId:'p0s0',display:'駅周辺地区では住宅と公共施設の整備を進めます。',quote:text,status:'policy'};
 const old=globalThis.fetch;let i=0;
 globalThis.fetch=async()=>new Response(JSON.stringify([{notes:[note,{...note,kind:'risk',display:'駅周辺地区の住宅と公共施設。'}]},{notes:[{...note,id:0},{...note,id:1,kind:'risk',display:''}]},{areas:[0],rows:[],risks:[]}][i++]),{status:200});
 try {const s=await synthesize({url:'https://example.jp/plan'},[{text,url:'https://example.jp/plan.pdf',page:1}]);assert.equal(s.areas.length,1);assert.match(s.areas[0].display,/住宅/);}finally{globalThis.fetch=old;}
});

test('development observations do not become future plans, including named areas',()=>{
 for(const city of ['新さっぽろ','北浜','架空市中央']){
 const p={id:'p',text:city+'では再開発により商業機能や教育機能の集積が進んでいる。'};
 const n=validateNotes({notes:[{kind:'area',sourceId:'p',quote:p.text,display:p.text}]},[p]);
 assert.equal(n[0].kind,'current');
 assert.equal(validateNotes({notes:[{kind:'area',sourceId:'p',quote:p.text,display:city+'では商業機能の集積を進める。'}]},[p]).length,0);
 }
});

test('planning horizon survives explanatory wording before the year',()=>{
 const p={id:'p',text:'目標年次 本計画は、おおむね２０年後の令和２７年（２０４５年）を見据えた計画とすることを基本とします。'};
 assert.equal(validateNotes({notes:[{kind:'target',sourceId:'p',quote:p.text,display:'2045年を計画目標とする。'}]},[p])[0].display,'計画の目標年次：2045年');
});

test('audited classification changes are composed only after review; valid replacements fill empty slots',async()=>{
 const {synthesize}=await import('../report-masterplan-semantic.mjs');
 const definitions=[
 ['current','人口','人口減少と高齢化が進み、生活サービスの維持が課題です。'],
 ['future','人口','生活サービスを維持するため、住宅と施設を拠点に誘導します。'],
 ['current','交通','バス利用者が減少し、路線の維持が難しくなっています。'],
 ['future','交通','バスの路線を再編し、乗り継ぎやすい交通体系を目指します。'],
 ['area','地区','青葉駅周辺では医療施設と商業施設の誘導を進めます。'],
 ['area','地区','港南地区では空き店舗を活用し、交流施設を整備します。'],
 ['area','地区','西山地区では公園の整備と歩行環境の改善を進めます。']];
 const pages=definitions.map((x,i)=>({text:x[2],url:'https://example.jp/plan.pdf',page:i+1}));
 const notes=definitions.map((x,i)=>({kind:x[0],topic:x[1],display:x[2],quote:x[2],sourceId:`p${i}s0`}));
 let calls=[];const old=globalThis.fetch;
 globalThis.fetch=async(u,o)=>{const b=JSON.parse(o.body);calls.push(b.action);return new Response(JSON.stringify(b.action==='read'?{notes}:b.action==='audit'?{notes:b.items}: {rows:[{topic:'人口',current:0,future:1}],areas:[4]}));};
 try{const s=await synthesize({url:'https://example.jp/plan'},pages);assert.deepEqual(calls,['read','audit','compose']);assert.equal(s.rows.length,2);assert.equal(s.areas.length,3);assert.equal(s.rows[1].topic,'交通');}finally{globalThis.fetch=old;}
});

test('appendix opinions and unrelated current-to-policy pairs are excluded for every city',async()=>{
 const {policyDocument,related}=await import('../report-masterplan-semantic.mjs');
 assert.equal(policyDocument({documentTitle:'資料編',url:'https://example.jp/appendix.pdf'}),false);
 assert.equal(policyDocument({documentTitle:'本文',url:'https://example.jp/plan.pdf'}),true);
 assert.equal(related({display:'公共交通の利用が減りバスの廃止が続く。'},{display:'市街地の範囲を維持する。'}),false);
 assert.equal(related({display:'公共交通の利用が減りバスの廃止が続く。'},{display:'バス路線を再編し乗継を改善する。'}),true);
});

test('a decade beyond the horizon is never the plan target; explicit horizon is sourced directly',async()=>{
 const {planningHorizon}=await import('../report-masterplan-semantic.mjs');
 const past={id:'p',text:'本計画の目標年次よりも先の２０４０年代以降は人口減少が進む。'};
 assert.equal(validateNotes({notes:[{kind:'target',sourceId:'p',quote:past.text,display:'2040年'}]},[past]).length,0);
 assert.equal(planningHorizon([past]),null);
 const p={text:'1-4 目標年次 本計画は、おおむね２０年後の令和２７年（２０４５年）を見据えた計画とします。',url:'https://example.jp/main.pdf',page:5};
 assert.equal(planningHorizon([past,p]).display,'計画の目標年次：2045年');
 assert.equal(planningHorizon([past,p]).page,5);
});
