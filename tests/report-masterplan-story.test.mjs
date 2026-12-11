import test from 'node:test';import assert from 'node:assert/strict';
import {buildStory} from '../report-masterplan-story.mjs';
import {needsOCR} from '../report-masterplan-ocr.mjs';
test('pairs evidence by theme, preserves conditional future, names and figures',()=>{
 const pages=[{url:'https://official.jp/p.pdf',page:5,text:'市の人口は2020年の12万人から減少し、高齢化と空き家の増加が課題となっています。2040年を目標年次として、高齢者の生活利便性を高めるため住宅と生活機能の集約を推進します。西町駅周辺地区では、交通条件が整った場合に限り、住宅や商業機能の誘導を進めます。'}];
 const s=buildStory(pages);assert.ok(s.rows.some(x=>x.current?.text.includes('12万人')));assert.ok(s.areas.some(x=>x.display.includes('場合に限り')));assert.ok(s.areas.some(x=>x.display.includes('西町駅')));assert.equal(s.areas[0].page,5);
});
test('does not invent missing baseline or treat historical development as future',()=>{
 const s=buildStory([{url:'x',page:1,text:'本市ではこれまで、鉄道駅を中心に住宅地と公共施設を計画的に配置してきました。中央駅地区において、歩行者が安心できる交通環境の改善を推進します。'}]);assert.ok(s.rows.every(x=>!x.current));assert.ok(s.rows.every(x=>!x.future?.text.includes('してきました')));
});
test('OCR required for scan, not readable Japanese; low confidence omitted',()=>{
 assert.ok(needsOCR(''));assert.ok(needsOCR('�'.repeat(100)));assert.equal(needsOCR('都市の将来像と人口減少への取組。'.repeat(10)),false);
 assert.deepEqual(buildStory([{text:'本市では人口減少と空き家の増加が深刻な課題となっています。',url:'x',page:1,ocr:true,confidence:20}]).rows,[]);
});
test('a future city image is never presented as the current baseline',()=>{
 const s=buildStory([{url:'x',page:3,text:'人口減少と高齢化を受け、公共交通を軸に居住と都市機能を集約し、多様な生活様式に対応した都市構造とします。災害リスクを踏まえた居住や土地利用により、まちの防災性が向上しています。'}]);
 assert.ok(s.rows.every(x=>!x.current?.text.includes('構造とします')));assert.equal(s.risks.length,0);
});
test('future demographic outlook does not masquerade as current conditions',()=>{
 const s=buildStory([{url:'x',page:1,text:'今後の20年間は、将来的な人口減少や少子高齢化の更なる進行に備える極めて重要な期間となります。現在の市の人口は10万人で、高齢化と空き家の増加が課題となっています。住宅と生活サービスを拠点に集約するまちづくりを推進します。'}]);assert.ok(s.rows.every(x=>!x.current?.text.includes('今後の')));
});
test('one-paper does not repeat the same source in comparisons and areas',()=>{
 const s=buildStory([{url:'x',page:1,text:'2021年以降、市の人口は減少し、高齢化と空き家の増加が課題となっています。中央駅周辺では、人口減少に対応するため生活サービスの集約を推進します。南町駅では、交通の利便性と駅前広場の機能向上を図ります。'}]);
 const items=[...s.rows.flatMap(r=>[r.current,r.future]),...s.areas,...s.risks].filter(Boolean);
 assert.equal(new Set(items.map(x=>x.text)).size,items.length);
 assert.ok(items.reduce((n,x)=>n+x.display.length,0)<=700);
});
test('a hypothetical failure is not a future policy; historical works are excluded',()=>{
 const s=buildStory([{url:'x',page:1,text:'人口が増加し続けているときと同じまちづくりを進めた場合、人口減少下では道路や上下水道が維持できない等の問題も生じます。中央駅周辺では、バリアフリー化を進めてきました。'}]);assert.equal(s.rows.length,0);assert.equal(s.areas.length,0);
});
test('compact policy keeps conditions and figures; no arbitrary character truncation',async()=>{
 const {concise}=await import('../report-masterplan-story.mjs');
 const original='中央駅周辺では、交通条件が整った場合に限り、生活サービスの充実を図り、高齢者も暮らせるまちを目指します。';assert.ok(concise(original).includes('場合に限り'));assert.ok(concise(original).endsWith('。'));
 const source='本計画は、おおむね20年後の令和27年(2045年)を見据えた計画とすることを基本とし、社会情勢の変化などを踏まえて随時見直していくものとします。';const s=buildStory([{text:source,url:'x',page:1}]);assert.ok(s.target.display.includes('2045年'));
});

test('resident requests are not facts or adopted municipal policy',()=>{
 const s=buildStory([{url:'x',page:22,text:'地下鉄延伸等によってバスの運転手不足へ対応したり、清田区と市街部間で通勤や移動が増える仕組みを作ってほしい。バス路線の運行効率化など公共交通ネットワークの維持を推進します。'}]);assert.ok(s.rows.every(x=>!x.current));assert.ok(!JSON.stringify(s).includes('ほしい'));
});
test('whole source is inventoried and appendix/opinion never becomes a municipal policy',async()=>{
 const {reviewPlan}=await import('../report-masterplan-review.mjs');
 const pages=[{url:'a',page:1,documentTitle:'本編',text:'2021年以降、市の人口は減少し、生活サービスの維持が課題となっています。住宅と生活機能の集約を推進します。'}, {url:'b',page:2,documentTitle:'資料編 市民意見',text:'北町駅では全てのバス路線の増便と交通施設の大幅な拡大を積極的に進めます。'}];
 const r=reviewPlan(pages);assert.equal(r.pageCount,2);assert.equal(r.documents.length,2);assert.ok(r.evidence.some(x=>!x.eligible&&x.role==='reference'));
 const s=buildStory(pages,r);assert.ok(!JSON.stringify(s).includes('北町駅'));
});
