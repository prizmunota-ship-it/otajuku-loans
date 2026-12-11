import test from 'node:test';
import assert from 'node:assert/strict';
import {safeURL,blocked,priority,links,retrieve} from '../functions/api/masterplan.js';
import {summarize} from '../report-masterplan-auto.mjs';
import {pageCacheKey,storyCacheKey} from '../report-masterplan-cache.mjs';
test('resume caches separate revised PDFs and summary sources',()=>{
 assert.notEqual(pageCacheKey('old',1),pageCacheKey('new',1));
 assert.notEqual(pageCacheKey('old',1),pageCacheKey('old',2));
 assert.equal(storyCacheKey({url:'x',title:'t'},{b:'2',a:'1'}),storyCacheKey({url:'x',title:'t'},{a:'1',b:'2'}));
 assert.notEqual(storyCacheKey({url:'x',title:'t'},{a:'1'}),storyCacheKey({url:'x',title:'t'},{a:'2'}));
});
test('empty H1 and PDF-only anchors keep adjacent document labels',async()=>{
 const {discover}=await import('../functions/api/masterplan.js');
 const m={pref:'試験県',city:'試験市',host:'city.example.jp'};
 const fetcher=async url=>new Response(url.endsWith('/masterplan')?'<h1></h1><h1>都市マスタープラン</h1><main><p>計画（本編）<a href="/download?id=1">（PDF 2MB）</a></p></main>':url.endsWith('/')?'<a href="/masterplan">都市マスタープラン</a>':'');
 const p=await discover(m,fetcher);assert.equal(p.title,'都市マスタープラン');assert.match(p.pdfs[0].title,/本編/);assert.match(p.pdfs[0].url,/download/);
});
test('transport-only plans and planning committee documents are not city plans',async()=>{
 const {discover}=await import('../functions/api/masterplan.js');
 const m={pref:'試験県',city:'試験市',host:'city.example.jp'};
 const fetcher=async url=>new Response(url.endsWith('/')?'<a href="/transport-masterplan">都市交通マスタープラン</a><a href="/masterplan">都市マスタープランの策定経過</a>':url.endsWith('/masterplan')?'<h1>都市マスタープランの策定経過</h1><a href="/committee.pdf">委員名簿</a>':url.endsWith('transport-masterplan')?'<h1>都市交通マスタープラン</h1><a href="/p.pdf">本編</a>':'');
 await assert.rejects(()=>discover(m,fetcher),/plan_not_found/);
});
test('official permanent domain move cannot redirect to unrelated hosts',async()=>{
 const {canonicalMunicipality}=await import('../functions/api/masterplan.js');const m={host:'www.city.example.old.jp'};
 const moved=await canonicalMunicipality(m,async()=>new Response('',{status:301,headers:{location:'https://www.city.example.lg.jp/'}}));assert.equal(moved.host,'www.city.example.lg.jp');
 const rejected=await canonicalMunicipality(m,async()=>new Response('',{status:301,headers:{location:'https://www.city.attacker.lg.jp/'}}));assert.equal(rejected.host,m.host);
});
test('only exact official host accepted, redirects revalidated',async()=>{
 assert.equal(safeURL('https://www.city.sapporo.jp.attacker.test/a','www.city.sapporo.jp'),null);
 assert.equal(safeURL('http://www.city.sapporo.jp/a','www.city.sapporo.jp'),null);
 assert.equal(safeURL('https://u:p@www.city.sapporo.jp/a','www.city.sapporo.jp'),null);
 await assert.rejects(()=>retrieve('https://www.city.sapporo.jp/a','www.city.sapporo.jp',{fetcher:async()=>new Response('',{status:302,headers:{location:'http://127.0.0.1/'}})}),/external_redirect/);
});
test('robots disallow, drafts excluded from candidate priority',()=>{
 assert.ok(blocked('/docs/private.pdf','User-agent: *\nDisallow: /docs/*.pdf$'));
 assert.equal(blocked('/docs/public.html','User-agent: *\nDisallow: /docs/*.pdf$'),false);
 assert.ok(priority({title:'都市計画マスタープラン 素案',url:''})<50);
});
test('sources carry their exact pages and numbers, no invented approved projects',()=>{
 const s=summarize([{url:'https://example.org/plan.pdf',page:42,text:'この市では2021年から人口減少が始まり、高齢化と生活利便性の低下が課題となっています。2040年を目標年次として、公共交通を軸とした都市づくりを推進します。札幌駅周辺地区においては、広域交通の拠点となる機能を強化する方針です。'}]);
 assert.ok(s.current[0].text.includes('2021年'));assert.ok(s.future[0].text.includes('2040年'));
 assert.ok(s.areas.some(x=>x.text.includes('札幌駅')));
 for(const x of Object.values(s).flat()){assert.equal(x.page,42);assert.equal(x.url,'https://example.org/plan.pdf');}
 assert.equal(s.projects,undefined);
});
test('empty/scanned text does not yield generic summary',()=>assert.equal(Object.values(summarize([{text:'',url:'x',page:1}])).flat().length,0));
test('cross-host document links rejected',()=>assert.deepEqual(links('<a href="https://evil.test/a.pdf">都市計画</a>','https://official.jp/','official.jp'),[]));
test('do not mistake a higher-level regional plan target for the city plan',()=>{
 const s=summarize([{url:'x',page:1,text:'目標年次は2035年とし、仙塩広域都市計画区域の整備の方針を定めるものです。市の本計画は2030年を目標年として、公共交通を軸とするまちづくりを進めます。'}]);
 assert.ok(s.future.some(x=>x.text.includes('2030年')));assert.ok(s.future.every(x=>!x.text.includes('2035年')));
});
test('official direct PDF override, nested sitemap discovery and robots retained',async()=>{
 const {discover}=await import('../functions/api/masterplan.js');
 const m={pref:'試験県',city:'試験市',host:'city.example.jp'};
 const fetcher=async url=>new Response(url.endsWith('robots.txt')?'User-agent: *\nDisallow: /private/\nSitemap: https://city.example.jp/sitemap.xml':url.endsWith('sitemap.xml')?'<sitemapindex><sitemap><loc>https://city.example.jp/sub.xml</loc></sitemap></sitemapindex>':url.endsWith('sub.xml')?'<urlset><url><loc>https://city.example.jp/masterplan</loc></url></urlset>':url.endsWith('masterplan')?'<h1>都市計画マスタープラン</h1><main><a href="/p.pdf">本編</a></main>':'<h1>試験市</h1>');
 const direct=await discover(m,fetcher,'https://city.example.jp/p.pdf');assert.equal(direct.pdfs[0].url,'https://city.example.jp/p.pdf');
 await assert.rejects(()=>discover(m,fetcher,'https://city.example.jp/private/p.pdf'),/robots/);
 const nested=await discover(m,fetcher);assert.equal(nested.url,'https://city.example.jp/masterplan');
});
test('municipality name inside URL does not masquerade as toshimas plan',async()=>{
 assert.equal(priority({title:'',url:'https://www.city.itoshima.lg.jp/s026/itoshimasigoto/202301.html'}),0);
 assert.ok(priority({title:'',url:'https://www.city.itoshima.lg.jp/s021/toshi-plan.html'})>50);
 const {discover}=await import('../functions/api/masterplan.js');
 const m={pref:'試験県',city:'試験市',host:'city.example.jp'};
 const fetcher=async url=>new Response(url.endsWith('robots.txt')?'':url.endsWith('sitemap.xml')?'<urlset>'+Array.from({length:30},(_,i)=>`<url><loc>https://city.example.jp/itoshimasigoto/${i}</loc></url>`).join('')+'<url><loc>https://city.example.jp/toshi-plan.html</loc></url></urlset>':url.endsWith('toshi-plan.html')?'<h1>都市計画マスタープランを改訂しました</h1><main><a href="/p.pdf">全体構想</a></main>':'');
 assert.equal((await discover(m,fetcher)).url,'https://city.example.jp/toshi-plan.html');
});
